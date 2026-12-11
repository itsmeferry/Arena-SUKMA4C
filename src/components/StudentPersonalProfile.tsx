import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookCheck,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Crown,
  Flame,
  Gem,
  Gift,
  GraduationCap,
  Image as ImageIcon,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  Medal,
  Music,
  Palette,
  PawPrint,
  Percent,
  Play,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import {
  BACKGROUND_THEMES,
  EMOTE_META,
  FRAME_STYLES,
  PET_META,
  RARITY_META,
  getItemRarity,
  getShopItemById,
  hasEquippedSukmaItem,
  isDarkThemedFrame,
  resolveStudentAvatar3d,
} from '../data/shopCatalog';
import { getSubjectById, getSubjectsForGrade, isSmpGrade } from '../data/subjects';
import {
  formatCountdownWib,
  getDiscountTierForLevel,
  getLevelShopDiscountPct,
  getSundayEventStatus,
} from '../data/sundayEvent';
import { getDynamicTitleById, getPetEvolutionStage } from '../data/engagementCatalog';
import { getGradeById } from '../data/worldConfig';
import type { StudentEngagementState } from '../types/platform';
import type {
  AvatarEmote,
  LeaderboardEntry,
  ParentConfig,
  QuizResultRecord,
  StudentProfile,
  SubjectConfig,
  SubjectId,
} from '../types/quiz';
import { evaluateAchievements } from '../utils/achievements';
import {
  LEVEL_TIERS,
  computeFairSubjectXpSummary,
  computeTotalFairArenaXp,
  getLevelInfo,
  type LevelBadgeTier,
} from '../utils/leveling';
import { sfx } from '../utils/sound';
import { ActivityCalendar } from './ActivityCalendar';
import { apiFetch } from '../utils/apiBase';
import { clearPhoneNotificationTag } from '../utils/pushNotifications';
import type { ShopModalTab } from './CoinShopModal';
import { FrameMiniEmblem } from './KakKikoAvatar';
import { RobloxAvatar3D, RobloxAvatarSnapshot } from './RobloxAvatar3D';
import { SukmaLogoBadge } from './SukmaLogoBadge';

interface StudentPersonalProfileProps {
  student: StudentProfile;
  studentLockToken?: string | null;
  studentResults: QuizResultRecord[];
  completedSubjects: Set<SubjectId>;
  parentConfig: ParentConfig;
  nextReadySubject: SubjectConfig;
  gradeLevel?: string;
  displayCoins?: number;
  coinGainDelta?: number | null;
  currentRankEntry?: LeaderboardEntry | null;
  engagement?: StudentEngagementState | null;
  completedTopicsCount?: number;
  studentClasses?: Array<{
    id: string;
    name: string;
    gradeId?: string;
    schoolName?: string | null;
    joinCode?: string;
    studentCount?: number;
  }>;
  onOpenEngagement?: () => void;
  onRefreshClasses?: () => Promise<void> | void;
  showSingleWebGL?: boolean;
  onStudentUpdated?: (updated: StudentProfile) => void;
  onShareRank?: (entry: LeaderboardEntry) => void;
  onEquipEmote?: (emote: AvatarEmote) => void;
  onStartSubject: (id: SubjectId) => void;
  onOpenShop: (tab?: ShopModalTab) => void;
  onOpenStudio?: (tab?: ShopModalTab) => void;
  onOpenRewardCenter?: () => void;
  onOpenSundayEvent?: () => void;
  onLogoutStudent?: () => void;
}

function LevelTierBadgeIcon({ tier, className = 'h-4 w-4' }: { tier: LevelBadgeTier; className?: string }) {
  switch (tier) {
    case 'legend':
      return <Crown className={className} />;
    case 'diamond':
      return <Gem className={className} />;
    case 'gold':
      return <Trophy className={className} />;
    case 'silver':
      return <Medal className={className} />;
    case 'bronze':
      return <ShieldCheck className={className} />;
    case 'starter':
    default:
      return <Star className={className} />;
  }
}

