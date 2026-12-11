import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Eye,
  Flame,
  History,
  Music,
  Palette,
  PawPrint,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import { getStudentResults } from '../data/examSchedule';
import {
  BACKGROUND_THEMES,
  EMOTE_META,
  FREE_AVATAR_OPTIONS,
  FRAME_STYLES,
  PET_META,
  RARITY_META,
  SHOP_CATALOG,
  SKIN_TONE_OPTIONS,
  filterShopItemsForGrade,
  getFreePantsOptionsForGrade,
  getItemRarity,
  getShopItemById,
  isDarkThemedFrame,
  isFemaleAvatarConfig,
  resolveStudentAvatar3d,
  stripSkinToneGender,
  withSkinToneGender,
} from '../data/shopCatalog';
import { FRIDAY_MISSION_ID, getFridayDropStatus } from '../data/fridayDrop';
import { getSubjectById, isSmpGrade } from '../data/subjects';
import {
  SUNDAY_EVENT_ID,
  SUNDAY_EVENT_SHORT_TITLE,
  getDiscountTierForLevel,
  getDiscountedShopPrice,
  getLevelShopDiscountPct,
  getSundayEventStatus,
} from '../data/sundayEvent';
import type {
  Avatar3DConfig,
  AvatarEmote,
  AvatarPartSlot,
  FrameId,
  QuizResultRecord,
  QuizSubjectId,
  ShopItem,
  ShopSlot,
  ShopTransactionRecord,
  StudentProfile,
  SubjectId,
} from '../types/quiz';
import { apiFetch } from '../utils/apiBase';
import { computeFairSubjectXpSummary, getLevelInfo } from '../utils/leveling';
import { readStoredPortalSession, resolveEffectivePortalToken } from '../utils/portalAuth';
import { sfx } from '../utils/sound';
import { FrameMiniEmblem } from './KakKikoAvatar';
import { RobloxAvatar3D, RobloxAvatarSnapshot } from './RobloxAvatar3D';

export type ShopModalTab =
  | 'hat_glasses'
  | 'outfit'
  | 'pet'
  | 'back'
  | 'emote'
  | 'background'
  | 'frame';

export type ShopModalMode = 'studio' | 'shop' | 'history';

interface CoinShopModalProps {
  student: StudentProfile;
  results?: QuizResultRecord[];
  initialTab?: ShopModalTab;
  initialMode?: ShopModalMode;
  studentLockToken?: string | null;
  activeGradeId?: string;
  isParentPortal?: boolean;
  petLevelByPetId?: Record<string, 1 | 2 | 3 | 4 | 5>;
  onClose: () => void;
  onStudentUpdated: (updated: StudentProfile) => void;
}

type PendingPurchase =
  | {
      mode: 'single';
      item: ShopItem;
      originalPrice: number;
      effectivePrice: number;
      discountPct: number;
      clientTxId: string;
    }
  | {
      mode: 'bundle';
      entries: { item: ShopItem; originalPrice: number; effectivePrice: number; clientTxId: string }[];
      totalOriginal: number;
      totalCost: number;
      totalSaved: number;
      discountPct: number;
    };

