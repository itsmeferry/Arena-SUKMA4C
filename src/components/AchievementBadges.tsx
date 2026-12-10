import { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Crown,
  Flag,
  Flame,
  Gem,
  GraduationCap,
  Lock,
  Medal,
  Music,
  PawPrint,
  Rocket,
  ShieldCheck,
  Sparkles,
  Sprout,
  Star,
  Sword,
  Target,
  Timer,
  TrendingUp,
  Trophy,
  Zap,
} from 'lucide-react';
import type { StudentEngagementState } from '../types/platform';
import type { QuizResultRecord, StudentProfile } from '../types/quiz';
import {
  evaluateAchievements,
  type AchievementBadge,
  type BadgePalette,
} from '../utils/achievements';

interface AchievementBadgesProps {
  results: QuizResultRecord[];
  targetScore: number;
  student?: StudentProfile | null;
  engagement?: StudentEngagementState | null;
  completedTopicsCount?: number;
}

type BadgeFilter = 'all' | 'earned' | 'locked';

const PALETTE_STYLES: Record<
  BadgePalette,
  { bg: string; border: string; emblem: string; text: string }
> = {
  amber: {
    bg: 'bg-amber-50/80',
    border: 'border-amber-200',
    emblem: 'bg-amber-500 text-white',
    text: 'text-amber-800',
  },
  sky: {
    bg: 'bg-sky-50/80',
    border: 'border-sky-200',
    emblem: 'bg-sky-600 text-white',
    text: 'text-sky-800',
  },
  emerald: {
    bg: 'bg-emerald-50/80',
    border: 'border-emerald-200',
    emblem: 'bg-emerald-600 text-white',
    text: 'text-emerald-800',
  },
  indigo: {
    bg: 'bg-indigo-50/80',
    border: 'border-indigo-200',
    emblem: 'bg-indigo-600 text-white',
    text: 'text-indigo-800',
  },
  rose: {
    bg: 'bg-rose-50/80',
    border: 'border-rose-200',
    emblem: 'bg-rose-600 text-white',
    text: 'text-rose-800',
  },
  violet: {
    bg: 'bg-violet-50/80',
    border: 'border-violet-200',
    emblem: 'bg-violet-600 text-white',
    text: 'text-violet-800',
  },
};

function BadgeIcon({ iconKey, className }: { iconKey: AchievementBadge['iconKey']; className?: string }) {
  switch (iconKey) {
    case 'rocket':
      return <Rocket className={className} />;
    case 'trending':
      return <TrendingUp className={className} />;
    case 'sword':
      return <Sword className={className} />;
    case 'flame':
      return <Flame className={className} />;
    case 'bolt':
      return <Zap className={className} />;
    case 'star_medal':
      return <Medal className={className} />;
    case 'ribbon':
      return <Award className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'lantern':
      return <Sparkles className={className} />;
    case 'crown':
      return <Crown className={className} />;
    case 'grad_cap':
      return <GraduationCap className={className} />;
    case 'timer':
      return <Timer className={className} />;
    case 'map_flag':
      return <Flag className={className} />;
    case 'target':
      return <Target className={className} />;
    case 'paw':
      return <PawPrint className={className} />;
    case 'gem':
      return <Gem className={className} />;
    case 'shield_star':
      return <ShieldCheck className={className} />;
    case 'stars_five':
      return <Star className={className} />;
    case 'music':
      return <Music className={className} />;
    case 'sprout':
      return <Sprout className={className} />;
    case 'trophy':
    default:
      return <Trophy className={className} />;
  }
}