export function StudentPersonalProfile({
  student,
  studentLockToken,
  studentResults,
  completedSubjects,
  parentConfig,
  nextReadySubject,
  gradeLevel = 'sd-4',
  displayCoins,
  coinGainDelta,
  currentRankEntry,
  engagement,
  completedTopicsCount = 0,
  studentClasses = [],
  onOpenEngagement,
  onRefreshClasses,
  showSingleWebGL = true,
  onStudentUpdated,
  onShareRank,
  onEquipEmote,
  onStartSubject,
  onOpenShop,
  onOpenStudio,
  onOpenRewardCenter,
  onOpenSundayEvent,
  onLogoutStudent,
}: StudentPersonalProfileProps) {
  const avatar3d = resolveStudentAvatar3d(student);
  const [emote, setEmote] = useState<AvatarEmote>(
    (avatar3d.equippedEmote as AvatarEmote) || 'idle',
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [recoveryPinInput, setRecoveryPinInput] = useState('');
  const [savingRecoveryPin, setSavingRecoveryPin] = useState(false);
  const [recoveryPinFeedback, setRecoveryPinFeedback] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [joiningClass, setJoiningClass] = useState(false);
  const [joinClassFeedback, setJoinClassFeedback] = useState<{ text: string; isError?: boolean } | null>(null);
  const [creatingParentInvite, setCreatingParentInvite] = useState(false);
  const [parentInviteRecord, setParentInviteRecord] = useState<{
    code: string;
    expiresAt: string;
  } | null>(null);
  const [parentInviteError, setParentInviteError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const shownCoins = displayCoins ?? student.coins;

  useEffect(() => {
    setRecoveryPinInput('');
    setRecoveryPinFeedback(null);
    setJoinCodeInput('');
    setJoinClassFeedback(null);
    setParentInviteRecord(null);
    setParentInviteError(null);
  }, [student.id]);

  useEffect(() => {
    setEmote((avatar3d.equippedEmote as AvatarEmote) || 'idle');
  }, [student.id, avatar3d.equippedEmote]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const activeFrame = FRAME_STYLES[student.equippedFrame] || FRAME_STYLES.frame_default;
  const isDarkFrame = isDarkThemedFrame(student.equippedFrame);
  const activeBgTheme =
    BACKGROUND_THEMES[avatar3d.background || 'bg_sky_arena'] || BACKGROUND_THEMES.bg_sky_arena;
  const activePetMeta = avatar3d.pet && avatar3d.pet !== 'pet_none' ? PET_META[avatar3d.pet] : undefined;
  const activePetCare =
    avatar3d.pet && avatar3d.pet !== 'pet_none'
      ? engagement?.petCareByPetId?.[avatar3d.pet]
      : undefined;
  const activePetStage = activePetMeta ? getPetEvolutionStage(activePetCare?.xp || 0) : null;
  const activeViralEmoteMeta =
    emote && emote.startsWith('emote_') ? EMOTE_META[emote] : undefined;
  const hasSukmaEmblem = hasEquippedSukmaItem(avatar3d, student.equippedFrame);

  const unlockedEmotes = useMemo<AvatarEmote[]>(() => {
    const out: AvatarEmote[] = [];
    for (const itemId of student.unlockedItems) {
      const item = getShopItemById(itemId);
      if (item?.avatarPart === 'emote' && item.avatarValue) {
        out.push(item.avatarValue as AvatarEmote);
      }
    }
    return out;
  }, [student.unlockedItems]);

  const handleSelectEmote = (next: AvatarEmote) => {
    setEmote(next);
    if (onEquipEmote) {
      onEquipEmote(next);
    }
  };

  const allBadges = evaluateAchievements(
    studentResults,
    parentConfig.targetScore,
    student,
    null,
    engagement,
    completedTopicsCount,
  );
  const earnedMedals = allBadges.filter((b) => b.earned);

  const fairSummary = useMemo(
    () => computeFairSubjectXpSummary(studentResults),
    [studentResults],
  );
  const combinedArenaXp = useMemo(
    () => computeTotalFairArenaXp(studentResults, engagement, completedTopicsCount),
    [studentResults, engagement, completedTopicsCount],
  );
  const fairTotalXp =
    studentResults.length > 0 || engagement || completedTopicsCount > 0
      ? Math.max(combinedArenaXp, Math.max(0, student.totalXp || 0))
      : Math.max(0, student.totalXp || 0);
  const isSmp = isSmpGrade(gradeLevel);
  const gradeSubjects = useMemo(() => getSubjectsForGrade(gradeLevel), [gradeLevel]);
  const gradeSubjectIds = useMemo(
    () => new Set<SubjectId>(gradeSubjects.map((s) => s.id)),
    [gradeSubjects],
  );
  const completedGradeSubjects = useMemo(
    () => Array.from(completedSubjects).filter((sid) => gradeSubjectIds.has(sid)),
    [completedSubjects, gradeSubjectIds],
  );
  const levelInfo = useMemo(() => getLevelInfo(fairTotalXp, gradeLevel), [fairTotalXp, gradeLevel]);
  const sundayStatus = useMemo(() => getSundayEventStatus(new Date(nowMs)), [nowMs]);
  const discountTier = useMemo(() => getDiscountTierForLevel(levelInfo.level), [levelInfo.level]);
  const activeShopDiscount = getLevelShopDiscountPct(levelInfo.level, sundayStatus.isActive);
  const academicGrade = useMemo(() => getGradeById(gradeLevel), [gradeLevel]);

  const bestScoreBySubject = useMemo(() => {
    const map = new Map<SubjectId, number>();
    for (const r of studentResults) {
      if (r.subjectId === 'event-minggu' || r.subjectId === 'misi-jumat') continue;
      const subId = r.subjectId as SubjectId;
      const prev = map.get(subId);
      if (prev === undefined || r.score > prev) {
        map.set(subId, r.score);
      }
    }
    return map;
  }, [studentResults]);

  return (
    <div
      className={`rounded-3xl border p-4 sm:p-6 xl:p-7 transition space-y-6 ${activeFrame.borderClass} ${activeFrame.bgClass}`}
    >
      {/* Top Hero: Interactive Idle 3D Roblox Avatar + Overhead Rank Badge + Flat Android 17 Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 xl:gap-6 items-start lg:items-center">
        <div className="lg:col-span-5">
          {showSingleWebGL ? (
            <RobloxAvatar3D
              config={avatar3d}
              frame={student.equippedFrame}
              emote={emote}
              onEmoteChange={handleSelectEmote}
              unlockedEmotes={unlockedEmotes}
              hideSukmaBranding={isSmp}
              petLevel={activePetStage?.level || 1}
              rankBadge={currentRankEntry?.rank ?? null}
              levelBadge={{
                level: levelInfo.level,
                title: levelInfo.title,
                badgeName: levelInfo.badgeName,
                colorHex: levelInfo.colorHex,
              }}
              heightClass="h-64 sm:h-72"
              label={`Profil 3D · ${student.name}`}
            />
          ) : (
            <div className="flex h-64 sm:h-72 items-center justify-center rounded-3xl border border-slate-200 bg-slate-50/70">
              <RobloxAvatarSnapshot
                config={avatar3d}
                frame={student.equippedFrame}
                size="lg"
                level={levelInfo.level}
                rank={currentRankEntry?.rank}
                hideSukmaBranding={isSmp}
                alt={student.name}
              />
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div className="space-y-1.5">
            <div
              className={`flex flex-wrap items-center gap-2 text-xs font-bold ${
                isDarkFrame ? 'text-cyan-200' : 'text-slate-500'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`inline-flex h-5 w-5 items-center justify-center rounded-md ${activeFrame.badgeClass}`}
                >
                  <FrameMiniEmblem frame={student.equippedFrame} className="h-3 w-3" />
                </span>
                <span>Profil Pemain 3D</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className={activeFrame.accentText}>Bingkai {activeFrame.label}</span>
              <span aria-hidden="true">·</span>
              <span>Latar {activeBgTheme.label}</span>
              {activePetMeta && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-white"
                    style={{ backgroundColor: activePetMeta.badgeHex }}
                  >
                    {activePetMeta.id === 'pet_dragon_fire' ? (
                      <Flame className="h-3 w-3 text-amber-200" />
                    ) : (
                      <PawPrint className="h-3 w-3" />
                    )}
                    <span>
                      {activePetMeta.name}
                      {activePetStage ? ` · Lv.${activePetStage.level}` : ''}
                    </span>
                  </span>
                </>
              )}
              {activeViralEmoteMeta && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2 py-0.5 text-white">
                    <Music className="h-3 w-3" />
                    <span>{activeViralEmoteMeta.shortLabel}</span>
                  </span>
                </>
              )}
              {!isSmp && hasSukmaEmblem && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2 py-0.5 text-[11px] font-extrabold text-slate-900 shadow-xs"
                    title="Atribut Resmi Kampus Mitra PintarVerse"
                  >
                    <SukmaLogoBadge size={18} showText={false} />
                    <span>Mitra Official</span>
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span
                className={`inline-flex items-center gap-1 ${
                  isDarkFrame ? 'text-emerald-300' : 'text-emerald-700'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Username Terkunci</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <h1
                className={`font-display text-2xl sm:text-3xl xl:text-4xl font-bold leading-tight break-words ${
                  isDarkFrame ? 'text-white' : 'text-slate-900'
                }`}
              >
                Halo, {student.name}!
              </h1>
              <span className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-bold text-sky-800 shrink-0">
                <GraduationCap className="h-3.5 w-3.5 text-sky-600" />
                <span>{academicGrade.label}</span>
              </span>
              {engagement?.equippedTitle && (() => {
                const titleMeta = getDynamicTitleById(engagement.equippedTitle);
                if (!titleMeta) return null;
                return (
                  <span className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-extrabold text-amber-900 shrink-0">
                    <Crown className="h-3.5 w-3.5 text-amber-600" />
                    <span>{titleMeta.label}</span>
                  </span>
                );
              })()}
            </div>

            {parentConfig.encouragementNote && (
              <p
                className={`text-xs sm:text-sm font-semibold ${
                  isDarkFrame ? 'text-sky-200' : 'text-sky-800'
                }`}
              >
                Pesan {parentConfig.parentName}: “{parentConfig.encouragementNote}”
              </p>
            )}
          </div>

          {/* 4-Column Android 17 Flat Personal Game Stats */}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-3">
            <div
              className={`relative min-w-0 overflow-hidden rounded-2xl border p-3 sm:p-3.5 transition ${
                coinGainDelta
                  ? 'border-amber-400 bg-amber-50 animate-coin-pulse'
                  : 'border-slate-200 bg-white'
              }`}
            >
              {coinGainDelta && coinGainDelta > 0 && (
                <div className="pointer-events-none absolute -top-3 right-2 z-10 inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-500 px-2.5 py-0.5 font-mono text-xs font-bold text-white animate-coin-float">
                  <Sparkles className="h-3 w-3" />
                  <span>+{coinGainDelta} Koin!</span>
                </div>
              )}
              <div className="text-[11px] font-semibold text-slate-500 truncate">Koin Saat Ini</div>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-lg sm:text-xl 2xl:text-2xl font-bold tabular-nums text-amber-700 min-w-0">
                <Coins
                  className={`h-4 w-4 sm:h-5 sm:w-5 text-amber-500 shrink-0 ${
                    coinGainDelta ? 'animate-bounce' : ''
                  }`}
                />
                <span className="truncate">{shownCoins.toLocaleString('id-ID')}</span>
              </div>
            </div>

            <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 sm:p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-semibold text-slate-500">
                <span className="truncate">{isSmp ? 'XP Adil (1x/Modul)' : 'XP Adil (1x/Mapel)'}</span>
                <span className="inline-flex items-center gap-1 font-mono font-extrabold text-sky-700 shrink-0">
                  <span>Lv.{levelInfo.level}</span>
                  {currentRankEntry && (
                    <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-900">
                      #{currentRankEntry.rank}
                    </span>
                  )}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-lg sm:text-xl 2xl:text-2xl font-bold tabular-nums text-sky-700 min-w-0">
                <Sparkles className="h-4 w-4 sm:h-5 sm:w-5 text-sky-500 shrink-0" />
                <span className="truncate">{fairTotalXp.toLocaleString('id-ID')}</span>
              </div>
            </div>

            <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 sm:p-3.5">
              <div className="text-[11px] font-semibold text-slate-500 truncate">
                {isSmp ? 'Badge Modul' : 'Badge Mapel'}
              </div>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-lg sm:text-xl 2xl:text-2xl font-bold tabular-nums text-emerald-700 min-w-0">
                <BookCheck className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-500 shrink-0" />
                <span className="truncate">
                  {completedGradeSubjects.length}/{gradeSubjects.length}
                </span>
              </div>
            </div>

            <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-3 sm:p-3.5">
              <div className="text-[11px] font-semibold text-slate-500 truncate">Medali Diraih</div>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-lg sm:text-xl 2xl:text-2xl font-bold tabular-nums text-slate-900 min-w-0">
                <Award className="h-4 w-4 sm:h-5 sm:w-5 text-amber-600 shrink-0" />
                <span className="truncate">
                  {earnedMedals.length}/{allBadges.length}
                </span>
              </div>
            </div>
          </div>

          {/* Live Sunday Event Countdown + Child-Specific Shop Discount Tier (SD only) */}
          {!isSmp && (
            <div
              className={`rounded-2xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                sundayStatus.isActive
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                  : 'border-amber-200 bg-amber-50/90 text-slate-900'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <Clock
                  className={`h-4 w-4 shrink-0 mt-0.5 ${
                    sundayStatus.isActive ? 'text-emerald-600' : 'text-amber-600'
                  }`}
                />
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-extrabold flex flex-wrap items-center gap-1.5">
                    <span>{sundayStatus.countdownTitle}:</span>
                    <span className="font-mono tabular-nums text-sm">
                      {formatCountdownWib(sundayStatus.secondsUntilChange)}
                    </span>
                  </div>
                  <p className="text-[11px] font-semibold opacity-90 leading-snug">
                    <Percent className="inline h-3 w-3 mr-1 -mt-0.5 align-middle" />
                    Diskon Toko Avatar untuk <strong>{student.name}</strong> (Lv.{levelInfo.level}):{' '}
                    <strong>-{discountTier.discountPct}%</strong>{' '}
                    {activeShopDiscount > 0 ? '(Aktif Sekarang!)' : '(Aktif Minggu 06:00–17:00 WIB)'}
                  </p>
                </div>
              </div>
              {onOpenSundayEvent && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.playTap();
                    onOpenSundayEvent();
                  }}
                  className="shrink-0 self-start sm:self-center rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600 transition whitespace-nowrap"
                >
                  Buka Event Minggu
                </button>
              )}
            </div>
          )}

          {/* Android 17 Flat Tonal Action Buttons */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onStartSubject(nextReadySubject.id)}
                className={`min-h-[44px] rounded-2xl ${nextReadySubject.accentBgClass} px-4 py-2 font-display text-xs sm:text-sm font-bold text-white hover:brightness-105 transition inline-flex items-center gap-2 whitespace-nowrap`}
              >
                <Play className="h-4 w-4 fill-white" />
                <span>Mainkan {nextReadySubject.shortTitle}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  if (onOpenStudio) onOpenStudio('hat_glasses');
                  else onOpenShop('hat_glasses');
                }}
                className="min-h-[44px] rounded-2xl border-2 border-sky-200 bg-sky-50 px-3.5 py-2 font-display text-xs sm:text-sm font-bold text-[#1554B8] hover:bg-sky-100 transition inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Palette className="h-4 w-4 text-sky-600" />
                <span>Studio Avatar 360°</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  onOpenShop('hat_glasses');
                }}
                className="min-h-[44px] rounded-2xl bg-amber-500 px-3.5 py-2 font-display text-xs sm:text-sm font-bold text-white hover:bg-amber-600 transition inline-flex items-center gap-2 whitespace-nowrap"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>Toko Koin ({student.coins.toLocaleString('id-ID')})</span>
              </button>

              {onOpenRewardCenter && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.playTap();
                    onOpenRewardCenter();
                  }}
                  className="min-h-[44px] rounded-2xl border border-violet-200 bg-violet-50 px-3.5 py-2 font-display text-xs sm:text-sm font-bold text-violet-800 hover:bg-violet-100 transition inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Trophy className="h-4 w-4 text-violet-600" />
                  <span>Pusat Prestasi</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  onOpenShop('pet');
                }}
                className="min-h-[44px] rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 font-display text-xs sm:text-sm font-bold text-emerald-800 hover:bg-emerald-100 transition inline-flex items-center gap-2 whitespace-nowrap"
              >
                <PawPrint className="h-4 w-4 text-emerald-600" />
                <span>{activePetMeta ? `Pet: ${activePetMeta.shortLabel}` : 'Toko Pet 3D'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  onOpenShop('emote');
                }}
                className="min-h-[44px] rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2 font-display text-xs sm:text-sm font-bold text-rose-800 hover:bg-rose-100 transition inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Music className="h-4 w-4 text-rose-600" />
                <span>Joget Viral</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  onOpenShop('background');
                }}
                className="min-h-[44px] rounded-2xl border border-slate-200 bg-white px-3.5 py-2 font-display text-xs sm:text-sm font-bold text-slate-800 hover:bg-slate-50 transition inline-flex items-center gap-2 whitespace-nowrap"
              >
                <ImageIcon className="h-4 w-4 text-sky-600" />
                <span>Latar Belakang</span>
              </button>

              {onOpenEngagement && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.playTap();
                    onOpenEngagement();
                  }}
                  className="min-h-[44px] rounded-2xl border border-rose-200 bg-gradient-to-r from-rose-50 to-amber-50 px-3.5 py-2 font-display text-xs sm:text-sm font-bold text-rose-800 hover:brightness-95 transition inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Flame className="h-4 w-4 text-rose-600" />
                  <span>
                    Streak ({engagement?.streakDays || 0}h) · Pet &amp; Season
                  </span>
                </button>
              )}

              {currentRankEntry && onShareRank && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.playTap();
                    onShareRank(currentRankEntry);
                  }}
                  className="min-h-[44px] rounded-2xl bg-rose-600 px-3.5 py-2 font-display text-xs sm:text-sm font-bold text-white hover:bg-rose-500 transition inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Gift className="h-4 w-4 shrink-0" />
                  <span>Kado Share Peringkat (#{currentRankEntry.rank})</span>
                </button>
              )}
              {onLogoutStudent && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.playTap();
                    onLogoutStudent();
                  }}
                  className="min-h-[44px] rounded-2xl border-2 border-rose-200 bg-rose-50 px-3.5 py-2 font-display text-xs sm:text-sm font-bold text-rose-700 hover:bg-rose-100 transition inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <LogOut className="h-4 w-4 text-rose-600 shrink-0" />
                  <span>Keluar / Ganti Akun</span>
                </button>
              )}
            </div>

            <div
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                isDarkFrame ? 'text-slate-300' : 'text-slate-600'
              }`}
            >
              <Lock className="h-3.5 w-3.5 shrink-0" />
              <span>
                Profil tersimpan aman dengan PIN. Kamu bisa klik <strong>Keluar / Ganti Akun</strong> kapan saja untuk berpindah ke akun utama atau akun lainnya.
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ==================== PIN PEMULIHAN AKUN (4-6 DIGIT) ==================== */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-sky-600 shrink-0" />
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-slate-900">
                PIN Pemulihan Akun (4–6 Digit)
              </h2>
              <p className="text-xs text-slate-600">
                Gunakan PIN pribadi agar kamu bisa melanjutkan akun &amp; koinmu saat pindah HP atau browser.
              </p>
            </div>
          </div>
          <span
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
              student.hasRecoveryPin
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            {student.hasRecoveryPin ? 'PIN Aktif' : 'Belum Diatur'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="password"
            inputMode="numeric"
            maxLength={6}
            value={recoveryPinInput}
            onChange={(e) =>
              setRecoveryPinInput(e.target.value.replace(/\D/g, '').slice(0, 6))
            }
            placeholder={student.hasRecoveryPin ? 'PIN baru (4–6 digit)' : 'Buat PIN (4–6 digit)'}
            className="w-48 min-h-[40px] rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 font-mono text-sm font-bold tracking-widest text-slate-900 focus:border-sky-500 focus:bg-white focus:outline-none"
          />
          <button
            type="button"
            disabled={savingRecoveryPin || recoveryPinInput.trim().length < 4}
            onClick={async () => {
              const trimmed = recoveryPinInput.trim();
              if (!studentLockToken) {
                setRecoveryPinFeedback({
                  text: 'Token sesi perangkat belum siap. Coba muat ulang halaman terlebih dahulu.',
                  isError: true,
                });
                return;
              }
              if (!/^\d{4,6}$/.test(trimmed)) {
                setRecoveryPinFeedback({
                  text: 'PIN Pemulihan harus terdiri dari 4–6 digit angka.',
                  isError: true,
                });
                return;
              }
              setSavingRecoveryPin(true);
              setRecoveryPinFeedback(null);
              try {
                const res = await apiFetch(
                  `/api/students/${encodeURIComponent(student.id)}/recovery-pin`,
                  {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      'x-student-token': studentLockToken,
                    },
                    body: JSON.stringify({ pin: trimmed }),
                  },
                );
                const json = await res.json().catch(() => ({}));
                if (!res.ok || !json.student) {
                  setRecoveryPinFeedback({
                    text: json.error || 'Gagal menyimpan PIN Pemulihan.',
                    isError: true,
                  });
                  return;
                }
                try {
                  sessionStorage.setItem(`arena_sukma_pin_prompt_seen_${student.id}`, '1');
                } catch {
                  // ignore
                }
                sfx.playVictory();
                void clearPhoneNotificationTag('pintarverse-pin-reminder');
                onStudentUpdated?.({ ...(json.student as StudentProfile), hasRecoveryPin: true });
                setRecoveryPinInput('');
                setRecoveryPinFeedback({ text: 'PIN Pemulihan berhasil disimpan! Akunmu sekarang aman saat keluar/masuk kembali.' });
              } catch {
                setRecoveryPinFeedback({
                  text: 'Koneksi gagal saat menyimpan PIN Pemulihan.',
                  isError: true,
                });
              } finally {
                setSavingRecoveryPin(false);
              }
            }}
            className="min-h-[40px] rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50"
          >
            {savingRecoveryPin
              ? 'Menyimpan...'
              : student.hasRecoveryPin
                ? 'Perbarui PIN'
                : 'Simpan PIN'}
          </button>
          {student.hasRecoveryPin && (
            <button
              type="button"
              disabled={savingRecoveryPin || !studentLockToken}
              onClick={async () => {
                setSavingRecoveryPin(true);
                setRecoveryPinFeedback(null);
                try {
                  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
                  if (studentLockToken) headers['x-student-token'] = studentLockToken;
                  const res = await apiFetch(
                    `/api/students/${encodeURIComponent(student.id)}/recovery-pin`,
                    {
                      method: 'POST',
                      headers,
                      body: JSON.stringify({ pin: '' }),
                    },
                  );
                  const json = await res.json().catch(() => ({}));
                  if (!res.ok || !json.student) {
                    setRecoveryPinFeedback({
                      text: json.error || 'Gagal menghapus PIN Pemulihan.',
                      isError: true,
                    });
                    return;
                  }
                  onStudentUpdated?.(json.student as StudentProfile);
                  setRecoveryPinInput('');
                  setRecoveryPinFeedback({ text: 'PIN Pemulihan dinonaktifkan.' });
                } catch {
                  setRecoveryPinFeedback({
                    text: 'Koneksi gagal saat menghapus PIN Pemulihan.',
                    isError: true,
                  });
                } finally {
                  setSavingRecoveryPin(false);
                }
              }}
              className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              Nonaktifkan PIN
            </button>
          )}
        </div>

        {recoveryPinFeedback && (
          <p
            className={`text-xs font-bold ${
              recoveryPinFeedback.isError ? 'text-rose-600' : 'text-emerald-700'
            }`}
          >
            {recoveryPinFeedback.text}
          </p>
        )}
      </div>

      {/* ==================== GABUNG KELAS & KODE TAUTAN ORANG TUA ==================== */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 font-display text-sm sm:text-base font-bold text-slate-900">
                <Users className="h-4 w-4 text-indigo-600" />
                <span>Kelas Sekolah</span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Masukkan kode kelas dari gurumu untuk masuk ke papan peringkat kelas.
              </p>
            </div>
          </div>

          {studentClasses.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {studentClasses.map((cls) => (
                <div
                  key={cls.id}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-800"
                >
                  <GraduationCap className="h-3.5 w-3.5 text-indigo-600" />
                  <span>{cls.name}</span>
                  {cls.joinCode && (
                    <span className="font-mono text-[10px] text-indigo-600">· {cls.joinCode}</span>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
              placeholder="Contoh: JOIN-SD4A"
              maxLength={18}
              className="flex-1 min-w-[160px] min-h-[40px] rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 font-mono text-sm font-bold tracking-wider text-slate-900 uppercase focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
            <button
              type="button"
              disabled={joiningClass || !studentLockToken || joinCodeInput.trim().length < 4}
              onClick={async () => {
                const code = joinCodeInput.trim().toUpperCase();
                if (!code) return;
                setJoiningClass(true);
                setJoinClassFeedback(null);
                try {
                  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
                  if (studentLockToken) headers['x-student-token'] = studentLockToken;
                  const res = await apiFetch(
                    `/api/students/${encodeURIComponent(student.id)}/join-class`,
                    {
                      method: 'POST',
                      headers,
                      body: JSON.stringify({ joinCode: code }),
                    },
                  );
                  const json = await res.json().catch(() => ({}));
                  if (!res.ok || !json.ok) {
                    setJoinClassFeedback({
                      text: json.error || 'Kode kelas tidak ditemukan atau gagal bergabung.',
                      isError: true,
                    });
                    return;
                  }
                  sfx.playVictory();
                  setJoinCodeInput('');
                  setJoinClassFeedback({
                    text: `Berhasil bergabung ke ${json.classInfo?.name || code}!`,
                  });
                  await onRefreshClasses?.();
                } catch {
                  setJoinClassFeedback({
                    text: 'Koneksi gagal saat menggabungkan ke kelas.',
                    isError: true,
                  });
                } finally {
                  setJoiningClass(false);
                }
              }}
              className="min-h-[40px] rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {joiningClass ? 'Memproses...' : 'Gabung Kelas'}
            </button>
          </div>

          {joinClassFeedback && (
            <p
              className={`text-xs font-bold ${
                joinClassFeedback.isError ? 'text-rose-600' : 'text-emerald-700'
              }`}
            >
              {joinClassFeedback.text}
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 font-display text-sm sm:text-base font-bold text-slate-900">
                <Link2 className="h-4 w-4 text-emerald-600" />
                <span>Kode Tautan Orang Tua</span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Buat kode sekali pakai (berlaku 24 jam) agar Ayah/Bunda dapat memantau rapormu di Portal Orang Tua.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={creatingParentInvite || !studentLockToken}
              onClick={async () => {
                setCreatingParentInvite(true);
                setParentInviteError(null);
                setCopiedCode(false);
                try {
                  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
                  if (studentLockToken) headers['x-student-token'] = studentLockToken;
                  const res = await apiFetch(
                    `/api/students/${encodeURIComponent(student.id)}/parent-invite`,
                    {
                      method: 'POST',
                      headers,
                    },
                  );
                  const json = await res.json().catch(() => ({}));
                  if (!res.ok || !json.invite?.code) {
                    setParentInviteError(
                      json.error || 'Gagal membuat kode tautan orang tua.',
                    );
                    return;
                  }
                  sfx.playTap();
                  setParentInviteRecord({
                    code: json.invite.code,
                    expiresAt: json.invite.expiresAt,
                  });
                } catch {
                  setParentInviteError('Koneksi gagal saat membuat kode tautan.');
                } finally {
                  setCreatingParentInvite(false);
                }
              }}
              className="min-h-[40px] rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {creatingParentInvite
                ? 'Membuat Kode...'
                : parentInviteRecord
                  ? 'Buat Kode Baru'
                  : 'Buat Kode Orang Tua'}
            </button>

            {parentInviteRecord && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5">
                <span className="font-mono text-sm font-extrabold tracking-widest text-emerald-900">
                  {parentInviteRecord.code}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      void navigator.clipboard.writeText(parentInviteRecord.code);
                      setCopiedCode(true);
                      window.setTimeout(() => setCopiedCode(false), 2000);
                    } catch {
                      // ignore
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                >
                  <Copy className="h-3 w-3" />
                  {copiedCode ? 'Tersalin' : 'Salin'}
                </button>
              </div>
            )}
          </div>

          {parentInviteRecord && (
            <p className="text-[11px] text-slate-500">
              Bagikan kode <span className="font-mono font-bold text-slate-700">{parentInviteRecord.code}</span> ke Orang Tua. Berlaku 24 jam dan otomatis hangus setelah digunakan.
            </p>
          )}
          {parentInviteError && (
            <p className="text-xs font-bold text-rose-600">{parentInviteError}</p>
          )}
        </div>
      </div>

      {/* ==================== LEVEL PETUALANG & LENCANA XP ADIL (20 LEVEL) ==================== */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl text-white shadow-sm font-mono font-extrabold"
              style={{ backgroundColor: levelInfo.colorHex }}
            >
              <span className="text-[10px] leading-none opacity-90">LV</span>
              <span className="text-xl leading-none">{levelInfo.level}</span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
                  {levelInfo.title}
                </h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold ${levelInfo.bgClass} ${levelInfo.textClass} ${levelInfo.borderClass}`}
                >
                  <LevelTierBadgeIcon tier={levelInfo.badgeTier} className="h-3.5 w-3.5 shrink-0" />
                  <span>{levelInfo.badgeName}</span>
                </span>
                {currentRankEntry && (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-extrabold text-amber-900">
                    <Trophy className="h-3 w-3 text-amber-600" />
                    <span>Peringkat #{currentRankEntry.rank}</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                XP dihitung <strong>adil 1x per {isSmp ? 'modul' : 'mapel'}</strong> agar peringkat kompetitif ·{' '}
                <strong className="font-mono text-slate-800">
                  {fairSummary.completedXpSubjects.filter((sid) => gradeSubjectIds.has(sid as SubjectId)).length}/{gradeSubjects.length}
                </strong>{' '}
                {isSmp ? 'modul sudah tuntas XP' : 'mapel sudah tuntas XP'}
              </p>
            </div>
          </div>

          <div className="text-left sm:text-right shrink-0">
            <div className="font-mono text-sm font-bold tabular-nums text-sky-700">
              {fairTotalXp.toLocaleString('id-ID')} XP
              {levelInfo.nextLevel ? (
                <span className="text-slate-500">
                  {' '}
                  / {levelInfo.nextLevel.minXp.toLocaleString('id-ID')} XP
                </span>
              ) : (
                <span className="text-rose-600"> (Lv.20 Puncak)</span>
              )}
            </div>
            <div className="text-[11px] font-semibold text-slate-500">
              {levelInfo.nextLevel ? (
                `Kurang ${levelInfo.xpRemainingToNext.toLocaleString('id-ID')} XP menuju Lv.${levelInfo.nextLevel.level}`
              ) : levelInfo.bankedOverflowXp > 0 ? (
                <span>
                  Level ditahan di Lv.20 ·{' '}
                  <strong className="text-amber-700">
                    +{levelInfo.bankedOverflowXp.toLocaleString('id-ID')} XP
                  </strong>{' '}
                  tetap ditabung untuk update level berikutnya
                </span>
              ) : isSmp ? (
                'Semua level Juara Sains SMP sudah tercapai — XP baru tetap ditabung!'
              ) : (
                'Semua level Petualang PintarVerse sudah tercapai — XP baru tetap ditabung!'
              )}
            </div>
          </div>
        </div>

        {/* Smooth XP Progress Bar + Next-Badge Target Icon */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3">
          <div className="flex-1 space-y-1.5 min-w-0">
            <div className="h-3.5 w-full overflow-hidden rounded-full bg-white border border-slate-200">
              <div
                className="h-full rounded-full transition-all duration-700 ease-out"
                style={{
                  width: `${levelInfo.progressPct}%`,
                  backgroundColor: levelInfo.colorHex,
                }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono font-semibold text-slate-600 tabular-nums">
              <span>Lv.{levelInfo.level} ({levelInfo.currentMinXp.toLocaleString('id-ID')} XP)</span>
              <span>{levelInfo.progressPct}%</span>
              <span>
                {levelInfo.nextLevel
                  ? `Target Lv.${levelInfo.nextLevel.level} (${levelInfo.nextLevel.minXp.toLocaleString('id-ID')} XP)`
                  : levelInfo.bankedOverflowXp > 0
                    ? `+${levelInfo.bankedOverflowXp.toLocaleString('id-ID')} XP Ditahan`
                    : 'Lv.15 Puncak'}
              </span>
            </div>
          </div>

          {levelInfo.nextLevel ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2 shrink-0">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                style={{ backgroundColor: levelInfo.nextLevel.colorHex }}
                title={`Badge terbuka di ${levelInfo.nextLevel.minXp.toLocaleString('id-ID')} XP`}
              >
                <LevelTierBadgeIcon tier={levelInfo.nextLevel.badgeTier} className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  Badge Berikutnya
                </div>
                <div className="font-display text-xs font-bold text-slate-900 truncate max-w-[160px]">
                  {levelInfo.nextLevel.badgeName}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 shrink-0">
              <Crown className="h-5 w-5 text-rose-600 shrink-0" />
              <div className="min-w-0">
                <div className="font-display text-xs font-bold text-rose-800">
                  Semua Lencana Level Terbuka!
                </div>
                {levelInfo.bankedOverflowXp > 0 && (
                  <div className="text-[10px] font-semibold text-amber-800">
                    Tabungan XP: +{levelInfo.bankedOverflowXp.toLocaleString('id-ID')} XP
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* 15 Level Badge Ladder with Badge Icons */}
        <div className="grid grid-cols-3 sm:grid-cols-5 xl:grid-cols-15 gap-1.5 pt-1">
          {LEVEL_TIERS.map((tier) => {
            const unlocked = fairTotalXp >= tier.minXp;
            const isCurrent = tier.level === levelInfo.level;
            return (
              <div
                key={tier.level}
                title={`Lv.${tier.level} ${tier.title} (${tier.badgeName}) — Minimal ${tier.minXp.toLocaleString('id-ID')} XP`}
                className={`rounded-xl border px-1.5 py-2 text-center transition ${
                  isCurrent
                    ? `${tier.borderClass} ${tier.bgClass} ring-2 ring-sky-400/50`
                    : unlocked
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                      : 'border-slate-200 bg-slate-50/70 text-slate-400'
                }`}
              >
                <div className="flex justify-center mb-0.5">
                  <LevelTierBadgeIcon
                    tier={tier.badgeTier}
                    className={`h-3.5 w-3.5 ${unlocked ? 'opacity-100' : 'opacity-45'}`}
                  />
                </div>
                <div className="font-mono text-[11px] font-extrabold tabular-nums">
                  Lv.{tier.level}
                </div>
                <div className="mt-0.5 font-mono text-[9px] font-semibold tabular-nums truncate">
                  {tier.minXp >= 1000 ? `${(tier.minXp / 1000).toFixed(1).replace('.0', '')}k` : tier.minXp}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ==================== KOLEKSI BADGE MAPEL / MODUL ==================== */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookCheck className="h-5 w-5 text-sky-600 shrink-0" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
                {isSmp
                  ? `Koleksi Badge Modul Sains (${completedGradeSubjects.length}/${gradeSubjects.length} Modul Tuntas)`
                  : `Koleksi Badge Mapel (${completedGradeSubjects.length}/${gradeSubjects.length} Mapel Tuntas)`}
              </h2>
              <p className="text-xs text-slate-600">
                {isSmp
                  ? 'Selesaikan minimal 1 sesi di setiap modul OSN IPA untuk membuka Badge Modul & memajangnya di Papan Peringkat!'
                  : 'Selesaikan minimal 1 sesi di setiap mata pelajaran untuk membuka Badge Mapel & memajangnya di Papan Peringkat!'}
              </p>
            </div>
          </div>
        </div>

        <div
          className={`grid gap-2.5 ${
            isSmp
              ? 'grid-cols-2 sm:grid-cols-4'
              : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7'
          }`}
        >
          {gradeSubjects.map((subj) => {
            const earned = completedSubjects.has(subj.id);
            const bestScore = bestScoreBySubject.get(subj.id);

            return (
              <button
                key={subj.id}
                type="button"
                onClick={() => onStartSubject(subj.id)}
                className={`rounded-2xl border p-3 text-left transition flex flex-col justify-between gap-2 ${
                  earned
                    ? `${subj.accentBorderClass} ${subj.softBgClass} hover:brightness-95`
                    : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-xl text-xs font-mono font-bold ${
                      earned ? `${subj.accentBgClass} text-white` : 'bg-slate-200 text-slate-500'
                    }`}
                  >
                    {earned ? <CheckCircle2 className="h-4 w-4" /> : <Lock className="h-3.5 w-3.5" />}
                  </span>
                  {earned && bestScore !== undefined && (
                    <span className="font-mono text-[11px] font-bold tabular-nums text-emerald-700">
                      {bestScore}
                    </span>
                  )}
                </div>
                <div>
                  <div
                    className={`font-display text-xs font-bold leading-tight line-clamp-2 ${
                      earned ? 'text-slate-900' : 'text-slate-500'
                    }`}
                  >
                    {subj.shortTitle}
                  </div>
                  <div className="mt-0.5 text-[10px] font-semibold text-slate-500">
                    {earned ? 'Badge Terbuka ✓' : 'Belum Selesai'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== KALENDER AKTIVITAS HARIAN (CHECK-MARK HABIT) ==================== */}
      <ActivityCalendar results={studentResults} studentName={student.name} />

      {/* ==================== SEMUA PEROLEHAN & KOLEKSI KAMU ==================== */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-amber-600 shrink-0" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
                Semua Perolehan &amp; Koleksi {student.name}
              </h2>
              <p className="text-xs text-slate-600">
                Rekap lengkap badge {isSmp ? 'modul' : 'mapel'}, lencana level, kostum &amp; item toko, serta medali prestasi yang berhasil diraih.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono font-bold tabular-nums">
            <span className="rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-sky-800">
              {completedGradeSubjects.length}/{gradeSubjects.length} {isSmp ? 'Modul' : 'Mapel'}
            </span>
            <span className="rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-indigo-800">
              {levelInfo.unlockedLevelBadges.length}/{LEVEL_TIERS.length} Level
            </span>
            <span className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-amber-800">
              {student.unlockedItems.length} Item Toko
            </span>
            <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-emerald-800">
              {earnedMedals.length}/{allBadges.length} Prestasi
            </span>
          </div>
        </div>

        {/* 1. Badge Mapel / Modul Terbuka */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
            <BookCheck className="h-3.5 w-3.5 text-sky-600" />
            <span>
              {isSmp
                ? `Badge Modul Terbuka (${completedGradeSubjects.length}/${gradeSubjects.length})`
                : `Badge Mapel Terbuka (${completedGradeSubjects.length}/${gradeSubjects.length})`}
            </span>
          </div>
          {completedGradeSubjects.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs text-slate-500">
              Belum ada badge terbuka. Selesaikan kuis pertama untuk membuka badge!
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {completedGradeSubjects.map((subId) => {
                const subj = getSubjectById(subId);
                const best = bestScoreBySubject.get(subId);
                if (!subj) return null;
                return (
                  <span
                    key={subId}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold ${subj.accentBorderClass} ${subj.softBgClass} text-slate-900`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                    <span>{subj.shortTitle}</span>
                    {best !== undefined && (
                      <span className="font-mono text-[11px] font-extrabold text-emerald-700">
                        · {best}
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        {/* 2. Lencana Level Terbuka */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            <span>
              Lencana Level Terbuka ({levelInfo.unlockedLevelBadges.length}/{LEVEL_TIERS.length})
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {levelInfo.unlockedLevelBadges.map((tier) => (
              <span
                key={tier.level}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold ${tier.borderClass} ${tier.bgClass} ${tier.textClass}`}
              >
                <LevelTierBadgeIcon tier={tier.badgeTier} className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Lv.{tier.level} · {tier.badgeName}
                </span>
              </span>
            ))}
          </div>
        </div>

        {/* 3. Item Toko & Kostum Avatar yang Dimiliki */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
              <ShoppingBag className="h-3.5 w-3.5 text-amber-600" />
              <span>Item Toko &amp; Kostum Avatar Dimiliki ({student.unlockedItems.length})</span>
            </div>
            <button
              type="button"
              onClick={() => onOpenShop('hat_glasses')}
              className="text-xs font-bold text-amber-700 hover:underline whitespace-nowrap"
            >
              + Buka Toko Koin
            </button>
          </div>
          {student.unlockedItems.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs text-slate-500">
              Belum ada item toko yang dibuka. Kumpulkan koin dari kuis untuk membeli topi, baju, pet 3D, atau joget viral!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
              {student.unlockedItems.map((itemId) => {
                const shopItem = getShopItemById(itemId);
                const rarity = shopItem ? getItemRarity(shopItem) : 'common';
                const rMeta = RARITY_META[rarity];
                return (
                  <div
                    key={itemId}
                    className={`min-w-0 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${rMeta.borderAccent} bg-slate-50/60`}
                  >
                    <div className="min-w-0">
                      <div className="font-display text-xs font-bold text-slate-900 truncate">
                        {shopItem?.name || itemId}
                      </div>
                      <div className="text-[10px] font-semibold text-slate-500 truncate">
                        {shopItem?.themeTag || (shopItem?.slot === 'frame' ? 'Bingkai Profil' : 'Item Avatar 3D')}
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${rMeta.badgeClass}`}>
                      {rMeta.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 4. Medali & Stiker Prestasi Diraih */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
              <Medal className="h-3.5 w-3.5 text-emerald-600" />
              <span>Medali &amp; Stiker Prestasi Diraih ({earnedMedals.length}/{allBadges.length})</span>
            </div>
          </div>

          {earnedMedals.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-xs sm:text-sm text-slate-600">
              Belum ada medali yang diraih {student.name}. Selesaikan Pos pertama untuk membuka stiker{' '}
              <strong className="text-slate-900">Langkah Pertama</strong> &amp; <strong className="text-slate-900">Tunas Penjelajah</strong>!
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {earnedMedals.map((badge) => (
                <div
                  key={badge.id}
                  className="min-w-0 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                    <Award className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-display text-xs sm:text-sm font-bold text-slate-900 truncate">
                        {badge.title}
                      </span>
                      <span className="text-[10px] font-bold uppercase text-emerald-700 shrink-0">
                        {badge.kind === 'medal' ? 'Medali' : 'Stiker'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 truncate">{badge.criteria}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