function makeClientTxId(itemId: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `shop-${itemId}-${crypto.randomUUID()}`;
  }
  return `shop-${itemId}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const TABS: { id: ShopModalTab; label: string }[] = [
  { id: 'hat_glasses', label: 'Rambut, Topi & Kacamata' },
  { id: 'outfit', label: 'Kostum & SUKMA' },
  { id: 'pet', label: 'Pet Sahabat' },
  { id: 'back', label: 'Sayap & Punggung' },
  { id: 'emote', label: 'Joget Viral' },
  { id: 'background', label: 'Latar Profil' },
  { id: 'frame', label: 'Bingkai Profil' },
];

function getPreviewSlotKey(item: ShopItem): string {
  return item.slot === 'frame' ? 'frame' : item.avatarPart || 'misc';
}

export function CoinShopModal({
  student,
  results = [],
  initialTab = 'hat_glasses',
  initialMode = 'shop',
  studentLockToken,
  activeGradeId,
  isParentPortal = false,
  petLevelByPetId,
  onClose,
  onStudentUpdated,
}: CoinShopModalProps) {
  const isDev = Boolean(student.isDeveloper);
  const gradeId = activeGradeId || student.gradeId || 'sd-4';
  const isSmp = isSmpGrade(gradeId) && !isDev;

  const [studioMode, setStudioMode] = useState<ShopModalMode>(initialMode);
  const [activeTab, setActiveTab] = useState<ShopModalTab>(initialTab);
  const [showCoinDetailLog, setShowCoinDetailLog] = useState(false);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [savingStudio, setSavingStudio] = useState(false);
  const [previewSelections, setPreviewSelections] = useState<Record<string, string>>({});
  const [draftFreeSlots, setDraftFreeSlots] = useState<Partial<Avatar3DConfig>>({});
  const [draftFrameOverride, setDraftFrameOverride] = useState<FrameId | null>(null);
  const [pendingPurchase, setPendingPurchase] = useState<PendingPurchase | null>(null);
  const [shopTransactions, setShopTransactions] = useState<ShopTransactionRecord[]>([]);
  const [shopTxSummary, setShopTxSummary] = useState<{
    totalTransactions: number;
    totalSpentCoins: number;
    totalSavedCoins: number;
  }>({ totalTransactions: 0, totalSpentCoins: 0, totalSavedCoins: 0 });
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [feedbackKind, setFeedbackKind] = useState<'info' | 'success' | 'error'>('info');
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setStudioMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowTick(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const avatar3d = resolveStudentAvatar3d(student);
  const selectedPreviewItems = useMemo<ShopItem[]>(() => {
    const list: ShopItem[] = [];
    for (const itemId of Object.values(previewSelections)) {
      const found = getShopItemById(itemId);
      if (found) list.push(found);
    }
    return list;
  }, [previewSelections]);

  const effectiveAvatar3d: Avatar3DConfig = useMemo(() => {
    const next: Avatar3DConfig = { ...avatar3d, ...draftFreeSlots };
    let autoBg: string | undefined;
    for (const item of selectedPreviewItems) {
      if (item.slot === 'avatar' && item.avatarPart && item.avatarValue && item.avatarPart !== 'emote') {
        next[item.avatarPart] = item.avatarValue;
      }
      if (item.autoEquipBackgroundValue) {
        autoBg = item.autoEquipBackgroundValue;
      }
    }
    if (autoBg && !previewSelections.background && !draftFreeSlots.background) {
      next.background = autoBg;
    }
    return next;
  }, [avatar3d, draftFreeSlots, selectedPreviewItems, previewSelections.background]);

  const effectiveFrame: FrameId =
    previewSelections.frame && getShopItemById(previewSelections.frame)?.slot === 'frame'
      ? (previewSelections.frame as FrameId)
      : draftFrameOverride || student.equippedFrame;

  const unlockedEmotes = useMemo<AvatarEmote[]>(() => {
    const out: AvatarEmote[] = [];
    for (const itemId of student.unlockedItems) {
      const shopItem = getShopItemById(itemId);
      if (shopItem?.avatarPart === 'emote' && shopItem.avatarValue) {
        out.push(shopItem.avatarValue as AvatarEmote);
      }
    }
    return out;
  }, [student.unlockedItems]);

  const previewEmoteItem = previewSelections.emote ? getShopItemById(previewSelections.emote) : undefined;
  const effectiveEmote: AvatarEmote =
    previewEmoteItem?.avatarValue
      ? (previewEmoteItem.avatarValue as AvatarEmote)
      : ((draftFreeSlots.equippedEmote as AvatarEmote) ||
          (avatar3d.equippedEmote as AvatarEmote) ||
          'idle');

  const activeFrameStyle = FRAME_STYLES[effectiveFrame] || FRAME_STYLES.frame_default;
  const isDarkFrame = isDarkThemedFrame(effectiveFrame);
  const effectiveBgLabel =
    BACKGROUND_THEMES[effectiveAvatar3d.background || 'bg_sky_arena']?.label || 'Langit Cerah';
  const effectivePetMeta =
    effectiveAvatar3d.pet && effectiveAvatar3d.pet !== 'pet_none'
      ? PET_META[effectiveAvatar3d.pet]
      : undefined;
  const effectiveEmoteMeta =
    effectiveEmote && effectiveEmote !== 'idle' ? EMOTE_META[effectiveEmote] : undefined;

  const sundayStatus = useMemo(() => getSundayEventStatus(new Date(nowTick)), [nowTick]);
  const fridayStatus = useMemo(() => getFridayDropStatus(new Date(nowTick)), [nowTick]);

  const studentResultsForLevel = useMemo(
    () => getStudentResults(student.name, student.id, results),
    [student.name, student.id, results],
  );

  const studentLevelInfo = useMemo(() => {
    const fairXp =
      studentResultsForLevel.length > 0
        ? computeFairSubjectXpSummary(studentResultsForLevel).totalFairXp
        : Math.max(0, student.totalXp || 0);
    return getLevelInfo(fairXp, gradeId);
  }, [studentResultsForLevel, student.totalXp, gradeId]);

  const activeDiscountPct = useMemo(
    () => (isSmp ? 0 : getLevelShopDiscountPct(studentLevelInfo.level, sundayStatus.isActive)),
    [isSmp, studentLevelInfo.level, sundayStatus.isActive],
  );
  const studentDiscountTier = useMemo(
    () => getDiscountTierForLevel(studentLevelInfo.level),
    [studentLevelInfo.level],
  );

  const previewSummary = useMemo(() => {
    const unownedBuyable: { item: ShopItem; price: number }[] = [];
    const ownedToEquip: ShopItem[] = [];
    const blockedSpecial: ShopItem[] = [];
    let totalCost = 0;

    for (const item of selectedPreviewItems) {
      const owned = student.unlockedItems.includes(item.id);
      if (owned) {
        ownedToEquip.push(item);
      } else if (!isDev && (item.rewardOnly || item.fridayDrop)) {
        blockedSpecial.push(item);
      } else {
        const price = isDev ? 0 : getDiscountedShopPrice(item.price, activeDiscountPct);
        unownedBuyable.push({ item, price });
        totalCost += price;
      }
    }

    return {
      unownedBuyable,
      ownedToEquip,
      blockedSpecial,
      totalCost,
      canAffordAll: isDev || student.coins >= totalCost,
    };
  }, [selectedPreviewItems, student.unlockedItems, student.coins, isDev, activeDiscountPct]);

  const coinHistory = useMemo(() => {
    const studentResults = studentResultsForLevel;
    const bySubject = new Map<
      QuizSubjectId,
      {
        subjectId: QuizSubjectId;
        shortTitle: string;
        accentBgClass: string;
        totalCoins: number;
        sessions: number;
        bestScore: number;
      }
    >();

    let sessionCoinsTotal = 0;
    for (const r of studentResults) {
      const earned = r.coinsEarned || 0;
      sessionCoinsTotal += earned;
      const isSunday = r.subjectId === SUNDAY_EVENT_ID;
      const isFriday = r.subjectId === FRIDAY_MISSION_ID;
      const meta = isSunday || isFriday ? null : getSubjectById(r.subjectId as SubjectId);
      const existing = bySubject.get(r.subjectId);
      if (existing) {
        existing.totalCoins += earned;
        existing.sessions += 1;
        existing.bestScore = Math.max(existing.bestScore, r.score);
      } else {
        bySubject.set(r.subjectId, {
          subjectId: r.subjectId,
          shortTitle: isSunday
            ? SUNDAY_EVENT_SHORT_TITLE
            : isFriday
              ? 'Misi Jum’at'
              : meta?.shortTitle || r.subjectTitle,
          accentBgClass: isSunday
            ? 'bg-amber-600'
            : isFriday
              ? 'bg-rose-600'
              : meta?.accentBgClass || 'bg-amber-500',
          totalCoins: earned,
          sessions: 1,
          bestScore: r.score,
        });
      }
    }

    const subjectsList = Array.from(bySubject.values()).sort(
      (a, b) => b.totalCoins - a.totalCoins || b.sessions - a.sessions,
    );
    const maxSubjectCoins = Math.max(1, ...subjectsList.map((s) => s.totalCoins));
    const totalEarned = Math.max(student.totalCoinsEarned ?? 0, sessionCoinsTotal);
    const questBonusCoins = Math.max(0, totalEarned - sessionCoinsTotal);
    const spentCoins = Math.max(0, totalEarned - student.coins);
    const recentCoinSessions = [...studentResults].sort(
      (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
    );

    return {
      subjectsList,
      maxSubjectCoins,
      sessionCount: studentResults.length,
      sessionCoinsTotal,
      questBonusCoins,
      totalEarned,
      spentCoins,
      recentCoinSessions,
    };
  }, [studentResultsForLevel, student.totalCoinsEarned, student.coins]);

  const gradeCatalog = useMemo(
    () => filterShopItemsForGrade(SHOP_CATALOG, gradeId, isDev),
    [gradeId, isDev],
  );

  const visibleItems = gradeCatalog.filter((item) => {
    if (activeTab === 'frame') return item.slot === 'frame';
    if (activeTab === 'hat_glasses') {
      return (
        item.slot === 'avatar' &&
        (item.avatarPart === 'hairOrHat' ||
          item.avatarPart === 'glasses' ||
          item.avatarPart === 'face')
      );
    }
    if (activeTab === 'outfit') {
      return item.slot === 'avatar' && item.avatarPart === 'shirt';
    }
    if (activeTab === 'pet') {
      return item.slot === 'avatar' && item.avatarPart === 'pet';
    }
    if (activeTab === 'emote') {
      return item.slot === 'avatar' && item.avatarPart === 'emote';
    }
    if (activeTab === 'background') {
      return item.slot === 'avatar' && item.avatarPart === 'background';
    }
    return item.slot === 'avatar' && item.avatarPart === 'backItem';
  });

  const buildAuthHeaders = async (): Promise<Record<string, string>> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (isParentPortal) {
      const portalSession = readStoredPortalSession();
      if (portalSession?.token) {
        const effective = await resolveEffectivePortalToken(portalSession.token);
        if (effective && effective !== '__google__') {
          headers.Authorization = `Bearer ${effective}`;
        }
      }
    }
    if (studentLockToken) {
      headers['x-student-token'] = studentLockToken;
    }
    return headers;
  };

  const fetchShopHistory = async () => {
    setLoadingHistory(true);
    setHistoryError(null);
    try {
      const headers = await buildAuthHeaders();
      const res = await apiFetch(`/api/students/${encodeURIComponent(student.id)}/shop/history`, {
        headers,
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setHistoryError(json.error || 'Gagal memuat riwayat transaksi Toko Koin.');
        return;
      }
      const json = await res.json();
      if (Array.isArray(json.transactions)) {
        setShopTransactions(json.transactions);
      }
      if (json.summary) {
        setShopTxSummary(json.summary);
      }
    } catch {
      setHistoryError('Koneksi gagal saat memuat riwayat belanja.');
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchShopHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student.id]);

  // Compute whether draft changes (free options OR owned preview items) differ from currently saved profile
  const pendingDraftPayload = useMemo(() => {
    const nextAvatar: Avatar3DConfig = { ...avatar3d, ...draftFreeSlots };
    let nextFrame: FrameId = draftFrameOverride || student.equippedFrame;
    for (const item of selectedPreviewItems) {
      if (!student.unlockedItems.includes(item.id)) continue;
      if (item.slot === 'frame') {
        nextFrame = item.id as FrameId;
      } else if (item.slot === 'avatar' && item.avatarPart && item.avatarValue) {
        if (item.avatarPart === 'emote') {
          nextAvatar.equippedEmote = item.avatarValue as AvatarEmote;
        } else {
          nextAvatar[item.avatarPart] = item.avatarValue;
        }
      }
    }
    const avatarChanged =
      nextAvatar.skinTone !== avatar3d.skinTone ||
      nextAvatar.hairOrHat !== avatar3d.hairOrHat ||
      nextAvatar.glasses !== avatar3d.glasses ||
      nextAvatar.face !== avatar3d.face ||
      nextAvatar.shirt !== avatar3d.shirt ||
      nextAvatar.pants !== avatar3d.pants ||
      nextAvatar.backItem !== avatar3d.backItem ||
      nextAvatar.background !== avatar3d.background ||
      nextAvatar.pet !== avatar3d.pet ||
      (nextAvatar.equippedEmote || 'idle') !== (avatar3d.equippedEmote || 'idle');
    const frameChanged = nextFrame !== student.equippedFrame;
    return { nextAvatar, nextFrame, hasChanges: avatarChanged || frameChanged };
  }, [avatar3d, draftFreeSlots, draftFrameOverride, selectedPreviewItems, student.unlockedItems, student.equippedFrame]);

  const togglePreviewItem = (item: ShopItem) => {
    sfx.playTap();
    const slotKey = getPreviewSlotKey(item);
    setPreviewSelections((prev) => {
      const next = { ...prev };
      if (next[slotKey] === item.id) delete next[slotKey];
      else next[slotKey] = item.id;
      return next;
    });
  };

  const handleDraftSlotChange = (part: AvatarPartSlot, value: string) => {
    sfx.playTap();
    const avatarKey = part === 'emote' ? 'equippedEmote' : part;
    setDraftFreeSlots((prev) => ({ ...prev, [avatarKey]: value }));
    setPreviewSelections((prev) => {
      const next = { ...prev };
      delete next[part];
      return next;
    });
  };

  const handleSwitchCharacterGender = (nextFemale: boolean) => {
    sfx.playTap();
    const nextSkin = withSkinToneGender(effectiveAvatar3d.skinTone, nextFemale);
    const updates: Partial<Avatar3DConfig> = { skinTone: nextSkin };
    if (nextFemale) {
      if (effectiveAvatar3d.hairOrHat === 'hair_spiky' || effectiveAvatar3d.hairOrHat === 'hair_curly') {
        updates.hairOrHat = 'hair_ponytail';
      }
      if (effectiveAvatar3d.face === 'face_happy' || effectiveAvatar3d.face === 'face_wink') {
        updates.face = 'face_girl_sweet';
      }
      if (effectiveAvatar3d.shirt === 'shirt_sky') {
        updates.shirt = 'shirt_girl_jacket';
      }
      if (effectiveAvatar3d.pants === 'pants_navy') {
        updates.pants = 'pants_skirt_denim';
      }
    } else {
      if (
        ['hair_ponytail', 'hair_long_wavy', 'hair_twin_tails', 'hair_hijab_modern'].includes(
          effectiveAvatar3d.hairOrHat,
        )
      ) {
        updates.hairOrHat = 'hair_spiky';
      }
      if (effectiveAvatar3d.face.startsWith('face_girl_')) {
        updates.face = 'face_happy';
      }
      if (effectiveAvatar3d.shirt.startsWith('shirt_girl_')) {
        updates.shirt = 'shirt_sky';
      }
      if (effectiveAvatar3d.pants.startsWith('pants_skirt_')) {
        updates.pants = 'pants_navy';
      }
    }
    setDraftFreeSlots((prev) => ({ ...prev, ...updates }));
  };

  const openPurchaseConfirmSingle = (item: ShopItem) => {
    sfx.playTap();
    const effectivePrice = isDev ? 0 : getDiscountedShopPrice(item.price, activeDiscountPct);
    setPendingPurchase({
      mode: 'single',
      item,
      originalPrice: item.price,
      effectivePrice,
      discountPct: activeDiscountPct,
      clientTxId: makeClientTxId(item.id),
    });
  };

  const openPurchaseConfirmBundle = () => {
    if (previewSummary.unownedBuyable.length === 0) return;
    sfx.playTap();
    const entries = previewSummary.unownedBuyable.map((entry) => ({
      item: entry.item,
      originalPrice: entry.item.price,
      effectivePrice: entry.price,
      clientTxId: makeClientTxId(entry.item.id),
    }));
    const totalOriginal = entries.reduce((sum, e) => sum + e.originalPrice, 0);
    const totalCost = entries.reduce((sum, e) => sum + e.effectivePrice, 0);
    setPendingPurchase({
      mode: 'bundle',
      entries,
      totalOriginal,
      totalCost,
      totalSaved: Math.max(0, totalOriginal - totalCost),
      discountPct: activeDiscountPct,
    });
  };

  const executeConfirmedPurchase = async () => {
    if (!pendingPurchase) return;

    if (pendingPurchase.mode === 'single') {
      const { item, clientTxId } = pendingPurchase;
      setBusyItemId(item.id);
      setFeedbackMsg(null);
      try {
        const headers = await buildAuthHeaders();
        const res = await apiFetch(`/api/students/${encodeURIComponent(student.id)}/shop/buy`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ itemId: item.id, clientTxId }),
        });
        const json = await res.json();
        if (!res.ok) {
          sfx.playWrong();
          setFeedbackKind('error');
          setFeedbackMsg(json.error || 'Gagal membeli item.');
        } else if (json.student) {
          sfx.playVictory();
          onStudentUpdated(json.student);
          setPreviewSelections((prev) => {
            const next = { ...prev };
            for (const [k, v] of Object.entries(next)) {
              if (v === item.id) delete next[k];
            }
            return next;
          });
          setPendingPurchase(null);
          setFeedbackKind('success');
          setFeedbackMsg(
            json.idempotentReplay
              ? 'Transaksi sudah diproses sebelumnya — item tetap aman terpasang!'
              : isDev
                ? 'Item dibuka GRATIS (Developer Mode) & langsung terpasang!'
                : json.appliedDiscountPct > 0
                  ? `${item.name} dibuka dengan Diskon ${json.appliedDiscountPct}% (${Number(json.paidPrice || 0).toLocaleString('id-ID')} koin) & langsung terpasang!`
                  : `${item.name} berhasil dibuka & langsung terpasang di Avatar 3D kamu!`,
          );
          fetchShopHistory();
        }
      } catch {
        setFeedbackKind('error');
        setFeedbackMsg('Koneksi bermasalah. Tekan Konfirmasi Beli lagi — sistem aman anti double-potong!');
      } finally {
        setBusyItemId(null);
      }
      return;
    }

    setBusyItemId('__batch__');
    setFeedbackMsg(null);
    let boughtCount = 0;
    try {
      for (const entry of pendingPurchase.entries) {
        const headers = await buildAuthHeaders();
        const res = await apiFetch(`/api/students/${encodeURIComponent(student.id)}/shop/buy`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ itemId: entry.item.id, clientTxId: entry.clientTxId }),
        });
        const json = await res.json();
        if (!res.ok || !json.student) {
          sfx.playWrong();
          setFeedbackKind('error');
          setFeedbackMsg(json.error || `Berhenti setelah ${boughtCount} item dibeli.`);
          return;
        }
        boughtCount += 1;
        onStudentUpdated(json.student);
      }
      sfx.playVictory();
      setPreviewSelections({});
      setPendingPurchase(null);
      setFeedbackKind('success');
      setFeedbackMsg(`${boughtCount} item kombinasi berhasil dibuka & terpasang di Avatar 3D!`);
      fetchShopHistory();
    } catch {
      setFeedbackKind('error');
      setFeedbackMsg('Koneksi bermasalah saat membeli kombinasi.');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleSaveStudioAndClose = async (closeAfterSave: boolean) => {
    if (!pendingDraftPayload.hasChanges) {
      if (closeAfterSave) onClose();
      return;
    }
    setSavingStudio(true);
    setFeedbackMsg(null);
    try {
      const headers = await buildAuthHeaders();
      const res = await apiFetch(`/api/students/${encodeURIComponent(student.id)}/avatar/save`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          avatar3d: pendingDraftPayload.nextAvatar,
          equippedFrame: pendingDraftPayload.nextFrame,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.student) {
        sfx.playWrong();
        setFeedbackKind('error');
        setFeedbackMsg(json.error || 'Gagal menyimpan tampilan Avatar 3D.');
        return;
      }
      sfx.playVictory();
      onStudentUpdated(json.student);
      setDraftFreeSlots({});
      setDraftFrameOverride(null);
      setPreviewSelections((prev) => {
        const next: Record<string, string> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (!student.unlockedItems.includes(v)) next[k] = v;
        }
        return next;
      });
      if (closeAfterSave) {
        onClose();
      } else {
        setFeedbackKind('success');
        setFeedbackMsg('Tampilan Studio Avatar 360° berhasil disimpan & sinkron ke Lobby!');
      }
    } catch {
      setFeedbackKind('error');
      setFeedbackMsg('Koneksi bermasalah saat menyimpan Studio Avatar 3D.');
    } finally {
      setSavingStudio(false);
    }
  };

  const handleEquip = async (
    itemId: string,
    slot: ShopSlot,
    avatarPart?: AvatarPartSlot,
    avatarValue?: string,
  ) => {
    setBusyItemId(avatarValue || itemId);
    setFeedbackMsg(null);
    try {
      const headers = await buildAuthHeaders();
      const res = await apiFetch(`/api/students/${encodeURIComponent(student.id)}/shop/equip`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ itemId, slot, avatarPart, avatarValue }),
      });
      const json = await res.json();
      if (res.ok && json.student) {
        sfx.playTap();
        onStudentUpdated(json.student);
        if (slot === 'frame') {
          setDraftFrameOverride(null);
        } else if (avatarPart) {
          const avatarKey = avatarPart === 'emote' ? 'equippedEmote' : avatarPart;
          setDraftFreeSlots((prev) => {
            const next = { ...prev };
            delete next[avatarKey];
            return next;
          });
        }
        setPreviewSelections((prev) => {
          const next = { ...prev };
          for (const [k, v] of Object.entries(next)) {
            if (v === itemId) delete next[k];
          }
          return next;
        });
      } else if (json.error) {
        setFeedbackKind('error');
        setFeedbackMsg(json.error);
      }
    } catch {
      setFeedbackKind('error');
      setFeedbackMsg('Gagal memasang item.');
    } finally {
      setBusyItemId(null);
    }
  };

  const hasCustomHat = avatar3d.hairOrHat.startsWith('hat_') && avatar3d.hairOrHat !== 'hat_none';
  const hasGlasses = avatar3d.glasses && avatar3d.glasses !== 'glasses_none';
  const hasBackItem = avatar3d.backItem && avatar3d.backItem !== 'back_none';
  const hasPet = avatar3d.pet && avatar3d.pet !== 'pet_none';
  const hasCustomEmote = Boolean(avatar3d.equippedEmote && avatar3d.equippedEmote !== 'idle');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Studio Avatar 3D dan Toko Koin"
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShoppingBag className="h-5 w-5 text-amber-600 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 truncate">
                Character Studio 360° &amp; Toko Koin
              </h2>
              <p className="text-xs text-slate-600 truncate">
                <strong className="text-slate-900">{student.name}</strong> · Lv.{studentLevelInfo.level}
                {isDev ? (
                  <>
                    {' · '}
                    <strong className="text-emerald-700">Developer Gratis 0 Koin</strong>
                  </>
                ) : !isSmp ? (
                  <>
                    {' · '}Tier Diskon Minggu{' '}
                    <strong className="text-emerald-700">-{studentDiscountTier.discountPct}%</strong>
                    {activeDiscountPct > 0 ? ' (SEDANG AKTIF)' : ''}
                  </>
                ) : (
                  <> · Olimpiade Sains Kelas 8 SMP</>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 font-mono text-sm font-bold tabular-nums text-amber-900">
              <Coins className="h-4 w-4 text-amber-600" />
              <span>{isDev ? '0 Koin (Dev)' : `${student.coins.toLocaleString('id-ID')} Koin`}</span>
            </div>
            <button
              type="button"
              disabled={savingStudio}
              onClick={() => handleSaveStudioAndClose(true)}
              className="min-h-[40px] rounded-xl bg-[#1554B8] hover:bg-[#12469B] px-3.5 py-1.5 text-xs font-extrabold text-white transition inline-flex items-center gap-1.5"
            >
              <Check className="h-4 w-4" />
              <span>
                {savingStudio
                  ? 'Menyimpan...'
                  : pendingDraftPayload.hasChanges
                    ? 'Simpan & Kembali ke Lobby'
                    : 'Kembali ke Lobby'}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Studio Avatar"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Mode Switcher Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/90 px-5 py-2.5 sm:px-6">
          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                setStudioMode('studio');
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition inline-flex items-center gap-1.5 ${
                studioMode === 'studio'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Palette className="h-3.5 w-3.5" />
              <span>Studio Gaya 360°</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                setStudioMode('shop');
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition inline-flex items-center gap-1.5 ${
                studioMode === 'shop'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>Katalog Toko Koin</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                setStudioMode('history');
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition inline-flex items-center gap-1.5 ${
                studioMode === 'history'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>Riwayat Belanja ({shopTransactions.length})</span>
            </button>
          </div>

          {pendingDraftPayload.hasChanges && (
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold text-amber-800">Ada perubahan gaya belum disimpan</span>
              <button
                type="button"
                disabled={savingStudio}
                onClick={() => handleSaveStudioAndClose(false)}
                className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1 font-bold text-white"
              >
                {savingStudio ? 'Menyimpan...' : 'Simpan Sekarang'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftFreeSlots({});
                  setDraftFrameOverride(null);
                  setPreviewSelections({});
                }}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-bold text-slate-600 hover:bg-slate-100"
              >
                Batal Ubah
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto p-5 sm:p-6 space-y-5">
          {/* Live 3D Avatar Preview + Active Frame Identity Card */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center rounded-3xl border border-slate-200 bg-[#F4F7FC] p-4">
            <div className="md:col-span-5">
              <RobloxAvatar3D
                config={effectiveAvatar3d}
                frame={effectiveFrame}
                emote={effectiveEmote}
                unlockedEmotes={unlockedEmotes}
                enableZoom
                showStudioControls
                heightClass="h-64 sm:h-72"
                hideSukmaBranding={isSmp}
                petLevel={effectiveAvatar3d.pet ? petLevelByPetId?.[effectiveAvatar3d.pet] || 1 : 1}
                label={
                  selectedPreviewItems.length > 0
                    ? `Pratinjau Kombinasi (${selectedPreviewItems.length} Item)`
                    : undefined
                }
              />
            </div>

            <div className="md:col-span-7 space-y-3.5">
              <div
                className={`flex items-center gap-3.5 rounded-2xl border p-3.5 ${activeFrameStyle.borderClass} ${activeFrameStyle.bgClass}`}
              >
                <RobloxAvatarSnapshot
                  config={effectiveAvatar3d}
                  frame={effectiveFrame}
                  size="md"
                  alt={student.name}
                  hideSukmaBranding={isSmp}
                />
                <div className="min-w-0 flex-1">
                  <div
                    className={`font-display text-base font-bold truncate ${
                      isDarkFrame ? 'text-white' : 'text-slate-900'
                    }`}
                  >
                    {student.name}
                  </div>
                  <div
                    className={`text-xs flex flex-wrap items-center gap-1.5 ${
                      isDarkFrame ? 'text-cyan-200' : 'text-slate-600'
                    }`}
                  >
                    <FrameMiniEmblem frame={effectiveFrame} className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Bingkai: <strong className="font-bold">{activeFrameStyle.label}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Latar: {effectiveBgLabel}</span>
                    {effectivePetMeta && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-bold">Pet: {effectivePetMeta.shortLabel}</span>
                      </>
                    )}
                    {effectiveEmoteMeta && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-bold">Joget: {effectiveEmoteMeta.shortLabel}</span>
                      </>
                    )}
                  </div>

                  {/* Quick reset buttons */}
                  {(effectiveAvatar3d.hairOrHat.startsWith('hat_') && effectiveAvatar3d.hairOrHat !== 'hat_none') ||
                  (effectiveAvatar3d.glasses && effectiveAvatar3d.glasses !== 'glasses_none') ||
                  (effectiveAvatar3d.backItem && effectiveAvatar3d.backItem !== 'back_none') ||
                  (effectiveAvatar3d.pet && effectiveAvatar3d.pet !== 'pet_none') ||
                  (effectiveEmote && effectiveEmote !== 'idle') ||
                  effectiveFrame !== 'frame_default' ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {effectiveAvatar3d.hairOrHat.startsWith('hat_') && effectiveAvatar3d.hairOrHat !== 'hat_none' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleDraftSlotChange(
                              'hairOrHat',
                              isFemaleAvatarConfig(effectiveAvatar3d) ? 'hair_ponytail' : 'hair_spiky',
                            )
                          }
                          className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Lepas Topi</span>
                        </button>
                      )}
                      {effectiveAvatar3d.glasses && effectiveAvatar3d.glasses !== 'glasses_none' && (
                        <button
                          type="button"
                          onClick={() => handleDraftSlotChange('glasses', 'glasses_none')}
                          className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Lepas Kacamata</span>
                        </button>
                      )}
                      {effectiveAvatar3d.backItem && effectiveAvatar3d.backItem !== 'back_none' && (
                        <button
                          type="button"
                          onClick={() => handleDraftSlotChange('backItem', 'back_none')}
                          className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Lepas Punggung</span>
                        </button>
                      )}
                      {effectiveAvatar3d.pet && effectiveAvatar3d.pet !== 'pet_none' && (
                        <button
                          type="button"
                          onClick={() => handleDraftSlotChange('pet', 'pet_none')}
                          className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Lepas Pet</span>
                        </button>
                      )}
                      {effectiveEmote && effectiveEmote !== 'idle' && (
                        <button
                          type="button"
                          onClick={() => handleDraftSlotChange('emote', 'idle')}
                          className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Santai Default</span>
                        </button>
                      )}
                      {effectiveFrame !== 'frame_default' && (
                        <button
                          type="button"
                          onClick={() => {
                            sfx.playTap();
                            setDraftFrameOverride('frame_default');
                            setPreviewSelections((prev) => {
                              const next = { ...prev };
                              delete next.frame;
                              return next;
                            });
                          }}
                          className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 border border-slate-200 hover:bg-slate-50"
                        >
                          Bingkai Klasik
                        </button>
                      )}
                    </div>
                  ) : null}
                </div>
              </div>

              {selectedPreviewItems.length > 0 && (
                <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-950">
                      <Eye className="h-4 w-4 text-amber-600 shrink-0" />
                      <span>
                        Pratinjau Kombinasi ({selectedPreviewItems.length} Slot Aktif)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        sfx.playTap();
                        setPreviewSelections({});
                      }}
                      className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                    >
                      Reset Semua
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {selectedPreviewItems.map((item) => {
                      const owned = student.unlockedItems.includes(item.id);
                      const price = isDev ? 0 : getDiscountedShopPrice(item.price, activeDiscountPct);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => togglePreviewItem(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2 py-1 text-[11px] font-bold text-slate-800 hover:bg-rose-50"
                          title="Ketuk untuk melepas pratinjau item ini"
                        >
                          <span className="truncate max-w-[130px]">{item.name}</span>
                          <span className="font-mono text-[10px] text-amber-700">
                            {owned
                              ? '(Milikmu)'
                              : !isDev && item.rewardOnly
                                ? '(Event Minggu)'
                                : !isDev && item.fridayDrop
                                  ? "(Misi Jum'at)"
                                  : isDev
                                    ? '0'
                                    : `${price}`}
                          </span>
                          <X className="h-3 w-3 text-slate-500" />
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-amber-200/80">
                    <div className="font-mono text-xs font-extrabold text-amber-950 tabular-nums">
                      {previewSummary.unownedBuyable.length > 0
                        ? `Total Beli (${previewSummary.unownedBuyable.length} item): ${
                            isDev ? '0 Koin (Dev)' : `${previewSummary.totalCost.toLocaleString('id-ID')} Koin`
                          }${
                            !isDev && !previewSummary.canAffordAll
                              ? ` · Kurang ${(previewSummary.totalCost - student.coins).toLocaleString('id-ID')}`
                              : ''
                          }`
                        : previewSummary.ownedToEquip.length > 0
                          ? 'Semua item pratinjau sudah kamu miliki — siap dipakai'
                          : 'Item khusus hanya dibuka lewat Event'}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {previewSummary.unownedBuyable.length > 0 && (
                        <button
                          type="button"
                          disabled={!previewSummary.canAffordAll || busyItemId === '__batch__'}
                          onClick={openPurchaseConfirmBundle}
                          className="min-h-[34px] rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-500 disabled:opacity-45 disabled:bg-slate-200 disabled:text-slate-600 whitespace-nowrap"
                        >
                          {busyItemId === '__batch__'
                            ? 'Memproses...'
                            : previewSummary.canAffordAll
                              ? 'Beli Semua Pilihan'
                              : `Kurang ${(previewSummary.totalCost - student.coins).toLocaleString('id-ID')} Koin`}
                        </button>
                      )}
                      {previewSummary.ownedToEquip.length > 0 && (
                        <button
                          type="button"
                          disabled={savingStudio}
                          onClick={() => handleSaveStudioAndClose(false)}
                          className="min-h-[34px] rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-500 whitespace-nowrap"
                        >
                          {savingStudio ? 'Menyimpan...' : 'Simpan & Pakai Kombinasi'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Focused Shop Tabs */}
              {studioMode !== 'history' && (
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1 p-1 bg-slate-200/80 rounded-2xl">
                  {TABS.map((tab) => {
                    const tabLabel =
                      isSmp && tab.id === 'outfit' ? 'Kostum & Seragam' : tab.label;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          sfx.playTap();
                          setActiveTab(tab.id);
                          setFeedbackMsg(null);
                          if (studioMode === 'studio') setStudioMode('shop');
                        }}
                        className={`min-h-[38px] flex-1 px-2.5 py-1.5 text-xs font-bold rounded-xl transition-colors whitespace-nowrap ${
                          studioMode === 'shop' && activeTab === tab.id
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tabLabel}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {feedbackMsg && (
            <div
              className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${
                feedbackKind === 'error'
                  ? 'border-rose-200 bg-rose-50 text-rose-900'
                  : feedbackKind === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-sky-200 bg-sky-50 text-sky-900'
              }`}
            >
              {feedbackMsg}
            </div>
          )}

          {/* Sunday Level-Based Toko Avatar Discount Banner (SD & Developer only) */}
          {!isSmp && (
            <div
              className={`rounded-2xl border-2 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                activeDiscountPct > 0
                  ? 'border-emerald-400 bg-emerald-50 text-emerald-950'
                  : 'border-amber-200 bg-amber-50/70 text-amber-950'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <Sparkles
                  className={`h-4 w-4 shrink-0 mt-0.5 ${
                    activeDiscountPct > 0 ? 'text-emerald-600' : 'text-amber-600'
                  }`}
                />
                <div className="text-xs sm:text-sm space-y-0.5">
                  {activeDiscountPct > 0 ? (
                    <>
                      <div className="font-bold">
                        Diskon Spesial Minggu AKTIF · Potongan {activeDiscountPct}% untuk Level {studentLevelInfo.level}!
                      </div>
                      <p className="text-[11px] sm:text-xs opacity-90">
                        Semua harga item Toko Avatar otomatis terpotong {activeDiscountPct}% selama Minggu pukul 06:00–17:00 WIB.
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="font-bold">
                        Jadwal Diskon Minggu (06:00–17:00 WIB): Jatahmu {studentDiscountTier.discountPct}% ({studentDiscountTier.levelRangeLabel})
                      </div>
                      <p className="text-[11px] sm:text-xs opacity-90">
                        Saat ini Level {studentLevelInfo.level} · Lv.1–4 dapat 10%, Lv.5–8 dapat 25%, Lv.9–10+ dapat 50% setiap hari Minggu jam 06:00–17:00 WIB!
                      </p>
                    </>
                  )}
                </div>
              </div>
              <span
                className={`shrink-0 self-start sm:self-center rounded-lg border px-2.5 py-1 font-mono text-xs font-extrabold whitespace-nowrap ${
                  activeDiscountPct > 0
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-amber-300 bg-white text-amber-900'
                }`}
              >
                {activeDiscountPct > 0 ? `DISKON -${activeDiscountPct}% AKTIF` : `Tier Lv.${studentLevelInfo.level}: -${studentDiscountTier.discountPct}%`}
              </span>
            </div>
          )}

          {/* Weekly Friday Mystery Drop Showcase */}
          {fridayStatus.featuredItem && (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/80 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="h-4 w-4 text-indigo-600 shrink-0" />
                <div className="min-w-0">
                  <span className="font-bold text-indigo-950">
                    Mystery Drop Jum&apos;at Minggu Ini: {fridayStatus.featuredItem.name}
                  </span>{' '}
                  <span className="text-indigo-700">
                    ({fridayStatus.rarity === 'rare' ? 'Item Langka · 15 Soal' : 'Item Eksklusif · 25 Soal'}) · Terkunci di Toko, buka lewat Misi Jum&apos;at!
                  </span>
                </div>
              </div>
              <span className="rounded-lg border border-indigo-300 bg-white px-2.5 py-1 font-mono text-[11px] font-bold text-indigo-900 shrink-0">
                {fridayStatus.isActive ? 'MISI JUMAT BUKA' : 'Setiap Jum’at'}
              </span>
            </div>
          )}

          {studioMode === 'history' && (
            <div className="space-y-4">
              {/* Itemized Toko Koin Purchase History */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="h-4 w-4 text-sky-700 shrink-0" />
                    <div>
                      <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">
                        Riwayat Belanja Toko Koin
                      </h3>
                      <p className="text-xs text-slate-600">
                        Catatan resmi transaksi pembelian item avatar, pet, bingkai, &amp; joget di server.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs tabular-nums">
                    <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-bold text-slate-800">
                      {shopTxSummary.totalTransactions} Transaksi
                    </span>
                    <span className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 font-bold text-amber-900">
                      Belanja: {shopTxSummary.totalSpentCoins.toLocaleString('id-ID')} Koin
                    </span>
                    {shopTxSummary.totalSavedCoins > 0 && (
                      <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-bold text-emerald-800">
                        Hemat Diskon: {shopTxSummary.totalSavedCoins.toLocaleString('id-ID')} Koin
                      </span>
                    )}
                  </div>
                </div>

                {historyError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 flex items-center justify-between gap-2">
                    <span>{historyError}</span>
                    <button
                      type="button"
                      onClick={fetchShopHistory}
                      className="rounded-lg bg-white px-2.5 py-1 border border-rose-300 text-rose-700 hover:bg-rose-100"
                    >
                      Muat Ulang
                    </button>
                  </div>
                )}

                {loadingHistory ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs font-semibold text-slate-600">
                    Memuat riwayat transaksi Toko Koin...
                  </div>
                ) : shopTransactions.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-xs font-semibold text-slate-600">
                    Belum ada transaksi pembelian di Toko Koin pada periode pencatatan ini. Item yang dibuka dari hadiah Event/Misi atau pembelian baru akan tercatat otomatis di sini.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {shopTransactions.map((tx) => {
                      const timeStr = new Date(tx.createdAt).toLocaleString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      return (
                        <div
                          key={tx.id}
                          className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="font-display font-bold text-slate-900 truncate">
                              {tx.itemName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {timeStr} · Saldo: {tx.balanceBefore.toLocaleString('id-ID')} →{' '}
                              <strong className="text-slate-700">{tx.balanceAfter.toLocaleString('id-ID')}</strong> Koin
                            </div>
                          </div>
                          <div className="text-right font-mono tabular-nums shrink-0">
                            <div className="font-extrabold text-rose-700">
                              -{tx.paidPrice.toLocaleString('id-ID')} Koin
                            </div>
                            {tx.discountPct > 0 && tx.savedCoins > 0 && (
                              <div className="text-[10px] font-bold text-emerald-700">
                                Diskon {tx.discountPct}% (Hemat {tx.savedCoins})
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Coin Earnings History Summary Panel per Subject */}
              <div className="rounded-2xl border border-amber-200 bg-amber-50/55 p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <History className="h-4 w-4 text-amber-700 shrink-0" />
                    <div>
                      <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">
                        Ringkasan Perolehan Koin per Mapel
                      </h3>
                      <p className="text-xs text-slate-600">
                        {coinHistory.subjectsList.length > 0
                          ? `Terkumpul dari ${coinHistory.subjectsList.length} mata pelajaran (${coinHistory.sessionCount} sesi kuis)`
                          : 'Selesaikan kuis di tiap mapel untuk mulai mengumpulkan koin!'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums">
                    <span className="rounded-lg border border-amber-200 bg-white px-2.5 py-1 font-bold text-amber-900">
                      Total: +{coinHistory.totalEarned}
                    </span>
                    {coinHistory.questBonusCoins > 0 && (
                      <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-bold text-emerald-800">
                        Bonus Misi: +{coinHistory.questBonusCoins}
                      </span>
                    )}
                    <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-bold text-slate-700">
                      Terpakai: {coinHistory.spentCoins}
                    </span>
                    {coinHistory.recentCoinSessions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowCoinDetailLog((v) => !v)}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 font-sans text-xs font-bold text-amber-800 hover:bg-amber-100/70 transition"
                      >
                        <span>{showCoinDetailLog ? 'Tutup Detail' : 'Detail Sesi'}</span>
                        {showCoinDetailLog ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {coinHistory.subjectsList.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {coinHistory.subjectsList.map((row) => {
                      const pct = Math.max(
                        10,
                        Math.round((row.totalCoins / coinHistory.maxSubjectCoins) * 100),
                      );
                      return (
                        <div
                          key={row.subjectId}
                          className="rounded-xl border border-amber-200/80 bg-white p-3 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-xs sm:text-sm font-bold text-slate-900 truncate">
                              {row.shortTitle}
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono text-xs font-bold tabular-nums text-amber-700 shrink-0">
                              <Coins className="h-3.5 w-3.5 text-amber-500" />
                              +{row.totalCoins}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full ${row.accentBgClass}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-600 font-mono tabular-nums">
                            <span>{row.sessions} sesi</span>
                            <span>Top {row.bestScore}/100</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {showCoinDetailLog && (coinHistory.recentCoinSessions.length > 0 || coinHistory.questBonusCoins > 0) && (
                  <div className="rounded-xl border border-amber-200/80 bg-white p-3 space-y-1.5 max-h-56 overflow-y-auto">
                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                      Riwayat Perolehan Koin ({coinHistory.recentCoinSessions.length} sesi)
                    </div>
                    {coinHistory.questBonusCoins > 0 && (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/80 px-2.5 py-1.5 text-xs">
                        <div className="min-w-0 truncate">
                          <span className="font-bold text-emerald-900">
                            Bonus Klaim Misi Harian &amp; Mingguan
                          </span>{' '}
                          <span className="text-emerald-700">· Tersimpan di Akun</span>
                        </div>
                        <span className="font-mono font-bold tabular-nums text-emerald-700 shrink-0">
                          +{coinHistory.questBonusCoins} koin
                        </span>
                      </div>
                    )}
                    {coinHistory.recentCoinSessions.map((item) => {
                      const isSundayItem = item.subjectId === SUNDAY_EVENT_ID;
                      const meta = isSundayItem ? null : getSubjectById(item.subjectId as SubjectId);
                      const dateLabel = new Date(item.completedAt).toLocaleString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      });
                      return (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-1.5 text-xs"
                        >
                          <div className="min-w-0 truncate">
                            <span className="font-bold text-slate-800">
                              {isSundayItem ? SUNDAY_EVENT_SHORT_TITLE : meta?.shortTitle || item.subjectTitle}
                            </span>{' '}
                            <span className="text-slate-500">
                              · {item.levelTitle || (item.mode === 'lengkap' ? 'Paket Komplit' : 'Petualangan')} · Nilai {item.score} · {dateLabel}
                            </span>
                          </div>
                          <span className="font-mono font-bold tabular-nums text-amber-700 shrink-0">
                            +{item.coinsEarned || 0} koin
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {studioMode === 'studio' && (
            <div className="space-y-4">
              {/* Base Appearance Studio Customizer */}
              <div className="rounded-2xl border border-sky-200 bg-sky-50/45 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Palette className="h-4 w-4 text-sky-600" />
                    <div>
                      <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">
                        Kustomisasi Dasar &amp; Item Milikmu (Pratinjau 360°)
                      </h3>
                      <p className="text-xs text-slate-600">
                        Coba bebas warna kulit, rambut, seragam, pet, &amp; bingkai yang sudah kamu miliki, lalu tekan{' '}
                        <strong>Simpan &amp; Kembali ke Lobby</strong>!
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={savingStudio}
                    onClick={() => handleSaveStudioAndClose(true)}
                    className="rounded-xl bg-[#1554B8] hover:bg-[#12469B] px-3.5 py-2 text-xs font-extrabold text-white"
                  >
                    {savingStudio ? 'Menyimpan...' : 'Simpan & Kembali ke Lobby'}
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-600">Gaya Karakter 3D R15:</div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleSwitchCharacterGender(false)}
                      className={`min-h-[36px] rounded-xl border-2 px-3.5 py-1 text-xs font-bold transition ${
                        !isFemaleAvatarConfig(effectiveAvatar3d)
                          ? 'border-sky-600 bg-sky-600 text-white shadow-xs'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      Putra (Cowok)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchCharacterGender(true)}
                      className={`min-h-[36px] rounded-xl border-2 px-3.5 py-1 text-xs font-bold transition ${
                        isFemaleAvatarConfig(effectiveAvatar3d)
                          ? 'border-pink-600 bg-pink-600 text-white shadow-xs'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      Putri (Cewek)
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-600">Warna Karakter:</div>
                  <div className="flex flex-wrap gap-2">
                    {SKIN_TONE_OPTIONS.map((tone) => {
                      const selected = stripSkinToneGender(effectiveAvatar3d.skinTone) === tone.id;
                      return (
                        <button
                          key={tone.id}
                          type="button"
                          onClick={() =>
                            handleDraftSlotChange(
                              'skinTone',
                              withSkinToneGender(tone.id, isFemaleAvatarConfig(effectiveAvatar3d)),
                            )
                          }
                          className={`min-h-[36px] rounded-xl border-2 px-3 py-1 text-xs font-bold inline-flex items-center gap-2 transition ${
                            selected
                              ? 'border-sky-600 bg-white text-slate-900 ring-2 ring-sky-400/30'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <span
                            className="h-4 w-4 rounded-full border border-slate-300 shrink-0"
                            style={{ backgroundColor: tone.hex }}
                          />
                          <span>{tone.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {(
                    [
                      { slot: 'hairOrHat', title: 'Rambut & Topi Dasar / Milikmu' },
                      { slot: 'face', title: 'Ekspresi Wajah' },
                      { slot: 'shirt', title: 'Kaos, Jaket & Gaun' },
                      { slot: 'pants', title: isSmp ? 'Warna Celana & Rok' : 'Celana, Rok & Bawahan SUKMA' },
                      { slot: 'emote', title: 'Joget & Gerakan' },
                      { slot: 'background', title: 'Latar Belakang Profil' },
                    ] as const
                  ).map((group) => {
                    const ownedExtras = gradeCatalog.filter(
                      (it) =>
                        it.slot === 'avatar' &&
                        it.avatarPart === group.slot &&
                        student.unlockedItems.includes(it.id) &&
                        it.avatarValue,
                    );
                    const freeOpts =
                      group.slot === 'pants'
                        ? getFreePantsOptionsForGrade(gradeId)
                        : FREE_AVATAR_OPTIONS[group.slot];
                    return (
                      <div
                        key={group.slot}
                        className={`space-y-1.5 ${group.slot === 'background' ? 'sm:col-span-2' : ''}`}
                      >
                        <div className="text-xs font-bold text-slate-600">{group.title}:</div>
                        <div className="flex flex-wrap gap-1.5">
                          {freeOpts.map((opt) => {
                              const currentSlotVal =
                                group.slot === 'emote'
                                  ? effectiveEmote || 'idle'
                                  : effectiveAvatar3d[group.slot];
                              const active = currentSlotVal === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => handleDraftSlotChange(group.slot, opt.value)}
                                  className={`min-h-[34px] rounded-xl border px-2.5 py-1 text-xs font-bold inline-flex items-center gap-1.5 transition ${
                                    active
                                      ? 'border-sky-600 bg-sky-600 text-white'
                                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                                  }`}
                                >
                                  {opt.hex && (
                                    <span
                                      className="h-3 w-3 rounded-full border border-black/15 shrink-0"
                                      style={{ backgroundColor: opt.hex }}
                                    />
                                  )}
                                  <span>{opt.label}</span>
                                </button>
                              );
                            })}
                          {ownedExtras.map((item) => {
                            const val = item.avatarValue!;
                            const currentSlotVal =
                              group.slot === 'emote'
                                ? effectiveEmote || 'idle'
                                : effectiveAvatar3d[group.slot];
                            const active = currentSlotVal === val;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                onClick={() => handleDraftSlotChange(group.slot, val)}
                                className={`min-h-[34px] rounded-xl border px-2.5 py-1 text-xs font-bold inline-flex items-center gap-1.5 transition ${
                                  active
                                    ? 'border-emerald-600 bg-emerald-600 text-white'
                                    : 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                                }`}
                              >
                                <Sparkles className="h-3 w-3 shrink-0" />
                                <span>{item.name}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {studioMode === 'shop' && (
          <>
          {/* Focused Shop Items Grid */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">
                {activeTab === 'hat_glasses'
                  ? 'Topi, Kacamata & Ekspresi Spesial 3D'
                  : activeTab === 'outfit'
                    ? isSmp
                      ? 'Kostum & Seragam Keren 3D'
                      : 'Seragam Ala Anak SUKMA & Kostum Baju 3D'
                    : activeTab === 'pet'
                      ? 'Pet Sahabat Belajar 3D (Naga Api & Pet Mapel)'
                      : activeTab === 'emote'
                        ? 'Joget Viral TikTok & Gaya Podium 3D'
                        : activeTab === 'back'
                          ? 'Ransel, Jubah, Gitar & Jetpack 3D'
                          : activeTab === 'background'
                            ? 'Latar Belakang Profil & Studio 3D'
                            : isSmp
                              ? 'Bingkai Profil Keren & Eksklusif'
                              : '5 Bahan Bingkai Baru SUKMA & Bingkai Eksklusif'}
              </h3>

              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                <span className="rounded-md border border-rose-700 bg-rose-600 px-2 py-0.5 text-white">
                  Langka · 100%
                </span>
                <span className="rounded-md border border-amber-300 bg-amber-100 px-2 py-0.5 text-amber-900">
                  Eksklusif · 55%
                </span>
                <span className="rounded-md border border-sky-200 bg-sky-100 px-2 py-0.5 text-sky-900">
                  Spesial · 32%
                </span>
              </div>
            </div>

            {activeTab === 'pet' && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-amber-950">
                <Flame className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Pet Sahabat Tampil di Profil &amp; Leaderboard!</span>{' '}
                  Beli dengan Koin Belajar agar tampil menemani Avatar 3D kamu. Item langka{' '}
                  <strong className="text-red-700">Naga Api Legendaris</strong> terbang melintas megah sambil menyemburkan api &amp; otomatis membuka latar{' '}
                  <strong>Sarang Naga Vulkanik</strong>!
                </div>
              </div>
            )}

            {activeTab === 'emote' && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm text-rose-950">
                <Music className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Tampil Meriah di Profil &amp; Podium Juara!</span>{' '}
                  Pilih joget viral seperti <strong>Joget Kicau Mania</strong> atau{' '}
                  <strong>Joget Pacu Jalur Aura</strong>, ketuk <em>Pratinjau</em> untuk menonton koreografinya langsung di karakter 3D-mu!
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {visibleItems.map((item) => {
                const isOwned = student.unlockedItems.includes(item.id);
                const isEquipped =
                  (item.slot === 'frame' && student.equippedFrame === item.id) ||
                  (item.slot === 'avatar' &&
                    item.avatarPart &&
                    item.avatarValue &&
                    (item.avatarPart === 'emote'
                      ? (avatar3d.equippedEmote || 'idle') === item.avatarValue
                      : avatar3d[item.avatarPart] === item.avatarValue));

                const slotKey = getPreviewSlotKey(item);
                const isPreviewing = previewSelections[slotKey] === item.id;
                const effectivePrice = isDev
                  ? 0
                  : getDiscountedShopPrice(item.price, activeDiscountPct);
                const canAfford = isDev || student.coins >= effectivePrice;
                const isBusy =
                  busyItemId === item.id ||
                  busyItemId === item.avatarValue ||
                  busyItemId === '__batch__';

                const previewAvatarConfig: Avatar3DConfig =
                  item.slot === 'avatar' && item.avatarPart && item.avatarValue && item.avatarPart !== 'emote'
                    ? {
                        ...avatar3d,
                        [item.avatarPart]: item.avatarValue,
                        ...(item.autoEquipBackgroundValue
                          ? { background: item.autoEquipBackgroundValue }
                          : {}),
                      }
                    : avatar3d;

                const previewFrame: FrameId =
                  item.slot === 'frame' ? (item.id as FrameId) : student.equippedFrame;

                const itemRarity = getItemRarity(item);
                const rarityMeta = RARITY_META[itemRarity];

                return (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between gap-3.5 rounded-2xl border p-4 transition ${
                      isPreviewing
                        ? 'border-amber-400 ring-2 ring-amber-400/35 bg-amber-50'
                        : isEquipped
                          ? 'border-emerald-400 bg-emerald-50/70'
                          : isOwned
                            ? 'border-sky-200 bg-sky-50/40'
                            : itemRarity === 'rare'
                              ? 'border-rose-300 bg-rose-50/45'
                              : itemRarity === 'exclusive'
                                ? 'border-amber-300 bg-amber-50/40'
                                : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <RobloxAvatarSnapshot
                        config={previewAvatarConfig}
                        frame={previewFrame}
                        size="sm"
                        alt={item.name}
                        hideSukmaBranding={isSmp}
                      />

                      <div className="min-w-0 space-y-1">
                        {item.themeTag && (
                          <div className="text-[11px] font-bold text-sky-700 truncate">
                            {item.themeTag}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-display text-sm sm:text-base font-bold text-slate-900">
                            {item.name}
                          </span>
                          <span
                            className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${rarityMeta.badgeClass}`}
                          >
                            {rarityMeta.label}
                          </span>
                          {item.fridayDrop && (
                            <span className="inline-flex items-center rounded-md border border-indigo-300 bg-indigo-100 px-1.5 py-0.5 text-[10px] font-extrabold text-indigo-900">
                              Misi Jum&apos;at
                            </span>
                          )}
                          {rarityMeta.vfxScale > 0 && (
                            <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                              {rarityMeta.scaleLabel}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {item.description}
                        </p>
                        {item.effectLabel && (
                          <div className="flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                            <Sparkles className="h-3 w-3 shrink-0" />
                            <span>{item.effectLabel}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="inline-flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums text-amber-800">
                        <Coins className="h-4 w-4 text-amber-600 shrink-0" />
                        {isDev ? (
                          <span className="rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-extrabold text-emerald-800">
                            0 Koin · Developer
                          </span>
                        ) : item.fridayDrop ? (
                          <span className="rounded-md border border-indigo-300 bg-indigo-50 px-2 py-0.5 text-xs font-extrabold text-indigo-900">
                            Hadiah Misi Jum&apos;at
                          </span>
                        ) : item.rewardOnly ? (
                          <span className="rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-extrabold text-amber-900">
                            Hadiah Eksklusif Event Minggu
                          </span>
                        ) : activeDiscountPct > 0 && effectivePrice < item.price ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span className="text-emerald-700 font-extrabold">
                              {effectivePrice.toLocaleString('id-ID')}
                            </span>
                            <span className="text-xs text-slate-400 line-through">
                              {item.price.toLocaleString('id-ID')}
                            </span>
                            <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-800">
                              -{activeDiscountPct}%
                            </span>
                          </span>
                        ) : (
                          <span>{item.price.toLocaleString('id-ID')}</span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => togglePreviewItem(item)}
                          className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1 transition whitespace-nowrap ${
                            isPreviewing
                              ? 'border-amber-500 bg-amber-500 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-400 hover:bg-sky-50'
                          }`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>{isPreviewing ? 'Dipratinjau' : 'Pratinjau'}</span>
                        </button>

                        {isEquipped ? (
                          <span className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white whitespace-nowrap">
                            <Check className="h-4 w-4" />
                            <span>Dipakai</span>
                          </span>
                        ) : isOwned ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleEquip(
                                item.id,
                                item.slot,
                                item.avatarPart,
                                item.avatarValue,
                              )
                            }
                            className="min-h-[38px] rounded-xl border border-sky-600 bg-white px-3.5 py-1.5 text-xs font-bold text-sky-700 hover:bg-sky-50 transition whitespace-nowrap"
                          >
                            {isBusy ? 'Memasang...' : 'Pakai Sekarang'}
                          </button>
                        ) : !isDev && item.fridayDrop ? (
                          <span className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-indigo-300 bg-indigo-50 px-3 py-1.5 text-[11px] font-bold text-indigo-900 whitespace-nowrap">
                            Terkunci (Misi Jum&apos;at)
                          </span>
                        ) : !isDev && item.rewardOnly ? (
                          <span className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-900 whitespace-nowrap">
                            Hadiah Event Minggu (5/5 Pos)
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford || isBusy}
                            onClick={() => openPurchaseConfirmSingle(item)}
                            title={
                              !canAfford
                                ? `Kurang ${(effectivePrice - student.coins).toLocaleString('id-ID')} Koin lagi`
                                : `Buka ${item.name}`
                            }
                            className="min-h-[38px] rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-500 disabled:opacity-55 disabled:bg-slate-200 disabled:text-slate-600 inline-flex items-center gap-1.5 transition whitespace-nowrap"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>
                              {isDev
                                ? isBusy
                                  ? 'Membuka...'
                                  : 'Buka Gratis (Dev)'
                                : canAfford
                                  ? isBusy
                                    ? 'Membeli...'
                                    : 'Buka Item'
                                  : `Kurang ${(effectivePrice - student.coins).toLocaleString('id-ID')}`}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          </>
          )}
        </div>
      </div>

      {/* Explicit Purchase Confirmation Dialog */}
      {pendingPurchase && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi Pembelian Toko Koin"
        >
          <div className="w-full max-w-md rounded-3xl border-2 border-amber-300 bg-white p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400 text-slate-950 shrink-0">
                  <ShoppingBag className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    Konfirmasi Beli Item
                  </h3>
                  <p className="text-xs font-semibold text-slate-600">
                    Pastikan pilihanmu tepat sebelum Koin dipotong!
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={busyItemId !== null}
                onClick={() => setPendingPurchase(null)}
                aria-label="Batal pembelian"
                className="rounded-xl border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {pendingPurchase.mode === 'single' ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 flex items-center gap-3">
                <RobloxAvatarSnapshot
                  config={
                    pendingPurchase.item.slot === 'avatar' &&
                    pendingPurchase.item.avatarPart &&
                    pendingPurchase.item.avatarValue &&
                    pendingPurchase.item.avatarPart !== 'emote'
                      ? {
                          ...avatar3d,
                          [pendingPurchase.item.avatarPart]: pendingPurchase.item.avatarValue,
                        }
                      : avatar3d
                  }
                  frame={
                    pendingPurchase.item.slot === 'frame'
                      ? (pendingPurchase.item.id as FrameId)
                      : student.equippedFrame
                  }
                  size="sm"
                  alt={pendingPurchase.item.name}
                  hideSukmaBranding={isSmp}
                />
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold text-slate-900">
                    {pendingPurchase.item.name}
                  </div>
                  <div className="text-xs text-slate-600 line-clamp-2">
                    {pendingPurchase.item.description}
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5 max-h-40 overflow-y-auto">
                <div className="text-xs font-bold text-slate-700">
                  Kombinasi {pendingPurchase.entries.length} Item Terpilih:
                </div>
                {pendingPurchase.entries.map((e) => (
                  <div key={e.item.id} className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 truncate">{e.item.name}</span>
                    <span className="font-mono font-bold text-amber-800 shrink-0">
                      {isDev ? '0' : e.effectivePrice.toLocaleString('id-ID')} Koin
                    </span>
                  </div>
                ))}
              </div>
            )}

            {(() => {
              const cost =
                pendingPurchase.mode === 'single'
                  ? pendingPurchase.effectivePrice
                  : pendingPurchase.totalCost;
              const orig =
                pendingPurchase.mode === 'single'
                  ? pendingPurchase.originalPrice
                  : pendingPurchase.totalOriginal;
              const discountPct = pendingPurchase.discountPct;
              const afterBalance = isDev ? student.coins : student.coins - cost;

              return (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/75 p-3.5 space-y-1.5 text-xs font-mono tabular-nums">
                  {discountPct > 0 && !isDev && orig > cost && (
                    <div className="flex items-center justify-between text-emerald-700 font-bold">
                      <span>Harga Normal → Diskon {discountPct}%</span>
                      <span>
                        <span className="line-through text-slate-400 mr-1.5">
                          {orig.toLocaleString('id-ID')}
                        </span>
                        {cost.toLocaleString('id-ID')} Koin
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-slate-700">
                    <span>Saldo Koin Saat Ini</span>
                    <span className="font-bold">
                      {isDev ? 'Dev Mode' : `${student.coins.toLocaleString('id-ID')} Koin`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-rose-700 font-bold">
                    <span>Total Harga Beli</span>
                    <span>-{isDev ? 0 : cost.toLocaleString('id-ID')} Koin</span>
                  </div>
                  <div className="border-t border-amber-200 pt-1.5 flex items-center justify-between text-sm font-extrabold text-slate-900">
                    <span>Saldo Setelah Beli</span>
                    <span className={afterBalance < 0 ? 'text-rose-600' : 'text-emerald-700'}>
                      {isDev ? 'Dev Mode' : `${afterBalance.toLocaleString('id-ID')} Koin`}
                    </span>
                  </div>
                </div>
              );
            })()}

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                disabled={busyItemId !== null}
                onClick={() => setPendingPurchase(null)}
                className="flex-1 min-h-[42px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busyItemId !== null}
                onClick={executeConfirmedPurchase}
                className="flex-1 min-h-[42px] rounded-xl bg-amber-600 hover:bg-amber-500 px-4 py-2 text-xs font-extrabold text-white inline-flex items-center justify-center gap-1.5"
              >
                <Check className="h-4 w-4" />
                <span>{busyItemId !== null ? 'Memproses...' : 'Konfirmasi Beli'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
