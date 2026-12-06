import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Coins,
  Flame,
  Lock,
  Percent,
  ShoppingBag,
  Sparkles,
  Swords,
} from 'lucide-react';
import {
  SHOP_DISCOUNT_TIERS,
  SUNDAY_EVENT_ID,
  SUNDAY_EVENT_MAX_COINS,
  SUNDAY_EVENT_MAX_QUESTIONS,
  SUNDAY_EVENT_MAX_STAGES,
  SUNDAY_EVENT_MIN_SUBJECT_BADGES,
  formatCountdownWib,
  getDiscountTierForLevel,
  getEligiblePastSubjectsForSundayEvent,
  getJakartaClockParts,
  getStudentSundayEventEarnedCoins,
  getSundayEventEligibility,
  getSundayEventStatus,
} from '../data/sundayEvent';
import { isSmpGrade } from '../data/subjects';
import type { QuizResultRecord, StudentProfile } from '../types/quiz';
import { computeFairSubjectXpSummary, getLevelInfo } from '../utils/leveling';
import { sfx } from '../utils/sound';

interface SundayEventBannerProps {
  student: StudentProfile | null;
  studentResults: QuizResultRecord[];
  onOpenEvent: () => void;
  onOpenShop: () => void;
}

export function SundayEventBanner({
  student,
  studentResults,
  onOpenEvent,
  onOpenShop,
}: SundayEventBannerProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const nowDate = useMemo(() => new Date(nowMs), [nowMs]);
  const wibClock = useMemo(() => getJakartaClockParts(nowDate), [nowDate]);
  const status = useMemo(() => getSundayEventStatus(nowDate), [nowDate]);
  const eligibleSubjects = useMemo(
    () => getEligiblePastSubjectsForSundayEvent(status.eventDateIso),
    [status.eventDateIso],
  );

  const studentLevel = useMemo(() => {
    if (!student) return 1;
    const xpSummary = computeFairSubjectXpSummary(studentResults);
    const totalXp = studentResults.length > 0 ? xpSummary.totalFairXp : student.totalXp || 0;
    return getLevelInfo(totalXp, student.gradeId).level;
  }, [student, studentResults]);

  const activeTier = useMemo(() => getDiscountTierForLevel(studentLevel), [studentLevel]);

  const earnedSundayCoins = useMemo(
    () => getStudentSundayEventEarnedCoins(studentResults, status.eventDateIso),
    [studentResults, status.eventDateIso],
  );
  const coinProgressPct = Math.min(
    100,
    Math.round((earnedSundayCoins / SUNDAY_EVENT_MAX_COINS) * 100),
  );

  const completedMainBadgesCount = useMemo(() => {
    const ids = new Set<string>();
    for (const r of studentResults) {
      if (r.subjectId !== SUNDAY_EVENT_ID) ids.add(r.subjectId);
    }
    if (student?.clearedLevels) {
      for (const [sid, lvls] of Object.entries(student.clearedLevels)) {
        if (sid !== SUNDAY_EVENT_ID && Array.isArray(lvls) && lvls.length > 0) {
          ids.add(sid);
        }
      }
    }
    return ids.size;
  }, [studentResults, student]);

  const badgeEligibility = useMemo(
    () => getSundayEventEligibility(completedMainBadgesCount, SUNDAY_EVENT_MIN_SUBJECT_BADGES),
    [completedMainBadgesCount],
  );

  const hh = String(wibClock.hour).padStart(2, '0');
  const mm = String(wibClock.minute).padStart(2, '0');
  const ss = String(wibClock.second).padStart(2, '0');

  if (student && isSmpGrade(student.gradeId) && !student.isDeveloper) {
    return null;
  }

  return (
    <section
      id="event-minggu-spesial"
      className={`relative overflow-hidden rounded-3xl border-2 p-5 sm:p-7 shadow-sm transition ${
        status.isActive
          ? 'border-amber-400 bg-gradient-to-br from-amber-50 via-white to-orange-50'
          : 'border-indigo-200 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white'
      }`}
    >
      <div className="relative z-10 flex flex-col gap-5">
        {/* Top Row: Event Tag, Operating Window & Live WIB Clock */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-extrabold tracking-wide uppercase ${
                status.isActive
                  ? 'bg-amber-500 text-white shadow-sm'
                  : 'bg-amber-400 text-slate-950'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Event Spesial Hari Minggu</span>
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-bold ${
                status.isActive
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-white/20 bg-white/10 text-amber-200'
              }`}
            >
              {status.isActive ? (
                <>
                  <Flame className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Sedang Aktif · Tutup {formatCountdownWib(status.secondsUntilChange)}</span>
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5 text-amber-300" />
                  <span>
                    {status.phase === 'closed_after_today'
                      ? 'Sesi Minggu Ini Selesai (Tutup 17:00 WIB)'
                      : `Dibuka dalam ${formatCountdownWib(status.secondsUntilChange)}`}
                  </span>
                </>
              )}
            </span>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 font-mono text-xs font-bold tabular-nums ${
              status.isActive
                ? 'border-amber-200 bg-white text-slate-800'
                : 'border-white/15 bg-white/10 text-slate-100'
            }`}
          >
            <Clock className="h-3.5 w-3.5 text-amber-500" />
            <span>
              {hh}:{mm}:{ss} WIB · Minggu 06:00–17:00
            </span>
          </div>
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-7 space-y-3">
            <h2
              className={`font-display text-2xl sm:text-3xl font-extrabold leading-tight text-balance ${
                status.isActive ? 'text-slate-900' : 'text-white'
              }`}
            >
              Minggu Berkah Koin &amp; Diskon Level Toko Avatar!
            </h2>
            <p
              className={`text-sm leading-relaxed ${
                status.isActive ? 'text-slate-700' : 'text-slate-200'
              }`}
            >
              Ulangi latihan seru berisi{' '}
              <strong className={status.isActive ? 'text-slate-900' : 'text-amber-300'}>
                maksimal {SUNDAY_EVENT_MAX_QUESTIONS} soal acak
              </strong>{' '}
              dari mapel hari sebelumnya dalam{' '}
              <strong className={status.isActive ? 'text-slate-900' : 'text-amber-300'}>
                {SUNDAY_EVENT_MAX_STAGES} Pos (termasuk Bos Akhir)
              </strong>
              . Fokus panen koin melimpah hingga{' '}
              <strong className={status.isActive ? 'text-amber-700' : 'text-amber-300'}>
                {SUNDAY_EVENT_MAX_COINS.toLocaleString('id-ID')} Koin
              </strong>{' '}
              per anak (0 XP agar ranking kelas tetap adil)!
            </p>

            {/* Eligible Past Subjects Pills */}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span
                className={`text-[11px] font-bold mr-1 ${
                  status.isActive ? 'text-slate-600' : 'text-slate-300'
                }`}
              >
                Sumber Soal Acak:
              </span>
              {eligibleSubjects.map((subj) => (
                <span
                  key={subj.id}
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                    status.isActive
                      ? 'border border-amber-200 bg-white text-slate-800'
                      : 'border border-white/15 bg-white/10 text-slate-100'
                  }`}
                >
                  {subj.shortTitle}
                </span>
              ))}
            </div>

            {/* 5,000 Coin Progress Bar */}
            {student && (
              <div
                className={`rounded-2xl border p-3.5 space-y-2 ${
                  status.isActive
                    ? 'border-amber-200 bg-white/90'
                    : 'border-white/15 bg-white/10'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span className="inline-flex items-center gap-1.5">
                    <Coins className="h-4 w-4 text-amber-500" />
                    <span>Progres Koin Event Minggu Kamu</span>
                  </span>
                  <span className="font-mono tabular-nums text-amber-500">
                    {earnedSundayCoins.toLocaleString('id-ID')} /{' '}
                    {SUNDAY_EVENT_MAX_COINS.toLocaleString('id-ID')} Koin
                  </span>
                </div>
                <div
                  className={`h-2.5 w-full overflow-hidden rounded-full ${
                    status.isActive ? 'bg-amber-100' : 'bg-white/15'
                  }`}
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-300"
                    style={{ width: `${Math.max(earnedSundayCoins > 0 ? 4 : 0, coinProgressPct)}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] font-bold">
                  <span
                    className={
                      badgeEligibility.eligible
                        ? status.isActive
                          ? 'text-emerald-700'
                          : 'text-emerald-300'
                        : status.isActive
                          ? 'text-rose-700'
                          : 'text-amber-300'
                    }
                  >
                    Syarat Wajib: {badgeEligibility.completedCount}/{badgeEligibility.requiredCount} Badge Mapel Utama{' '}
                    {badgeEligibility.eligible
                      ? '(Terpenuhi!)'
                      : `(Kurang ${badgeEligibility.remainingCount} badge)`}
                  </span>
                  <span className={status.isActive ? 'text-amber-800' : 'text-amber-200'}>
                    Hadiah 5/5 Pos (incl. Bos): {status.rewardBundle.title}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Level Discount Tiers + CTA */}
          <div className="lg:col-span-5 space-y-3">
            <div
              className={`rounded-2xl border p-4 space-y-2.5 ${
                status.isActive
                  ? 'border-amber-200 bg-white/95'
                  : 'border-white/15 bg-white/10'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide">
                  <Percent className="h-4 w-4 text-emerald-500" />
                  <span>Diskon Toko Avatar (Khusus Minggu)</span>
                </span>
                {student && (
                  <span
                    className={`rounded-lg px-2 py-0.5 font-mono text-[11px] font-extrabold ${
                      status.isActive
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                    }`}
                  >
                    Lv.{studentLevel} · -{activeTier.discountPct}%
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {SHOP_DISCOUNT_TIERS.map((tier) => {
                  const isMine = student ? activeTier.label === tier.label : false;
                  return (
                    <div
                      key={tier.id}
                      className={`rounded-xl border px-2.5 py-2 text-center transition ${
                        isMine
                          ? status.isActive
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-400/30'
                            : 'border-emerald-400 bg-emerald-500/20 text-white ring-1 ring-emerald-400/50'
                          : status.isActive
                            ? 'border-slate-200 bg-slate-50 text-slate-700'
                            : 'border-white/15 bg-white/5 text-slate-200'
                      }`}
                    >
                      <div className="text-[11px] font-bold opacity-85">{tier.levelRangeLabel}</div>
                      <div className="font-mono text-base sm:text-lg font-extrabold text-amber-500">
                        -{tier.discountPct}%
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                id="btn-event-minggu"
                onClick={() => {
                  sfx.playTap();
                  onOpenEvent();
                }}
                className={`flex-1 min-h-[50px] rounded-2xl border-b-4 px-5 py-3 font-display text-sm sm:text-base font-bold transition inline-flex items-center justify-center gap-2 ${
                  status.isActive
                    ? 'bg-amber-500 border-amber-700 text-white hover:bg-amber-400 active:translate-y-0.5 shadow-sm'
                    : 'bg-indigo-600 border-indigo-800 text-white hover:bg-indigo-500 active:translate-y-0.5'
                }`}
              >
                <Swords className="h-4 w-4 shrink-0" />
                <span>{status.isActive ? 'Main Event Minggu!' : 'Lihat Arena Minggu'}</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>

              {student && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.playTap();
                    onOpenShop();
                  }}
                  className={`min-h-[50px] rounded-2xl border px-4 py-3 font-display text-xs sm:text-sm font-bold transition inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    status.isActive
                      ? 'border-amber-300 bg-white text-amber-900 hover:bg-amber-50'
                      : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  <ShoppingBag className="h-4 w-4 text-amber-500 shrink-0" />
                  <span>Cek Diskon</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
