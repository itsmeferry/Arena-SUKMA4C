import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Coins,
  Flame,
  Gift,
  History,
  Share2,
  ShoppingBag,
  Sparkles,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { getFridayDropStatus } from '../data/fridayDrop';
import { isSmpGrade } from '../data/subjects';
import {
  getDiscountTierForLevel,
  getLevelShopDiscountPct,
  getSundayEventStatus,
} from '../data/sundayEvent';
import type { QuestItem, StudentEngagementState } from '../types/platform';
import type {
  LeaderboardEntry,
  QuizResultRecord,
  ShopTransactionRecord,
  StudentProfile,
} from '../types/quiz';
import { evaluateAchievements } from '../utils/achievements';
import { apiFetch } from '../utils/apiBase';
import { computeTotalFairArenaXp, getLevelInfo } from '../utils/leveling';
import { getQuestHistory } from '../utils/quests';
import { sfx } from '../utils/sound';
import { AchievementBadges } from './AchievementBadges';

export type RewardCenterTab = 'overview' | 'badges' | 'quests' | 'history';

interface RewardsGiftModalProps {
  isOpen: boolean;
  student: StudentProfile | null;
  gradeId?: string;
  quests: QuestItem[];
  claimingQuestId: string | null;
  currentRankEntry: LeaderboardEntry | null;
  initialTab?: RewardCenterTab;
  results?: QuizResultRecord[];
  targetScore?: number;
  studentLockToken?: string | null;
  learningProgress?: {
    completedTopics?: string[];
    claimedQuests?: Record<string, string[]>;
    claimedQuestRewards?: Record<string, number>;
  };
  engagement?: StudentEngagementState | null;
  onClaimQuest: (questId: string) => Promise<void>;
  onOpenShop: () => void;
  onOpenSundayEvent: () => void;
  onOpenFridayMission?: () => void;
  onShareRank?: (entry: LeaderboardEntry) => void;
  onClose: () => void;
}