export function AchievementBadges({
  results,
  targetScore,
  student,
  engagement,
  completedTopicsCount = 0,
}: AchievementBadgesProps) {
  const [filter, setFilter] = useState<BadgeFilter>('all');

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

  const earnedCount = badges.filter((b) => b.earned).length;
  const lockedCount = badges.length - earnedCount;

  const visibleBadges = useMemo(() => {
    if (filter === 'earned') return badges.filter((b) => b.earned);
    if (filter === 'locked') return badges.filter((b) => !b.earned);
    return badges;
  }, [badges, filter]);

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900">
            Koleksi Medali & Stiker Prestasi
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Setiap pencapaian anak membuka medali dan stiker khusus ·{' '}
            <span className="font-mono font-bold tabular-nums text-slate-900">
              {earnedCount}/{badges.length} terbuka
            </span>
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-2xl w-fit shrink-0">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`min-h-[38px] px-3.5 py-1.5 text-xs sm:text-sm font-bold rounded-xl transition-colors whitespace-nowrap ${
              filter === 'all' ? 'bg-sky-600 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Semua ({badges.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('earned')}
            className={`min-h-[38px] px-3.5 py-1.5 text-xs sm:text-sm font-bold rounded-xl transition-colors whitespace-nowrap ${
              filter === 'earned' ? 'bg-sky-600 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Diraih ({earnedCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('locked')}
            className={`min-h-[38px] px-3.5 py-1.5 text-xs sm:text-sm font-bold rounded-xl transition-colors whitespace-nowrap ${
              filter === 'locked' ? 'bg-sky-600 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Belum ({lockedCount})
          </button>
        </div>
      </div>

      {visibleBadges.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
          <p className="text-sm font-semibold text-slate-600">
            {filter === 'earned'
              ? 'Belum ada medali atau stiker yang terbuka. Selesaikan quiz pertama untuk membuka Langkah Pertama!'
              : 'Luar biasa! Semua medali dan stiker prestasi sudah terbuka!'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-3.5 sm:gap-4">
          {visibleBadges.map((badge) => {
            const palette = PALETTE_STYLES[badge.palette];
            const pct = Math.min(
              100,
              Math.round((badge.currentProgress / Math.max(1, badge.targetProgress)) * 100),
            );
            const unlockedLabel = badge.unlockedAt
              ? new Date(badge.unlockedAt).toLocaleDateString('id-ID', {
                  day: '2-digit',
                  month: 'short',
                })
              : null;

            return (
              <div
                key={badge.id}
                className={`min-w-0 flex flex-col justify-between rounded-2xl border p-4 transition ${
                  badge.earned
                    ? `${palette.border} ${palette.bg}`
                    : 'border-slate-200 bg-slate-50/70'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    {/* Emblem: circular for sticker, shield/rounded-xl for medal */}
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center shadow-sm ${
                        badge.kind === 'sticker' ? 'rounded-full' : 'rounded-2xl'
                      } ${badge.earned ? palette.emblem : 'bg-slate-200 text-slate-500'}`}
                    >
                      <BadgeIcon iconKey={badge.iconKey} className="h-5.5 w-5.5" />
                    </div>

                    <span className="rounded-md bg-white/80 px-2 py-0.5 text-[11px] font-bold text-slate-600 border border-slate-200/70 shrink-0">
                      {badge.kind === 'medal' ? 'Medali' : 'Stiker'}
                    </span>
                  </div>

                  <h3
                    className={`mt-3 font-display text-base font-bold leading-snug ${
                      badge.earned ? 'text-slate-900' : 'text-slate-600'
                    }`}
                  >
                    {badge.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                    {badge.criteria}
                  </p>
                </div>

                <div className="mt-4 space-y-2">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-white/90 border border-slate-200/80">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        badge.earned ? 'bg-emerald-600' : 'bg-slate-400'
                      }`}
                      style={{ width: `${Math.max(badge.earned ? 100 : 4, pct)}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] font-bold">
                    {badge.earned ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 whitespace-nowrap">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span>Diraih{unlockedLabel ? ` · ${unlockedLabel}` : ''}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-500 whitespace-nowrap">
                        <Lock className="h-3 w-3 shrink-0" />
                        <span>Terkunci</span>
                      </span>
                    )}
                    <span className="font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {badge.progressLabel}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
