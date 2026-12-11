import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Coins,
  Compass,
  Gift,
  Sparkles,
  Star,
  Target,
  User,
  Zap,
} from 'lucide-react';
import { getFridayDropStatus } from '../data/fridayDrop';
import { resolveStudentAvatar3d } from '../data/shopCatalog';
import { isSmpGrade } from '../data/subjects';
import { formatCountdownWib, getSundayEventStatus } from '../data/sundayEvent';
import { getSubjectScheduleStatus } from '../data/examSchedule';
import type { AcademicGrade, QuestItem } from '../types/platform';
import type {
  AvatarEmote,
  LeaderboardEntry,
  StudentProfile,
  SubjectConfig,
  SubjectId,
} from '../types/quiz';
import { sfx } from '../utils/sound';
import { RobloxAvatar3D, RobloxAvatarSnapshot } from './RobloxAvatar3D';

import islandStageImg from '../assets/images/arena_sukma_island_stage_1795959720394.jpg';
import worldPreviewImg from '../assets/images/arena_sukma_world_preview_1795959720648.jpg';

export const ISLAND_STAGE_IMAGE = islandStageImg;
export const WORLD_PREVIEW_IMAGE = worldPreviewImg;

function formatShortQuestTitle(q: QuestItem): string {
  switch (q.id) {
    case 'daily_1_quiz':
      return 'Selesaikan 1 Kuis';
    case 'daily_score_80':
      return 'Nilai Fokus ≥ 80';
    case 'daily_combo_5':
      return '5 Benar Beruntun';
    case 'daily_academy_lesson':
      return 'Baca 1 Materi';
    case 'weekly_3_subjects':
      return 'Latih 3 Mapel';
    case 'weekly_sunday_event':
      return 'Pos Minggu Berkah';
    default:
      return q.title.replace(/^Misi (Harian|Mingguan):\s*/i, '');
  }
}

interface GameLobbyStageProps {
  student: StudentProfile;
  activeGrade: AcademicGrade;
  gameLevel: number;
  xpInLevelText: string;
  xpProgressPct: number;
  displayCoins: number;
  fairTotalXp: number;
  emote: AvatarEmote;
  unlockedEmotes: AvatarEmote[];
  currentRankEntry: LeaderboardEntry | null;
  nextReadySubject: SubjectConfig;
  nextReadyStatus?: ReturnType<typeof getSubjectScheduleStatus>;
  quests: QuestItem[];
  claimingQuestId: string | null;
  completedSubjectCount: number;
  totalSubjectCount: number;
  earnedMedalCount: number;
  totalMedalCount: number;
  showSingleWebGL: boolean;
  petLevel?: 1 | 2 | 3 | 4 | 5;
  onEmoteChange: (next: AvatarEmote) => void;
  onOpenWorld3D: () => void;
  onStartSubject: (id: SubjectId) => void;
  onClaimQuest: (questId: string) => Promise<void>;
  onViewAllQuests: () => void;
  onViewProgressDetail: () => void;
  onViewExamSchedule: () => void;
  onOpenSundayEvent: () => void;
  onOpenFridayMission?: () => void;
  onViewAchievements: () => void;
  onOpenShop: () => void;
  onOpenStudio?: () => void;
  onOpenRewardCenter?: () => void;
  onViewLeaderboard?: () => void;
}