export function RewardsGiftModal({
  isOpen,
  student,
  gradeId,
  quests,
  claimingQuestId,
  currentRankEntry,
  initialTab = 'overview',
  results = [],
  targetScore = 80,
  studentLockToken,
  learningProgress,
  engagement,
  onClaimQuest,
  onOpenShop,
  onOpenSundayEvent,
  onOpenFridayMission,
  onShareRank,
  onClose,
}: RewardsGiftModalProps) {
  const [activeTab, setActiveTab] = useState<RewardCenterTab>(initialTab);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [claimSuccessMsg, setClaimSuccessMsg] = useState<string | null>(null);
  const [shopTransactions, setShopTransactions] = useState<ShopTransactionRecord[]>([]);
  const [loadingShopHistory, setLoadingShopHistory] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setClaimError(null);
      setClaimSuccessMsg(null);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen || !student) return;
    let active = true;
    setLoadingShopHistory(true);
    const headers: Record<string, string> = {};
    if (studentLockToken) headers['x-student-token'] = studentLockToken;

    apiFetch(`/api/students/${encodeURIComponent(student.id)}/shop/history`, { headers })
      .then(async (res) => {
        if (!res.ok || !active) return;
        const json = await res.json();
        if (active && Array.isArray(json.transactions)) {
          setShopTransactions(json.transactions);
        }
      })
      .catch(() => {
        // Optional secondary tab feed
      })
      .finally(() => {
        if (active) setLoadingShopHistory(false);
      });

    return () => {
      active = false;
    };
  }, [isOpen, student?.id, studentLockToken]);

  const isSmp = isSmpGrade(gradeId || student?.gradeId);
  const isDev = Boolean(student?.isDeveloper);
  const effectiveGradeId = gradeId || student?.gradeId || 'sd-4';

  const completedTopicsCount = learningProgress?.completedTopics?.length || 0;

  const studentFairXp = useMemo(() => {
    if (!student) return 0;
    if (results.length > 0 || engagement || completedTopicsCount > 0) {
      return Math.max(
        computeTotalFairArenaXp(results, engagement, completedTopicsCount),
        Math.max(0, student.totalXp || 0),
      );
    }
    return Math.max(0, student.totalXp || 0);
  }, [student, results, engagement, completedTopicsCount]);

  const levelInfo = useMemo(
    () => getLevelInfo(studentFairXp, effectiveGradeId),
    [studentFairXp, effectiveGradeId],
  );
  const sundayStatus = useMemo(() => getSundayEventStatus(), []);
  const fridayStatus = useMemo(() => getFridayDropStatus(), []);
  const discountTier = useMemo(
    () => getDiscountTierForLevel(levelInfo.level),
    [levelInfo.level],
  );
  const activeDiscountPct = isSmp
    ? 0
    : getLevelShopDiscountPct(levelInfo.level, sundayStatus.isActive);

  const badges = useMemo(
    () =>
      evaluateAchievements(
        results,
        targetScore,
        student,
        null,
        engagement,
        completedTopicsCount,
      ),
    [results, targetScore, student, engagement, completedTopicsCount],
  );
  const earnedBadges = useMemo(() => badges.filter((b) => b.earned), [badges]);
  const lockedBadges = useMemo(() => badges.filter((b) => !b.earned), [badges]);

  const questHistory = useMemo(
    () =>
      getQuestHistory({
        claimedQuests: learningProgress?.claimedQuests,
        claimedQuestRewards: learningProgress?.claimedQuestRewards,
        gradeId: effectiveGradeId,
      }),
    [learningProgress?.claimedQuests, learningProgress?.claimedQuestRewards, effectiveGradeId],
  );

  if (!isOpen) return null;

  const claimable = quests.filter((q) => q.completed && !q.claimed);

  const handleQuestClaimClick = async (q: QuestItem) => {
    setClaimError(null);
    setClaimSuccessMsg(null);
    try {
      await onClaimQuest(q.id);
      sfx.playVictory();
      setClaimSuccessMsg(
        `Hadiah +${q.rewardCoins.toLocaleString('id-ID')} Koin dari "${q.title}" berhasil masuk saldo!`,
      );
    } catch (err) {
      sfx.playWrong();
      setClaimError(
        err instanceof Error ? err.message : 'Gagal mengklaim hadiah misi. Coba ulangi.',
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={
        isSmp
          ? 'Pusat Prestasi, Medali & Hadiah Petualang'
          : 'Pusat Prestasi, Medali & Hadiah PintarVerse'
      }
    >
      <div className="w-full max-w-3xl rounded-3xl border-4 border-[#FFC247] bg-white shadow-2xl flex flex-col max-h-[88dvh] overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl arena-chest-glow text-amber-950 shrink-0">
              <Award className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#263858] truncate">
                Pusat Prestasi &amp; Hadiah
              </h2>
              <p className="text-xs font-semibold text-slate-600 truncate">
                {student
                  ? `${student.name} · Lv.${levelInfo.level} · ${earnedBadges.length}/${badges.length} Medali · ${claimable.length} Misi Siap Klaim`
                  : 'Pantau medali prestasi, misi koin, dan riwayat hadiahmu'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              sfx.playTap();
              onClose();
            }}
            aria-label="Tutup Pusat Prestasi dan Hadiah"
            className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 hover:bg-slate-100 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        {student && (
          <div className="border-b border-slate-200 bg-slate-50 px-5 py-2.5 sm:px-6 flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'overview', label: 'Ringkasan' },
                { id: 'badges', label: `Medali (${earnedBadges.length}/${badges.length})` },
                {
                  id: 'quests',
                  label: claimable.length > 0 ? `Misi (${claimable.length} Siap)` : 'Misi & Event',
                },
                {
                  id: 'history',
                  label: `Riwayat (${questHistory.length + shopTransactions.length})`,
                },
              ] as { id: RewardCenterTab; label: string }[]
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    sfx.playTap();
                    setActiveTab(tab.id);
                  }}
                  className={`min-h-[36px] rounded-xl px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                    active
                      ? 'bg-[#1554B8] text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-5 sm:p-6 space-y-4">
          {!student ? (
            <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm font-semibold text-sky-900 flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-sky-600 shrink-0" />
              <span>Buat atau pilih namamu dulu di Lobby untuk membuka Pusat Prestasi &amp; Hadiah!</span>
            </div>
          ) : (
            <>
              {claimError && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-800">
                  {claimError}
                </div>
              )}
              {claimSuccessMsg && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>{claimSuccessMsg}</span>
                </div>
              )}

              {/* TAB 1: OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-4">
                  {/* Top Summary Metrics */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-50 to-white p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wide text-sky-700">
                          Level &amp; XP Adil
                        </span>
                        <span
                          className="rounded-lg px-2 py-0.5 font-mono text-xs font-extrabold text-white"
                          style={{ backgroundColor: levelInfo.colorHex }}
                        >
                          Lv.{levelInfo.level}
                        </span>
                      </div>
                      <div>
                        <div className="font-display text-base font-bold text-slate-900">
                          {levelInfo.title}
                        </div>
                        <div className="text-xs font-mono text-slate-600 tabular-nums">
                          {studentFairXp.toLocaleString('id-ID')} XP Total ·{' '}
                          {levelInfo.nextLevel
                            ? `${levelInfo.xpIntoLevel}/${levelInfo.xpNeededForNext} XP ke Lv.${levelInfo.level + 1}`
                            : 'Level Maksimal Tercapai!'}
                        </div>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-sky-600 transition-all"
                          style={{ width: `${levelInfo.progressPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wide text-amber-800">
                          Dompet Koin &amp; Diskon
                        </span>
                        <Coins className="h-4 w-4 text-amber-600" />
                      </div>
                      <div className="font-mono text-2xl font-extrabold text-amber-700 tabular-nums">
                        {isDev ? '0 (Dev)' : `${student.coins.toLocaleString('id-ID')} Koin`}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600">
                        <span>Total Masuk: {(student.totalCoinsEarned || 0).toLocaleString('id-ID')}</span>
                        {!isSmp && (
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-bold text-emerald-800">
                            {activeDiscountPct > 0
                              ? `Diskon Minggu -${activeDiscountPct}% AKTIF`
                              : `Jatah Diskon Lv.${levelInfo.level}: -${discountTier.discountPct}%`}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Quick Claimable Misi in Overview */}
                  {claimable.length > 0 && (
                    <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-amber-900">
                          <Gift className="h-4 w-4 text-amber-600" />
                          <span>{claimable.length} Hadiah Misi Siap Diklaim!</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('quests')}
                          className="text-xs font-bold text-sky-700 hover:underline"
                        >
                          Lihat Semua Misi →
                        </button>
                      </div>
                      <div className="space-y-2">
                        {claimable.slice(0, 3).map((q) => {
                          const busy = claimingQuestId === q.id;
                          return (
                            <div
                              key={q.id}
                              className="rounded-xl border border-amber-200 bg-white px-3 py-2.5 flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="font-display text-sm font-bold text-slate-900 truncate">
                                  {q.title}
                                </div>
                                <div className="text-xs text-slate-600 truncate">{q.description}</div>
                              </div>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleQuestClaimClick(q)}
                                className="shrink-0 min-h-[36px] rounded-xl bg-amber-500 hover:bg-amber-400 px-3 py-1.5 font-display text-xs font-bold text-white inline-flex items-center gap-1"
                              >
                                <Zap className="h-3.5 w-3.5" />
                                <span>{busy ? 'Mengklaim...' : `+${q.rewardCoins}`}</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Latest Earned Badges + Next Badge Target */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wide text-emerald-800">
                          Medali Terbaru ({earnedBadges.length}/{badges.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveTab('badges')}
                          className="text-xs font-bold text-emerald-700 hover:underline"
                        >
                          Semua Medali →
                        </button>
                      </div>
                      {earnedBadges.length === 0 ? (
                        <p className="text-xs text-slate-600">
                          Selesaikan 1 kuis mapel pertamamu untuk membuka Medali Bintang Pemula!
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {earnedBadges.slice(-2).reverse().map((b) => (
                            <div
                              key={b.id}
                              className="rounded-xl border border-emerald-200 bg-white px-3 py-2 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <div className="font-display text-xs font-bold text-slate-900 truncate">
                                  {b.title}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {b.criteria}
                                </div>
                              </div>
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                      <div className="text-xs font-bold uppercase tracking-wide text-slate-600">
                        Target Medali Berikutnya
                      </div>
                      {lockedBadges.length === 0 ? (
                        <p className="text-xs font-bold text-amber-700">
                          Luar biasa! Seluruh medali prestasi sudah berhasil kamu buka!
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {lockedBadges.slice(0, 2).map((b) => (
                            <div
                              key={b.id}
                              className="rounded-xl border border-slate-200 bg-white px-3 py-2 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-display text-xs font-bold text-slate-800 truncate">
                                  {b.title}
                                </span>
                                {b.progressLabel && (
                                  <span className="font-mono text-[10px] font-bold text-sky-700 shrink-0">
                                    {b.progressLabel}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {b.criteria}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    {currentRankEntry && onShareRank && (
                      <button
                        type="button"
                        onClick={() => {
                          sfx.playTap();
                          onClose();
                          onShareRank(currentRankEntry);
                        }}
                        className="min-h-[44px] rounded-2xl bg-rose-600 hover:bg-rose-500 px-4 py-2.5 font-display text-xs font-bold text-white inline-flex items-center justify-center gap-2"
                      >
                        <Share2 className="h-4 w-4" />
                        <span>Kartu Hadiah Peringkat #{currentRankEntry.rank}</span>
                      </button>
                    )}

                    {!isSmp && (
                      <button
                        type="button"
                        onClick={() => {
                          sfx.playTap();
                          onClose();
                          onOpenSundayEvent();
                        }}
                        className="min-h-[44px] rounded-2xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 font-display text-xs font-bold text-white inline-flex items-center justify-center gap-2"
                      >
                        <Sparkles className="h-4 w-4 text-amber-300" />
                        <span>Hadiah Event Minggu</span>
                      </button>
                    )}

                    {onOpenFridayMission && (
                      <button
                        type="button"
                        onClick={() => {
                          sfx.playTap();
                          onClose();
                          onOpenFridayMission();
                        }}
                        className="min-h-[44px] rounded-2xl border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 px-4 py-2.5 font-display text-xs font-bold text-indigo-900 inline-flex items-center justify-center gap-2"
                      >
                        <Flame className="h-4 w-4 text-indigo-600" />
                        <span>
                          Mystery Drop Jum&apos;at {fridayStatus.isActive ? '(Buka!)' : ''}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        sfx.playTap();
                        onClose();
                        onOpenShop();
                      }}
                      className="sm:col-span-2 min-h-[46px] rounded-2xl arena-gold-cta px-4 py-2.5 font-display text-sm font-bold inline-flex items-center justify-center gap-2"
                    >
                      <Trophy className="h-4 w-4" />
                      <span>Tukar Koin di Studio 360° &amp; Toko Koin</span>
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 2: FULL ACHIEVEMENTS / BADGES */}
              {activeTab === 'badges' && (
                <AchievementBadges
                  results={results}
                  targetScore={targetScore}
                  student={student}
                  engagement={engagement}
                  completedTopicsCount={completedTopicsCount}
                />
              )}

              {/* TAB 3: QUESTS & SPECIAL EVENTS */}
              {activeTab === 'quests' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      Misi Harian &amp; Mingguan ({quests.length})
                    </div>
                    {quests.map((q) => {
                      const busy = claimingQuestId === q.id;
                      const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
                      return (
                        <div
                          key={q.id}
                          className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${
                            q.completed && !q.claimed
                              ? 'border-amber-300 bg-amber-50/75'
                              : q.claimed
                                ? 'border-emerald-200 bg-emerald-50/45'
                                : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-display text-sm font-bold text-slate-900">
                                {q.title}
                              </span>
                              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                                {q.cycle === 'weekly' ? 'Mingguan' : 'Harian'}
                              </span>
                              {(q.bonusMultiplier || 1) > 1 && (
                                <span className="rounded-md bg-violet-100 px-1.5 py-0.5 text-[10px] font-extrabold text-violet-800">
                                  Bonus {q.bonusMultiplier}×
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-600">{q.description}</div>
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200">
                                <div
                                  className={`h-full rounded-full ${
                                    q.claimed ? 'bg-emerald-500' : 'bg-amber-500'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="font-mono text-[11px] font-bold text-slate-600 tabular-nums">
                                {q.progress}/{q.target}
                              </span>
                            </div>
                            {q.windowLabel && (
                              <div className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                                <Clock className="h-3 w-3" />
                                <span>{q.windowLabel}</span>
                              </div>
                            )}
                          </div>

                          {q.claimed ? (
                            <span className="shrink-0 rounded-xl bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800 inline-flex items-center gap-1">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Diklaim</span>
                            </span>
                          ) : q.completed ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleQuestClaimClick(q)}
                              className="shrink-0 min-h-[38px] rounded-xl bg-amber-500 hover:bg-amber-400 px-3.5 py-1.5 font-display text-xs font-bold text-white inline-flex items-center gap-1"
                            >
                              <Zap className="h-3.5 w-3.5" />
                              <span>{busy ? 'Mengklaim...' : `Klaim +${q.rewardCoins}`}</span>
                            </button>
                          ) : (
                            <span className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs font-bold text-slate-500">
                              +{q.rewardCoins} Koin
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 4: REWARD & SHOP TRANSACTION HISTORY */}
              {activeTab === 'history' && (
                <div className="space-y-4">
                  {/* Quest & Compensation Claims */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-600">
                      <History className="h-3.5 w-3.5 text-amber-600" />
                      <span>Riwayat Klaim Hadiah Misi ({questHistory.length})</span>
                    </div>
                    {questHistory.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-xs font-semibold text-slate-600">
                        Belum ada klaim hadiah misi yang tercatat. Selesaikan misi harian atau mingguan lalu klaim koinnya!
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                        {questHistory.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-display font-bold text-slate-900 truncate">
                                {item.title}
                              </div>
                              <div className="text-[11px] text-slate-600">
                                {item.cycle === 'compensation'
                                  ? 'Kompensasi Resmi'
                                  : item.cycle === 'weekly'
                                    ? 'Misi Mingguan'
                                    : 'Misi Harian'}{' '}
                                · {item.cycleLabel}
                              </div>
                            </div>
                            <span className="font-mono font-extrabold text-emerald-700 shrink-0 tabular-nums">
                              +{item.rewardCoins.toLocaleString('id-ID')} Koin
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Toko Koin Purchase History */}
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-600">
                      <ShoppingBag className="h-3.5 w-3.5 text-sky-600" />
                      <span>Riwayat Belanja Toko Koin ({shopTransactions.length})</span>
                    </div>
                    {loadingShopHistory ? (
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs font-semibold text-slate-600">
                        Memuat riwayat transaksi Toko Koin...
                      </div>
                    ) : shopTransactions.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-4 text-xs font-semibold text-slate-600">
                        Belum ada riwayat pembelian item Toko Koin pada catatan transaksi baru.
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                        {shopTransactions.map((tx) => (
                          <div
                            key={tx.id}
                            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-display font-bold text-slate-900 truncate">
                                {tx.itemName}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {new Date(tx.createdAt).toLocaleString('id-ID', {
                                  day: '2-digit',
                                  month: 'short',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}{' '}
                                · Saldo akhir: {tx.balanceAfter.toLocaleString('id-ID')}
                              </div>
                            </div>
                            <span className="font-mono font-extrabold text-rose-700 shrink-0 tabular-nums">
                              -{tx.paidPrice.toLocaleString('id-ID')} Koin
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
