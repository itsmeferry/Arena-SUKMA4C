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
  getItemRarity,
  getShopItemById,
  isDarkThemedFrame,
  resolveStudentAvatar3d,
} from '../data/shopCatalog';
import { getSubjectById } from '../data/subjects';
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
  ShopSlot,
  StudentProfile,
  SubjectId,
} from '../types/quiz';
import { apiFetch } from '../utils/apiBase';
import { computeFairSubjectXpSummary, getLevelInfo } from '../utils/leveling';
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

interface CoinShopModalProps {
  student: StudentProfile;
  results?: QuizResultRecord[];
  initialTab?: ShopModalTab;
  studentLockToken?: string | null;
  isParentPortal?: boolean;
  onClose: () => void;
  onStudentUpdated: (updated: StudentProfile) => void;
}

const TABS: { id: ShopModalTab; label: string }[] = [
  { id: 'hat_glasses', label: 'Topi & Kacamata' },
  { id: 'outfit', label: 'Kostum & SUKMA' },
  { id: 'pet', label: 'Pet Sahabat' },
  { id: 'back', label: 'Sayap & Punggung' },
  { id: 'emote', label: 'Joget Viral' },
  { id: 'background', label: 'Latar Profil' },
  { id: 'frame', label: 'Bingkai Profil' },
];

