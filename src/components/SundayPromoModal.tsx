import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Flame,
  Lock,
  Percent,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import {
  SUNDAY_EVENT_MAX_COINS,
  SUNDAY_EVENT_MAX_QUESTIONS,
  SUNDAY_EVENT_MAX_STAGES,
  SUNDAY_EVENT_MIN_SUBJECT_BADGES,
  formatCountdownWib,
  getDiscountTierForLevel,
  getSundayEventEligibility,
  getSundayEventStatus,
} from '../data/sundayEvent';
import { isSmpGrade } from '../data/subjects';
import type { StudentProfile, QuizResultRecord } from '../types/quiz';
import { computeFairSubjectXpSummary, getLevelInfo } from '../utils/leveling';
import { sfx } from '../utils/sound';

interface SundayPromoModalProps {
  isOpen: boolean;
  student: StudentProfile | null;
  studentResults: QuizResultRecord[];
  completedMainBadgeCount: number;
  onClose: () => void;
  onRedirectToEvent: () => void;
}

export function SundayPromoModal({
  isOpen,
  student,
  studentResults,
  completedMainBadgeCount,
  onClose,
  onRedirectToEvent,
}: SundayPromoModalProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  const status = useMemo(() => getSundayEventStatus(new Date(nowMs)), [nowMs]);
  const eligibility = useMemo(
    () => getSundayEventEligibility(completedMainBadgeCount),
    [completedMainBadgeCount],
  );

  const studentLevel = useMemo(() => {
    if (!student) return 1;
    const fairXp =
      studentResults.length > 0
        ? computeFairSubjectXpSummary(studentResults).totalFairXp
        : student.totalXp || 0;
    return getLevelInfo(fairXp, student.gradeId).level;
  }, [student, studentResults]);

  const tier = useMemo(() => getDiscountTierForLevel(studentLevel), [studentLevel]);

  if (!isOpen || (student && isSmpGrade(student.gradeId) && !student.isDeveloper)) return null;

  const handleDismiss = () => {
    sfx.playTap();
    onClose();
  };

  const handleGoToEvent = () => {
    sfx.playTap();
    onRedirectToEvent();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Poster Event Spesial Minggu PintarVerse"
      onClick={handleDismiss}
    >
      <div
        className="relative w-full max-w-xl overflow-hidden rounded-3xl border-2 border-amber-400 bg-gradient-to-br from-[#151E38] via-[#1D2D5B] to-[#263858] text-white shadow-2xl animate-badge-pop"
        onClick={(e) => {
          e.stopPropagation();
        }}
      >
        {/* Top Banner Header + Pure Close Button */}
        <div className="flex items-center justify-between gap-3 border-b border-white/15 px-5 py-3.5">
          <div className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-slate-950">
            <Sparkles className="h-3.5 w-3.5" />
            <span>PINTARVERSE · EVENT MINGGU SPESIAL</span>
          </div>
          <button
            type="button"
            aria-label="Tutup banner Event Minggu"
            onClick={(e) => {
              e.stopPropagation();
              handleDismiss();
            }}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-white hover:bg-white/20 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Poster Hero Content */}
        <div className="p-5 sm:p-7 space-y-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 font-mono text-xs font-bold text-amber-300">
              <Clock className="h-4 w-4 shrink-0" />
              <span>
                {status.isActive
                  ? `SEDANG BUKA! Tutup dalam ${formatCountdownWib(status.secondsUntilChange)}`
                  : status.phase === 'closed_after_today'
                    ? `Minggu berikutnya dalam ${formatCountdownWib(status.secondsUntilChange)}`
                    : `Minggu 06:00–17:00 WIB · Dibuka dalam ${formatCountdownWib(status.secondsUntilChange)}`}
              </span>
            </div>

            <h2 className="font-display text-2xl sm:text-3xl font-extrabold leading-tight text-white">
              Minggu Berkah Koin &amp; Hadiah Bingkai Langka!
            </h2>
            <p className="text-xs sm:text-sm text-sky-100 leading-relaxed">
              Taklukkan hingga <strong>{SUNDAY_EVENT_MAX_QUESTIONS} soal acak</strong> dalam{' '}
              <strong>{SUNDAY_EVENT_MAX_STAGES} Pos + Bos</strong> untuk panen hingga{' '}
              <strong className="text-amber-300">
                {SUNDAY_EVENT_MAX_COINS.toLocaleString('id-ID')} Koin
              </strong>{' '}
              plus diskon Toko Avatar sesuai Levelmu!
            </p>
          </div>

          {/* Highlight Reward & Discount Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-amber-300/35 bg-white/10 p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300">
                <Coins className="h-4 w-4" />
                <span>Maks. Hadiah</span>
              </div>
              <div className="font-mono text-lg font-extrabold text-white">5.000 Koin</div>
              <div className="text-[11px] text-sky-100/85">Khusus 06:00–17:00 WIB</div>
            </div>

            <div className="rounded-2xl border border-emerald-300/35 bg-white/10 p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
                <Percent className="h-4 w-4" />
                <span>Diskon Toko Kamu</span>
              </div>
              <div className="font-mono text-lg font-extrabold text-white">
                {student ? `Lv.${studentLevel} -> -${tier.discountPct}%` : 's/d -50%'}
              </div>
              <div className="text-[11px] text-sky-100/85">Lv.1-4 10% · Lv.5-8 25% · Lv.9+ 50%</div>
            </div>

            <div className="rounded-2xl border border-rose-300/40 bg-white/10 p-3 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-300">
                <Crown className="h-4 w-4" />
                <span>Hadiah Penakluk 5/5 Pos</span>
              </div>
              <div className="font-display text-sm font-extrabold text-white leading-tight">
                {status.rewardBundle.title}
              </div>
              <div className="text-[11px] text-sky-100/85">{status.rewardBundle.subtitle}</div>
            </div>
          </div>

          {/* 6-Badge Eligibility Progress Indicator */}
          <div
            className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 text-xs ${
              eligibility.eligible
                ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-100'
                : 'border-amber-300/40 bg-amber-500/15 text-amber-100'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {eligibility.eligible ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-300 shrink-0" />
              ) : (
                <Lock className="h-5 w-5 text-amber-300 shrink-0" />
              )}
              <div className="min-w-0">
                <div className="font-bold">
                  Syarat Wajib: {SUNDAY_EVENT_MIN_SUBJECT_BADGES} Badge Mapel Utama
                </div>
                <div className="opacity-90">
                  {student
                    ? eligibility.eligible
                      ? `Syarat terpenuhi (${completedMainBadgeCount}/${SUNDAY_EVENT_MIN_SUBJECT_BADGES} Badge). Kamu siap bertanding!`
                      : `Progresmu: ${completedMainBadgeCount}/${SUNDAY_EVENT_MIN_SUBJECT_BADGES} Badge. Kurang ${eligibility.remainingCount} mapel lagi!`
                    : 'Masuk dengan namamu & kumpulkan minimal 6 Badge Mapel Utama.'}
                </div>
              </div>
            </div>
            <Award className="h-5 w-5 text-amber-300 shrink-0" />
          </div>

          {/* Footer CTA */}
          <div className="flex flex-col-reverse sm:flex-row items-center gap-2.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleDismiss();
              }}
              className="w-full sm:w-auto min-h-[50px] rounded-2xl border border-white/25 bg-white/10 px-5 py-3 font-display text-sm font-bold text-white hover:bg-white/20 transition whitespace-nowrap"
            >
              Nanti Saja
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleGoToEvent();
              }}
              className="w-full flex-1 min-h-[50px] rounded-2xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 py-3 font-display text-base font-extrabold text-slate-950 hover:brightness-105 transition flex items-center justify-center gap-2 shadow-lg whitespace-nowrap"
            >
              {status.isActive ? (
                <Flame className="h-5 w-5 text-rose-700 shrink-0" />
              ) : (
                <Swords className="h-5 w-5 shrink-0" />
              )}
              <span>Menuju Arena Event Minggu</span>
              <ArrowRight className="h-5 w-5 shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