export function GameLobbyStage({
  student,
  activeGrade,
  gameLevel,
  xpInLevelText,
  xpProgressPct,
  displayCoins,
  fairTotalXp,
  emote,
  unlockedEmotes,
  currentRankEntry,
  nextReadySubject,
  nextReadyStatus,
  quests,
  claimingQuestId,
  completedSubjectCount,
  totalSubjectCount,
  earnedMedalCount,
  totalMedalCount,
  showSingleWebGL,
  petLevel = 1,
  onEmoteChange,
  onOpenWorld3D,
  onStartSubject,
  onClaimQuest,
  onViewAllQuests,
  onViewProgressDetail,
  onViewExamSchedule,
  onOpenSundayEvent,
  onOpenFridayMission,
  onViewAchievements,
  onOpenShop,
  onOpenStudio,
  onOpenRewardCenter,
  onViewLeaderboard,
}: GameLobbyStageProps) {
  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 768px)');
    const sync = () => setIsDesktopViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const [clockTick, setClockTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setClockTick((v) => v + 1), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const isSmp = isSmpGrade(activeGrade.id);
  const avatar3d = useMemo(() => resolveStudentAvatar3d(student), [student]);
  const sundayStatus = useMemo(() => getSundayEventStatus(), [clockTick]);
  const fridayStatus = useMemo(() => getFridayDropStatus(), [clockTick]);
  const masteryPct = Math.round(
    (completedSubjectCount / Math.max(1, totalSubjectCount)) * 100,
  );
  const topThreeQuests = quests.slice(0, 3);

  // Donut SVG math
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (masteryPct / 100) * circumference;

  return (
    <div id="home-hero-stage" className="space-y-4 scroll-mt-20">
      {/* ==================== MOBILE COMPACT HERO (<= 767px) ==================== */}
      {!isDesktopViewport && (
      <div className="md:hidden space-y-3">
        {/* Player Card */}
        <div className="rounded-3xl border-2 border-sky-200 bg-gradient-to-br from-[#F4F8FF] to-white p-3.5 shadow-sm space-y-3">
          <div className="flex items-center gap-3">
            <RobloxAvatarSnapshot
              config={avatar3d}
              frame={student.equippedFrame}
              size="md"
              level={gameLevel}
              rank={currentRankEntry?.rank}
              hideSukmaBranding={isSmp}
              alt={student.name}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <div className="font-display text-lg font-bold text-[#263858] truncate">
                  {student.name}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sfx.playTap();
                    onViewProgressDetail();
                  }}
                  className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#1554B8] hover:bg-sky-50"
                >
                  <User className="h-3 w-3" />
                  <span>Profil</span>
                </button>
              </div>
              <div className="text-xs font-bold text-slate-600">
                {activeGrade.label} · <span className="font-mono text-[#1554B8]">Lv. {gameLevel}</span>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#2787F5] to-[#39C77A]"
                    style={{ width: `${Math.max(8, xpProgressPct)}%` }}
                  />
                </div>
                <span className="font-mono text-[10px] font-bold text-slate-600 tabular-nums">
                  {xpInLevelText}
                </span>
              </div>
            </div>
          </div>

          {/* Dual Currency Tiles */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                onOpenShop();
              }}
              className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white px-3 py-2.5 flex items-center gap-2 text-left shadow-xs min-w-0"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400 text-amber-950">
                <Coins className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <div className="font-mono text-sm sm:text-base font-extrabold text-[#263858] tabular-nums truncate">
                  {displayCoins.toLocaleString('id-ID')}
                </div>
                <div className="text-[11px] font-bold text-amber-800">Koin</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                onViewProgressDetail();
              }}
              className="rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 to-white px-3 py-2.5 flex items-center gap-2 text-left shadow-xs min-w-0"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500 text-white">
                <Star className="h-5 w-5 fill-amber-200 text-amber-200" />
              </span>
              <div className="min-w-0">
                <div className="font-mono text-sm sm:text-base font-extrabold text-[#263858] tabular-nums truncate">
                  {fairTotalXp.toLocaleString('id-ID')}
                </div>
                <div className="text-[11px] font-bold text-violet-800">XP Adil</div>
              </div>
            </button>
          </div>
        </div>

        {/* Mobile Floating Island Hero Stage (Grounded Character on Courtyard + Jelajahi Sekarang) */}
        <div
          className="relative overflow-hidden rounded-3xl border-2 border-sky-300 min-h-[340px] sm:min-h-[360px] flex flex-col justify-between p-3 pb-2.5 shadow-md"
          style={{
            background: 'linear-gradient(180deg, #4FB6FF 0%, #86D4FF 55%, #65C878 100%)',
          }}
        >
          <img
            src={ISLAND_STAGE_IMAGE}
            alt={isSmp ? 'Pulau Petualangan Sains 3D' : 'Pulau Petualangan PintarVerse'}
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover object-bottom"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/35 via-transparent to-sky-950/10" />

          <div className="relative z-10 flex justify-start">
            <div className="max-w-[225px] rounded-2xl border border-white/85 bg-white/95 px-3 py-1.5 text-xs font-bold text-[#263858] shadow-md">
              Halo, {student.name}! Siap taklukkan {nextReadySubject.shortTitle}?
            </div>
          </div>

          <div className="relative z-10 mt-auto flex flex-col items-center w-full">
            {showSingleWebGL ? (
              <div className="relative w-full max-w-[300px] mx-auto -mb-2.5">
                <RobloxAvatar3D
                  config={avatar3d}
                  frame={student.equippedFrame}
                  emote={emote}
                  onEmoteChange={onEmoteChange}
                  unlockedEmotes={unlockedEmotes}
                  rankBadge={currentRankEntry?.rank ?? null}
                  hideSukmaBranding={isSmp}
                  petLevel={petLevel}
                  transparentStage
                  showEmoteControls={false}
                  heightClass="h-52 sm:h-56"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none mx-auto -mt-3 h-3.5 w-32 rounded-full bg-slate-950/35 blur-[5px]"
                />
              </div>
            ) : (
              <div className="py-2">
                <RobloxAvatarSnapshot
                  config={avatar3d}
                  frame={student.equippedFrame}
                  size="lg"
                  level={gameLevel}
                  rank={currentRankEntry?.rank}
                  hideSukmaBranding={isSmp}
                />
              </div>
            )}

            <div className="relative z-20 flex flex-col items-center gap-1.5 w-full">
              <div className="rounded-lg border border-amber-200/90 arena-wood-ribbon px-3 py-0.5 font-display text-[10px] font-extrabold tracking-wider text-[#FFF7E6] uppercase shadow-sm">
                {isSmp ? 'SCIENCE WORLD 3D' : 'PINTARVERSE 3D'}
              </div>
              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  onOpenWorld3D();
                }}
                className="w-full max-w-[250px] min-h-[44px] rounded-2xl arena-gold-cta px-4 py-2 font-display text-sm sm:text-base font-extrabold inline-flex items-center justify-center gap-2"
              >
                <Compass className="h-4 w-4 shrink-0" />
                <span>Jelajahi Sekarang</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Compact Misi Harian 3-Column Strip */}
        <div className="rounded-3xl border-2 border-amber-200 bg-white p-3.5 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-display text-sm font-bold text-[#263858]">
              <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
              <span>Misi Harian</span>
            </div>
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                onViewAllQuests();
              }}
              className="text-xs font-bold text-[#2787F5] hover:underline"
            >
              Lihat Semua &gt;
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {topThreeQuests.map((q) => {
              const readyClaim = q.completed && !q.claimed;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    if (readyClaim) {
                      sfx.playVictory();
                      void onClaimQuest(q.id);
                    } else {
                      sfx.playTap();
                      onViewAllQuests();
                    }
                  }}
                  className={`rounded-2xl border p-2 flex flex-col items-center justify-between gap-1 text-center transition min-w-0 ${
                    q.claimed
                      ? 'border-emerald-300 bg-emerald-50'
                      : readyClaim
                        ? 'border-amber-400 bg-amber-50 ring-2 ring-amber-300/60'
                        : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-xl shrink-0 ${
                      q.claimed
                        ? 'bg-emerald-500 text-white'
                        : readyClaim
                          ? 'bg-amber-500 text-white'
                          : 'bg-sky-100 text-sky-700'
                    }`}
                  >
                    {q.claimed ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : readyClaim ? (
                      <Zap className="h-4 w-4" />
                    ) : (
                      <Target className="h-4 w-4" />
                    )}
                  </span>
                  <span className="font-display text-[10px] font-bold text-[#263858] leading-tight line-clamp-2">
                    {formatShortQuestTitle(q)}
                  </span>
                  <span className="font-mono text-[10px] font-extrabold text-amber-700 tabular-nums">
                    {readyClaim ? 'Klaim!' : `${q.progress}/${q.target}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile Dunia Pembelajaran Banner */}
        <div className="rounded-3xl border-2 border-sky-200 bg-white p-3.5 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="font-display text-sm font-bold text-[#263858]">
              Dunia Pembelajaran
            </div>
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                onOpenWorld3D();
              }}
              className="text-xs font-bold text-[#2787F5] hover:underline"
            >
              Lihat Peta &gt;
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              sfx.playTap();
              onOpenWorld3D();
            }}
            className="relative w-full h-28 overflow-hidden rounded-2xl border border-sky-200 text-left group"
            style={{
              background: 'linear-gradient(135deg, #2787F5 0%, #39C77A 100%)',
            }}
          >
            <img
              src={WORLD_PREVIEW_IMAGE}
              alt={isSmp ? 'Peta Dunia Sains 3D' : 'Peta Dunia 3D PintarVerse'}
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#1554B8]/80 via-[#1554B8]/35 to-transparent" />
            <div className="relative z-10 flex h-full flex-col justify-center px-4 text-white">
              <span className="font-display text-base font-extrabold arena-text-stroke">
                {isSmp ? 'PETA SAINS 3D' : 'DUNIA 3D PINTARVERSE'}
              </span>
              <span className="text-xs font-bold text-sky-100">
                {isSmp ? `5 Pulau Sains · ${activeGrade.label}` : `6 Pulau Petualangan · ${activeGrade.label}`}
              </span>
            </div>
          </button>
        </div>
      </div>
      )}

      {/* ==================== DESKTOP / TABLET HERO STAGE + MISI HARIAN + 4 CARDS ==================== */}
      {isDesktopViewport && (
      <div className="hidden md:block space-y-4">
        {/* Main 3D Fantasy Courtyard: Centered Grounded Avatar + Jelajahi Sekarang + Compact Right Misi Harian */}
        <div
          className="relative overflow-hidden rounded-3xl border-2 border-sky-300/80 shadow-lg min-h-[375px] lg:min-h-[410px]"
          style={{
            background: 'linear-gradient(180deg, #42B0FF 0%, #92DEFF 52%, #63C776 100%)',
          }}
        >
          <img
            src={ISLAND_STAGE_IMAGE}
            alt={isSmp ? 'Panggung Pulau Sains 3D' : 'Panggung Pulau Utama PintarVerse'}
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover object-bottom"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0D3078]/30 via-transparent to-sky-950/10" />

          <div className="relative z-10 flex flex-col justify-between p-4 lg:p-5 pb-3.5 lg:pb-4 min-h-[385px] lg:min-h-[420px]">
            {/* Top-Left: Greeting Bubble */}
            <div className="md:absolute md:top-4 md:left-4 lg:top-5 lg:left-5 z-20 max-w-[235px] lg:max-w-[270px] rounded-2xl border-2 border-sky-200/95 bg-white/95 px-3.5 py-2 shadow-md text-[#263858]">
              <div className="font-display text-sm font-bold leading-snug">
                Halo, {student.name}! Siap berpetualang hari ini?
              </div>
              <div className="mt-0.5 text-[11px] font-semibold text-sky-700">
                Misi siap: {nextReadySubject.shortTitle}
              </div>
            </div>

            {/* Dead-Center Focus: Grounded 3D Character on Courtyard + Jelajahi Sekarang */}
            <div className="relative z-10 w-full flex-1 flex flex-col items-center justify-end mt-auto pt-12 md:pt-8">
              {showSingleWebGL ? (
                <div className="relative w-full max-w-[265px] lg:max-w-[330px] mx-auto -mb-2.5">
                  <RobloxAvatar3D
                    config={avatar3d}
                    frame={student.equippedFrame}
                    emote={emote}
                    onEmoteChange={onEmoteChange}
                    unlockedEmotes={unlockedEmotes}
                    rankBadge={currentRankEntry?.rank ?? null}
                    hideSukmaBranding={isSmp}
                    petLevel={petLevel}
                    transparentStage
                    showEmoteControls={false}
                    heightClass="h-56 lg:h-64"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none mx-auto -mt-3 h-3.5 w-36 rounded-full bg-slate-950/35 blur-[5px]"
                  />
                </div>
              ) : (
                <div className="py-4">
                  <RobloxAvatarSnapshot
                    config={avatar3d}
                    frame={student.equippedFrame}
                    size="lg"
                    level={gameLevel}
                    rank={currentRankEntry?.rank}
                    hideSukmaBranding={isSmp}
                  />
                </div>
              )}

              <div className="relative z-20 flex flex-col items-center gap-1.5">
                <div className="rounded-lg border border-amber-200/90 arena-wood-ribbon px-3 py-0.5 font-display text-[11px] font-extrabold tracking-wider text-[#FFF7E6] uppercase shadow-sm">
                  {isSmp ? 'SCIENCE WORLD 3D' : 'PINTARVERSE 3D'}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sfx.playTap();
                    onOpenWorld3D();
                  }}
                  className="min-h-[44px] rounded-2xl arena-gold-cta px-5 py-2 font-display text-sm lg:text-base font-extrabold inline-flex items-center gap-2 transition-transform hover:scale-[1.03]"
                >
                  <Compass className="h-4.5 w-4.5 shrink-0" />
                  <span>Jelajahi Sekarang</span>
                  <ArrowRight className="h-4.5 w-4.5 shrink-0" />
                </button>
              </div>
            </div>

            {/* Right Frame: Compact, Relatable Misi Harian */}
            <div className="md:absolute md:right-3.5 lg:right-5 md:top-1/2 md:-translate-y-1/2 z-20 w-full md:w-[198px] lg:w-[232px] xl:w-[248px] shrink-0">
              <div className="rounded-2xl border-2 border-amber-200/95 bg-[#FFFDF7]/95 shadow-xl overflow-hidden flex flex-col">
                <div className="bg-gradient-to-r from-[#FFC247] to-[#FF9F2E] px-3 py-1.5 flex items-center justify-center gap-1.5 border-b border-amber-300">
                  <Star className="h-3.5 w-3.5 fill-white text-amber-800 shrink-0" />
                  <span className="font-display text-xs lg:text-sm font-extrabold text-[#3E1F00]">
                    Misi Harian
                  </span>
                </div>

                <div className="p-2.5 space-y-1.5">
                  {topThreeQuests.map((q) => {
                    const readyClaim = q.completed && !q.claimed;
                    const busy = claimingQuestId === q.id;
                    return (
                      <div
                        key={q.id}
                        className={`rounded-xl border px-2.5 py-1.5 flex items-center justify-between gap-2 ${
                          q.claimed
                            ? 'border-emerald-200 bg-emerald-50/75'
                            : readyClaim
                              ? 'border-amber-300 bg-amber-50'
                              : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                              q.claimed
                                ? 'bg-emerald-500 text-white'
                                : readyClaim
                                  ? 'bg-amber-500 text-white'
                                  : 'bg-sky-100 text-[#1554B8]'
                            }`}
                          >
                            {q.claimed ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              <BookOpen className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <div className="font-display text-[11px] font-bold text-[#263858] leading-tight">
                              {formatShortQuestTitle(q)}
                            </div>
                            <div className="text-[10px] font-bold text-amber-700 leading-tight mt-0.5">
                              +{q.rewardCoins} Koin
                            </div>
                          </div>
                        </div>

                        {readyClaim ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              sfx.playVictory();
                              await onClaimQuest(q.id);
                            }}
                            className="shrink-0 rounded-lg bg-amber-500 hover:bg-amber-400 px-2 py-1 text-[10px] font-extrabold text-white"
                          >
                            {busy ? '...' : 'Klaim'}
                          </button>
                        ) : (
                          <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-slate-600 tabular-nums">
                            {q.progress}/{q.target}
                          </span>
                        )}
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      sfx.playTap();
                      onViewAllQuests();
                    }}
                    className="w-full min-h-[34px] rounded-xl bg-gradient-to-b from-[#3B9BFF] to-[#1554B8] px-3 py-1.5 font-display text-[11px] font-bold text-white hover:brightness-105 transition shadow-xs"
                  >
                    Lihat Semua Misi
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom 4 Summary Cards Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 lg:gap-3.5">
          {/* Card 1: Progress Belajar */}
          <div className="min-w-0 rounded-3xl border-2 border-sky-200 bg-gradient-to-b from-[#F0F7FF] to-white p-3.5 lg:p-4 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-center gap-2 font-display text-sm font-bold text-[#263858]">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-white">
                <Star className="h-3.5 w-3.5 fill-white" />
              </span>
              <span>Progress Belajar</span>
            </div>

            <div className="flex items-center gap-3">
              <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
                <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
                  <circle
                    cx="32"
                    cy="32"
                    r={radius}
                    fill="none"
                    stroke="#E2E8F0"
                    strokeWidth="7"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r={radius}
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
                <span className="absolute font-mono text-sm font-extrabold text-[#263858] tabular-nums">
                  {masteryPct}%
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-600 leading-snug">
                Kamu sudah menguasai{' '}
                <strong className="text-[#1554B8] tabular-nums">
                  {completedSubjectCount}/{totalSubjectCount}
                </strong>{' '}
                {isSmp ? 'modul OSN!' : 'mapel!'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                onViewProgressDetail();
              }}
              className="w-full min-h-[38px] rounded-xl bg-gradient-to-b from-[#3B9BFF] to-[#1554B8] px-3 py-1.5 font-display text-xs font-bold text-white hover:brightness-105 transition"
            >
              Lihat Detail
            </button>
          </div>

          {/* Card 2: Ujian / Modul Berikutnya */}
          <div className="min-w-0 rounded-3xl border-2 border-indigo-200 bg-gradient-to-b from-[#EEF2FF] to-white p-3.5 lg:p-4 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-center gap-2 font-display text-sm font-bold text-[#263858]">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-500 text-white">
                <CalendarDays className="h-3.5 w-3.5" />
              </span>
              <span>{isSmp ? 'Modul Berikutnya' : 'Ujian Mendatang'}</span>
            </div>

            <div className="space-y-0.5">
              <div className="font-display text-base font-extrabold text-[#1554B8] truncate">
                {nextReadySubject.shortTitle}
              </div>
              <div className="text-xs font-semibold text-slate-600">
                {isSmp ? 'Video Pembahasan 3D Aktif' : nextReadyStatus?.scheduleDay.dayLabel || 'Jadwal Aktif'}
              </div>
              <div className="text-[11px] font-mono font-bold text-emerald-700">
                {isSmp
                  ? `${nextReadySubject.questions.length} Soal · Bebas Jadwal`
                  : nextReadyStatus?.isCompleted
                    ? 'Sudah Selesai · Siap Ulangi'
                    : nextReadyStatus?.isUnlocked
                      ? `${nextReadySubject.questions.length} Soal · Terbuka`
                      : 'Menunggu Jadwal'}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                onViewExamSchedule();
              }}
              className="w-full min-h-[38px] rounded-xl bg-gradient-to-b from-[#3B9BFF] to-[#1554B8] px-3 py-1.5 font-display text-xs font-bold text-white hover:brightness-105 transition"
            >
              {isSmp ? 'Lihat 4 Modul' : 'Info Ujian'}
            </button>
          </div>

          {/* Card 3: SD = Event Minggu Berkah Koin | SMP = Misi Mystery Drop Jum'at */}
          {isSmp ? (
            <div className="min-w-0 rounded-3xl border-2 border-cyan-200 bg-gradient-to-b from-[#ECFEFF] to-white p-3.5 lg:p-4 shadow-sm flex flex-col justify-between gap-3">
              <div className="flex items-center gap-2 font-display text-sm font-bold text-[#263858]">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-cyan-600 text-white">
                  <Gift className="h-3.5 w-3.5" />
                </span>
                <span>Mystery Drop Jum&apos;at</span>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-indigo-600 text-white shadow-sm">
                  <Sparkles className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm font-extrabold text-cyan-950 truncate">
                    {fridayStatus.featuredItem?.name || 'Item Rahasia'}
                  </div>
                  <div className="font-mono text-[11px] font-bold text-cyan-800 tabular-nums">
                    {fridayStatus.isActive
                      ? `Aktif! ${fridayStatus.questionCount} Soal Acak`
                      : formatCountdownWib(fridayStatus.secondsUntilChange)}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  onOpenFridayMission?.();
                }}
                className="w-full min-h-[38px] rounded-xl bg-gradient-to-b from-cyan-500 to-indigo-600 px-3 py-1.5 font-display text-xs font-bold text-white hover:brightness-105 transition"
              >
                {fridayStatus.isActive || student.isDeveloper ? 'Ikut Misi Jum’at' : 'Lihat Hadiah'}
              </button>
            </div>
          ) : (
            <div className="min-w-0 rounded-3xl border-2 border-amber-200 bg-gradient-to-b from-[#FFF5EA] to-white p-3.5 lg:p-4 shadow-sm flex flex-col justify-between gap-3">
              <div className="flex items-center gap-2 font-display text-sm font-bold text-[#263858]">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-500 text-white">
                  <Gift className="h-3.5 w-3.5" />
                </span>
                <span>Event Spesial</span>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white shadow-sm">
                  <Sparkles className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm font-extrabold text-rose-900 truncate">
                    Minggu Berkah Koin
                  </div>
                  <div className="font-mono text-[11px] font-bold text-amber-800 tabular-nums">
                    {sundayStatus.isActive
                      ? 'Aktif! Tutup ' + formatCountdownWib(sundayStatus.secondsUntilChange)
                      : formatCountdownWib(sundayStatus.secondsUntilChange)}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  onOpenSundayEvent();
                }}
                className="w-full min-h-[38px] rounded-xl bg-gradient-to-b from-[#FB7185] to-[#E11D48] px-3 py-1.5 font-display text-xs font-bold text-white hover:brightness-105 transition"
              >
                Ikut Sekarang
              </button>
            </div>
          )}

          {/* Card 4: Achievement */}
          <div className="min-w-0 rounded-3xl border-2 border-violet-200 bg-gradient-to-b from-[#F5F3FF] to-white p-3.5 lg:p-4 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-center gap-2 font-display text-sm font-bold text-[#263858]">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-violet-500 text-white">
                <Award className="h-3.5 w-3.5" />
              </span>
              <span>Achievement</span>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 text-amber-950 shadow-sm">
                <Star className="h-6 w-6 fill-white text-white" />
              </div>
              <div>
                <div className="font-mono text-xl font-extrabold text-[#263858] tabular-nums leading-none">
                  {earnedMedalCount} / {totalMedalCount}
                </div>
                <div className="mt-1 text-xs font-semibold text-slate-600">
                  Badge Tercapai
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                if (onOpenRewardCenter) onOpenRewardCenter();
                else onViewAchievements();
              }}
              className="w-full min-h-[38px] rounded-xl bg-gradient-to-b from-[#A77BEE] to-[#7C3AED] px-3 py-1.5 font-display text-xs font-bold text-white hover:brightness-105 transition"
            >
              Pusat Prestasi &amp; Hadiah
            </button>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