export function CoinShopModal({
  student,
  results = [],
  initialTab = 'hat_glasses',
  studentLockToken,
  isParentPortal = false,
  onClose,
  onStudentUpdated,
}: CoinShopModalProps) {
  const [activeTab, setActiveTab] = useState<ShopModalTab>(initialTab);
  const [showBaseFree, setShowBaseFree] = useState(true);
  const [showCoinDetailLog, setShowCoinDetailLog] = useState(false);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [previewItemId, setPreviewItemId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowTick(Date.now()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const avatar3d = resolveStudentAvatar3d(student);
  const previewItem = useMemo(
    () => (previewItemId ? getShopItemById(previewItemId) : undefined),
    [previewItemId],
  );

  const effectiveAvatar3d: Avatar3DConfig = useMemo(() => {
    if (
      previewItem?.slot === 'avatar' &&
      previewItem.avatarPart &&
      previewItem.avatarValue
    ) {
      return {
        ...avatar3d,
        [previewItem.avatarPart]: previewItem.avatarValue,
        ...(previewItem.autoEquipBackgroundValue
          ? { background: previewItem.autoEquipBackgroundValue }
          : {}),
      };
    }
    return avatar3d;
  }, [avatar3d, previewItem]);

  const effectiveFrame: FrameId =
    previewItem?.slot === 'frame'
      ? (previewItem.id as FrameId)
      : student.equippedFrame;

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

  const effectiveEmote: AvatarEmote =
    previewItem?.slot === 'avatar' &&
    previewItem.avatarPart === 'emote' &&
    previewItem.avatarValue
      ? (previewItem.avatarValue as AvatarEmote)
      : ((avatar3d.equippedEmote as AvatarEmote) || 'idle');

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

  const studentResultsForLevel = useMemo(
    () => getStudentResults(student.name, student.id, results),
    [student.name, student.id, results],
  );

  const studentLevelInfo = useMemo(() => {
    const fairXp =
      studentResultsForLevel.length > 0
        ? computeFairSubjectXpSummary(studentResultsForLevel).totalFairXp
        : Math.max(0, student.totalXp || 0);
    return getLevelInfo(fairXp);
  }, [studentResultsForLevel, student.totalXp]);

  const activeDiscountPct = useMemo(
    () => getLevelShopDiscountPct(studentLevelInfo.level, sundayStatus.isActive),
    [studentLevelInfo.level, sundayStatus.isActive],
  );
  const studentDiscountTier = useMemo(
    () => getDiscountTierForLevel(studentLevelInfo.level),
    [studentLevelInfo.level],
  );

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
      const meta = isSunday ? null : getSubjectById(r.subjectId as SubjectId);
      const existing = bySubject.get(r.subjectId);
      if (existing) {
        existing.totalCoins += earned;
        existing.sessions += 1;
        existing.bestScore = Math.max(existing.bestScore, r.score);
      } else {
        bySubject.set(r.subjectId, {
          subjectId: r.subjectId,
          shortTitle: isSunday ? SUNDAY_EVENT_SHORT_TITLE : meta?.shortTitle || r.subjectTitle,
          accentBgClass: isSunday ? 'bg-amber-600' : meta?.accentBgClass || 'bg-amber-500',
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
    const spentCoins = Math.max(0, totalEarned - student.coins);
    const recentCoinSessions = [...studentResults]
      .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime())
      .slice(0, 8);

    return {
      subjectsList,
      maxSubjectCoins,
      sessionCount: studentResults.length,
      sessionCoinsTotal,
      totalEarned,
      spentCoins,
      recentCoinSessions,
    };
  }, [studentResultsForLevel, student.totalCoinsEarned, student.coins]);

  const visibleItems = SHOP_CATALOG.filter((item) => {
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

  const buildAuthHeaders = (): Record<string, string> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (isParentPortal) {
      headers['x-parent-portal'] = '1';
    } else if (studentLockToken) {
      headers['x-student-token'] = studentLockToken;
    }
    return headers;
  };

  const handleBuy = async (itemId: string) => {
    setBusyItemId(itemId);
    setFeedbackMsg(null);
    try {
      const res = await apiFetch(`/api/students/${encodeURIComponent(student.id)}/shop/buy`, {
        method: 'POST',
        headers: buildAuthHeaders(),
        body: JSON.stringify({ itemId }),
      });
      const json = await res.json();
      if (!res.ok) {
        sfx.playWrong();
        setFeedbackMsg(json.error || 'Gagal membeli item.');
      } else if (json.student) {
        sfx.playVictory();
        onStudentUpdated(json.student);
        if (previewItemId === itemId) setPreviewItemId(null);
        setFeedbackMsg(
          json.appliedDiscountPct > 0
            ? `Berhasil dibuka dengan Diskon Level ${json.appliedDiscountPct}% (${Number(json.paidPrice || 0).toLocaleString('id-ID')} koin) & langsung terpasang!`
            : 'Berhasil dibuka & langsung terpasang di Avatar 3D kamu!',
        );
      }
    } catch {
      setFeedbackMsg('Koneksi bermasalah. Coba sesaat lagi.');
    } finally {
      setBusyItemId(null);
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
      const res = await apiFetch(`/api/students/${encodeURIComponent(student.id)}/shop/equip`, {
        method: 'POST',
        headers: buildAuthHeaders(),
        body: JSON.stringify({ itemId, slot, avatarPart, avatarValue }),
      });
      const json = await res.json();
      if (res.ok && json.student) {
        sfx.playTap();
        onStudentUpdated(json.student);
        setPreviewItemId(null);
      } else if (json.error) {
        setFeedbackMsg(json.error);
      }
    } catch {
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
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShoppingBag className="h-5 w-5 text-amber-600 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 truncate">
                Studio Avatar 3D &amp; Bingkai Profil
              </h2>
              <p className="text-xs text-slate-600 truncate">
                Desain karakter Roblox 3D, pet &amp; joget viral milik{' '}
                <strong className="text-slate-900">{student.name}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 font-mono text-sm font-bold tabular-nums text-amber-900">
              <Coins className="h-4 w-4 text-amber-600" />
              <span>{student.coins.toLocaleString('id-ID')} Koin</span>
            </div>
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
                heightClass="h-60 sm:h-64"
                label={previewItem ? `Pratinjau · ${previewItem.name}` : undefined}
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
                  {(hasCustomHat || hasGlasses || hasBackItem || hasPet || hasCustomEmote || student.equippedFrame !== 'frame_default') && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {hasCustomHat && (
                        <button
                          type="button"
                          onClick={() => handleEquip('hair_spiky', 'avatar', 'hairOrHat', 'hair_spiky')}
                          className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Lepas Topi</span>
                        </button>
                      )}
                      {hasGlasses && (
                        <button
                          type="button"
                          onClick={() => handleEquip('glasses_none', 'avatar', 'glasses', 'glasses_none')}
                          className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Lepas Kacamata</span>
                        </button>
                      )}
                      {hasBackItem && (
                        <button
                          type="button"
                          onClick={() => handleEquip('back_none', 'avatar', 'backItem', 'back_none')}
                          className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Lepas Punggung</span>
                        </button>
                      )}
                      {hasPet && (
                        <button
                          type="button"
                          onClick={() => handleEquip('pet_none', 'avatar', 'pet', 'pet_none')}
                          className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Lepas Pet</span>
                        </button>
                      )}
                      {hasCustomEmote && (
                        <button
                          type="button"
                          onClick={() => handleEquip('idle', 'avatar', 'emote', 'idle')}
                          className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 border border-slate-200 hover:bg-slate-50 inline-flex items-center gap-1"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Santai Default</span>
                        </button>
                      )}
                      {student.equippedFrame !== 'frame_default' && (
                        <button
                          type="button"
                          onClick={() => handleEquip('frame_default', 'frame')}
                          className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 border border-slate-200 hover:bg-slate-50"
                        >
                          Bingkai Klasik
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {previewItem && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                      <Eye className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                      <span className="truncate">Pratinjau Sementara: {previewItem.name}</span>
                    </div>
                    {previewItem.effectLabel && (
                      <div className="mt-0.5 text-[11px] font-semibold text-amber-800 truncate">
                        Efek aktif di 3D: {previewItem.effectLabel}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!student.unlockedItems.includes(previewItem.id) ? (() => {
                      const previewPrice = getDiscountedShopPrice(previewItem.price, activeDiscountPct);
                      const canAffordPreview = student.coins >= previewPrice;
                      return (
                        <button
                          type="button"
                          disabled={!canAffordPreview || busyItemId === previewItem.id}
                          onClick={() => handleBuy(previewItem.id)}
                          className="rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-500 disabled:opacity-45 disabled:bg-slate-200 disabled:text-slate-600 whitespace-nowrap"
                        >
                          {canAffordPreview
                            ? `Buka (${previewPrice.toLocaleString('id-ID')} Koin${activeDiscountPct > 0 ? ` · -${activeDiscountPct}%` : ''})`
                            : `Koin Kurang (${previewPrice.toLocaleString('id-ID')})`}
                        </button>
                      );
                    })() : (
                      <button
                        type="button"
                        disabled={busyItemId === previewItem.id}
                        onClick={() =>
                          handleEquip(
                            previewItem.id,
                            previewItem.slot,
                            previewItem.avatarPart,
                            previewItem.avatarValue,
                          )
                        }
                        className="rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-500 whitespace-nowrap"
                      >
                        Pakai Sekarang
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        sfx.playTap();
                        setPreviewItemId(null);
                      }}
                      className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                    >
                      Reset Pratinjau
                    </button>
                  </div>
                </div>
              )}

              {/* Focused Shop Tabs */}
              <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1 p-1 bg-slate-200/80 rounded-2xl">
                {TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      sfx.playTap();
                      setActiveTab(tab.id);
                      setFeedbackMsg(null);
                    }}
                    className={`min-h-[38px] flex-1 px-2.5 py-1.5 text-xs font-bold rounded-xl transition-colors whitespace-nowrap ${
                      activeTab === tab.id
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {feedbackMsg && (
            <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm font-semibold text-sky-900">
              {feedbackMsg}
            </div>
          )}

          {/* Sunday Level-Based Toko Avatar Discount Banner */}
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

          {/* Coin Earnings History Summary Panel per Subject */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50/55 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-amber-700 shrink-0" />
                <div>
                  <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">
                    Ringkasan Riwayat Perolehan Koin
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

            {showCoinDetailLog && coinHistory.recentCoinSessions.length > 0 && (
              <div className="rounded-xl border border-amber-200/80 bg-white p-3 space-y-1.5 max-h-44 overflow-y-auto">
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                  Riwayat Perolehan Koin Terbaru
                </div>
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

          {/* Free Base Appearance Customizer (always accessible) */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Palette className="h-4 w-4 text-sky-600" />
                <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">
                  Gaya Dasar Avatar 3D (Gratis Kapan Saja)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowBaseFree((v) => !v)}
                className="text-xs font-bold text-sky-700 hover:underline whitespace-nowrap"
              >
                {showBaseFree ? 'Sembunyikan' : 'Tampilkan'}
              </button>
            </div>

            {showBaseFree && (
              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-slate-600">Warna Karakter:</div>
                  <div className="flex flex-wrap gap-2">
                    {SKIN_TONE_OPTIONS.map((tone) => {
                      const selected = avatar3d.skinTone === tone.id;
                      return (
                        <button
                          key={tone.id}
                          type="button"
                          disabled={busyItemId === tone.id}
                          onClick={() => handleEquip(tone.id, 'avatar', 'skinTone', tone.id)}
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
                      { slot: 'hairOrHat', title: 'Rambut Dasar / Polos' },
                      { slot: 'face', title: 'Ekspresi Dasar' },
                      { slot: 'shirt', title: 'Kaos Dasar' },
                      { slot: 'pants', title: 'Warna Celana & Bawahan SUKMA' },
                      { slot: 'emote', title: 'Joget & Gerakan Dasar (Gratis)' },
                      { slot: 'background', title: 'Latar Profil Dasar (Gratis)' },
                    ] as const
                  ).map((group) => (
                    <div
                      key={group.slot}
                      className={`space-y-1.5 ${group.slot === 'background' ? 'sm:col-span-2' : ''}`}
                    >
                      <div className="text-xs font-bold text-slate-600">{group.title}:</div>
                      <div className="flex flex-wrap gap-1.5">
                        {FREE_AVATAR_OPTIONS[group.slot].map((opt) => {
                          const currentSlotVal =
                            group.slot === 'emote' ? avatar3d.equippedEmote || 'idle' : avatar3d[group.slot];
                          const active = currentSlotVal === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              disabled={busyItemId === opt.value}
                              onClick={() =>
                                handleEquip(opt.value, 'avatar', group.slot, opt.value)
                              }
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
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Focused Shop Items Grid */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">
                {activeTab === 'hat_glasses'
                  ? 'Topi, Kacamata & Ekspresi Spesial 3D'
                  : activeTab === 'outfit'
                    ? 'Seragam Ala Anak SUKMA & Kostum Baju 3D'
                    : activeTab === 'pet'
                      ? 'Pet Sahabat Belajar 3D (Naga Api & Pet Mapel)'
                      : activeTab === 'emote'
                        ? 'Joget Viral TikTok & Gaya Podium 3D'
                        : activeTab === 'back'
                          ? 'Ransel, Jubah, Gitar & Jetpack 3D'
                          : activeTab === 'background'
                            ? 'Latar Belakang Profil & Studio 3D'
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

                const isPreviewing = previewItemId === item.id;
                const effectivePrice = getDiscountedShopPrice(item.price, activeDiscountPct);
                const canAfford = student.coins >= effectivePrice;
                const isBusy = busyItemId === item.id || busyItemId === item.avatarValue;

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
                        {activeDiscountPct > 0 && effectivePrice < item.price ? (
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
                          onClick={() => {
                            sfx.playTap();
                            setPreviewItemId((curr) => (curr === item.id ? null : item.id));
                          }}
                          className={`min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1 transition whitespace-nowrap ${
                            isPreviewing
                              ? 'border-amber-500 bg-amber-500 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-400 hover:bg-sky-50'
                          }`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>{isPreviewing ? 'Sedang Dicoba' : 'Pratinjau'}</span>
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
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford || isBusy}
                            onClick={() => handleBuy(item.id)}
                            className="min-h-[38px] rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-500 disabled:opacity-45 disabled:bg-slate-200 disabled:text-slate-500 inline-flex items-center gap-1.5 transition whitespace-nowrap"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>
                              {canAfford ? (isBusy ? 'Membeli...' : 'Buka Item') : 'Koin Kurang'}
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
        </div>
      </div>
    </div>
  );
}
