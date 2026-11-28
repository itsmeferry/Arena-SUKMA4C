import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookCheck,
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Gem,
  Gift,
  Image as ImageIcon,
  Lock,
  Medal,
  Music,
  Palette,
  PawPrint,
  Play,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Trophy,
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
import { SUBJECTS, getSubjectById } from '../data/subjects';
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
  getLevelInfo,
  type LevelBadgeTier,
} from '../utils/leveling';
import { sfx } from '../utils/sound';
import { ActivityCalendar } from './ActivityCalendar';
import type { ShopModalTab } from './CoinShopModal';
import { FrameMiniEmblem } from './KakKikoAvatar';
import { RobloxAvatar3D } from './RobloxAvatar3D';
import { SukmaLogoBadge } from './SukmaLogoBadge';

interface StudentPersonalProfileProps {
  student: StudentProfile;
  studentResults: QuizResultRecord[];
  completedSubjects: Set<SubjectId>;
  parentConfig: ParentConfig;
  nextReadySubject: SubjectConfig;
  displayCoins?: number;
  coinGainDelta?: number | null;
  currentRankEntry?: LeaderboardEntry | null;
  onShareRank?: (entry: LeaderboardEntry) => void;
  onEquipEmote?: (emote: AvatarEmote) => void;
  onStartSubject: (id: SubjectId) => void;
  onOpenShop: (tab?: ShopModalTab) => void;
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
  studentResults,
  completedSubjects,
  parentConfig,
  nextReadySubject,
  displayCoins,
  coinGainDelta,
  currentRankEntry,
  onShareRank,
  onEquipEmote,
  onStartSubject,
  onOpenShop,
}: StudentPersonalProfileProps) {
  const avatar3d = resolveStudentAvatar3d(student);
  const [emote, setEmote] = useState<AvatarEmote>(
    (avatar3d.equippedEmote as AvatarEmote) || 'idle',
  );
  const shownCoins = displayCoins ?? student.coins;

  useEffect(() => {
    setEmote((avatar3d.equippedEmote as AvatarEmote) || 'idle');
  }, [student.id, avatar3d.equippedEmote]);

  const activeFrame = FRAME_STYLES[student.equippedFrame] || FRAME_STYLES.frame_default;
  const isDarkFrame = isDarkThemedFrame(student.equippedFrame);
  const activeBgTheme =
    BACKGROUND_THEMES[avatar3d.background || 'bg_sky_arena'] || BACKGROUND_THEMES.bg_sky_arena;
  const activePetMeta = avatar3d.pet && avatar3d.pet !== 'pet_none' ? PET_META[avatar3d.pet] : undefined;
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

  const allBadges = evaluateAchievements(studentResults, parentConfig.targetScore, student);
  const earnedMedals = allBadges.filter((b) => b.earned);

  const fairSummary = useMemo(
    () => computeFairSubjectXpSummary(studentResults),
    [studentResults],
  );
  const fairTotalXp =
    studentResults.length > 0 ? fairSummary.totalFairXp : Math.max(0, student.totalXp || 0);
  const levelInfo = useMemo(() => getLevelInfo(fairTotalXp), [fairTotalXp]);

  const bestScoreBySubject = useMemo(() => {
    const map = new Map<SubjectId, number>();
    for (const r of studentResults) {
      if (r.subjectId === 'event-minggu') continue;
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
      className={`rounded-3xl border p-5 sm:p-8 transition space-y-6 ${activeFrame.borderClass} ${activeFrame.bgClass}`}
    >
      {/* Top Hero: Interactive Idle 3D Roblox Avatar + Overhead Rank Badge + Flat Android 17 Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-5">
          <RobloxAvatar3D
            config={avatar3d}
            frame={student.equippedFrame}
            emote={emote}
            onEmoteChange={handleSelectEmote}
            unlockedEmotes={unlockedEmotes}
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
                    <span>{activePetMeta.name}</span>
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
              {hasSukmaEmblem && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2 py-0.5 text-[11px] font-extrabold text-slate-900 shadow-xs"
                    title="Atribut Resmi SUKMA Malang"
                  >
                    <SukmaLogoBadge size={18} showText={false} />
                    <span>SUKMA Official</span>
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

            <h1
              className={`font-display text-3xl sm:text-4xl font-bold truncate ${
                isDarkFrame ? 'text-white' : 'text-slate-900'
              }`}
            >
              Halo, {student.name}!
            </h1>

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
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div
              className={`relative rounded-2xl border p-3.5 transition ${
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
              <div className="text-[11px] font-semibold text-slate-500">Koin Saat Ini</div>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-2xl font-bold tabular-nums text-amber-700">
                <Coins
                  className={`h-5 w-5 text-amber-500 shrink-0 ${
                    coinGainDelta ? 'animate-bounce' : ''
                  }`}
                />
                <span>{shownCoins}</span>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <div className="flex items-center justify-between gap-1 text-[11px] font-semibold text-slate-500">
                <span>XP Adil (1x/Mapel)</span>
                <span className="inline-flex items-center gap-1 font-mono font-extrabold text-sky-700">
                  <span>Lv.{levelInfo.level}</span>
                  {currentRankEntry && (
                    <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-900">
                      #{currentRankEntry.rank}
                    </span>
                  )}
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-2xl font-bold tabular-nums text-sky-700">
                <Sparkles className="h-5 w-5 text-sky-500 shrink-0" />
                <span>{fairTotalXp.toLocaleString('id-ID')}</span>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-semibold text-slate-500">Badge Mapel</div>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-2xl font-bold tabular-nums text-emerald-700">
                <BookCheck className="h-5 w-5 text-emerald-500 shrink-0" />
                <span>
                  {completedSubjects.size}/{SUBJECTS.length}
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-semibold text-slate-500">Medali Diraih</div>
              <div className="mt-1 flex items-center gap-1.5 font-mono text-2xl font-bold tabular-nums text-slate-900">
                <Award className="h-5 w-5 text-amber-600 shrink-0" />
                <span>
                  {earnedMedals.length}/{allBadges.length}
                </span>
              </div>
            </div>
          </div>

          {/* Android 17 Flat Tonal Action Buttons */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onStartSubject(nextReadySubject.id)}
                className={`min-h-[46px] rounded-2xl ${nextReadySubject.accentBgClass} px-5 py-2.5 font-display text-sm font-bold text-white hover:brightness-105 transition inline-flex items-center gap-2 whitespace-nowrap`}
              >
                <Play className="h-4 w-4 fill-white" />
                <span>Mainkan {nextReadySubject.shortTitle}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  onOpenShop('hat_glasses');
                }}
                className="min-h-[46px] rounded-2xl bg-amber-500 px-4 py-2.5 font-display text-sm font-bold text-white hover:bg-amber-600 transition inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Palette className="h-4 w-4" />
                <span>Desain Avatar &amp; Toko ({student.coins})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  onOpenShop('pet');
                }}
                className="min-h-[46px] rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 font-display text-sm font-bold text-emerald-800 hover:bg-emerald-100 transition inline-flex items-center gap-2 whitespace-nowrap"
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
                className="min-h-[46px] rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 font-display text-sm font-bold text-rose-800 hover:bg-rose-100 transition inline-flex items-center gap-2 whitespace-nowrap"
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
                className="min-h-[46px] rounded-2xl border border-slate-200 bg-white px-4 py-2.5 font-display text-sm font-bold text-slate-800 hover:bg-slate-50 transition inline-flex items-center gap-2 whitespace-nowrap"
              >
                <ImageIcon className="h-4 w-4 text-sky-600" />
                <span>Latar Belakang</span>
              </button>

              {currentRankEntry && onShareRank && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.playTap();
                    onShareRank(currentRankEntry);
                  }}
                  className="min-h-[46px] rounded-2xl bg-rose-600 px-4 py-2.5 font-display text-sm font-bold text-white hover:bg-rose-500 transition inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <Gift className="h-4 w-4 shrink-0" />
                  <span>Kado Share Peringkat (#{currentRankEntry.rank})</span>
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
                Profil terkunci aman di perangkat ini. Hanya Orang Tua yang dapat mengubah username atau mengganti akun.
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ==================== LEVEL PETUALANG & LENCANA XP ADIL (15 LEVEL) ==================== */}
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
                XP dihitung <strong>adil 1x per mapel</strong> agar peringkat kompetitif ·{' '}
                <strong className="font-mono text-slate-800">
                  {fairSummary.completedXpSubjects.length}/{SUBJECTS.length}
                </strong>{' '}
                mapel sudah tuntas XP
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
                <span className="text-rose-600"> (Maksimal!)</span>
              )}
            </div>
            <div className="text-[11px] font-semibold text-slate-500">
              {levelInfo.nextLevel
                ? `Kurang ${levelInfo.xpRemainingToNext.toLocaleString('id-ID')} XP menuju Lv.${levelInfo.nextLevel.level}`
                : 'Semua level ASAS Kelas 4 sudah ditaklukkan!'}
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
              <span className="font-display text-xs font-bold text-rose-800">
                Semua Lencana Level Terbuka!
              </span>
            </div>
          )}
        </div>

        {/* 15 Level Badge Ladder with Badge Icons */}
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-15 gap-1.5 pt-1">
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

      {/* ==================== KOLEKSI BADGE MAPEL (14 MATA PELAJARAN) ==================== */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookCheck className="h-5 w-5 text-sky-600 shrink-0" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
                Koleksi Badge Mapel ({completedSubjects.size}/{SUBJECTS.length} Mapel Tuntas)
              </h2>
              <p className="text-xs text-slate-600">
                Selesaikan minimal 1 sesi di setiap mata pelajaran untuk membuka Badge Mapel & memajangnya di Papan Peringkat!
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {SUBJECTS.map((subj) => {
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
                Rekap lengkap badge mapel, lencana level, kostum &amp; item toko, serta medali prestasi yang berhasil diraih.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono font-bold tabular-nums">
            <span className="rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-sky-800">
              {completedSubjects.size}/{SUBJECTS.length} Mapel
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

        {/* 1. Badge Mapel Terbuka */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
            <BookCheck className="h-3.5 w-3.5 text-sky-600" />
            <span>Badge Mapel Terbuka ({completedSubjects.size}/{SUBJECTS.length})</span>
          </div>
          {completedSubjects.size === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs text-slate-500">
              Belum ada badge mapel terbuka. Selesaikan kuis pertama untuk membuka badge!
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {Array.from(completedSubjects).map((subId) => {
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {student.unlockedItems.map((itemId) => {
                const shopItem = getShopItemById(itemId);
                const rarity = shopItem ? getItemRarity(shopItem) : 'common';
                const rMeta = RARITY_META[rarity];
                return (
                  <div
                    key={itemId}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${rMeta.borderAccent} bg-slate-50/60`}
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {earnedMedals.map((badge) => (
                <div
                  key={badge.id}
                  className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2"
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
