import { useMemo, useState } from 'react';
import { CalendarDays, Check, ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import { getTodayJakartaIso } from '../data/examSchedule';
import { getSubjectById } from '../data/subjects';
import type { QuizResultRecord, SubjectId } from '../types/quiz';

interface ActivityCalendarProps {
  results: QuizResultRecord[];
  studentName: string;
}

interface DayActivity {
  dateIso: string;
  count: number;
  bestScore: number;
  totalXp: number;
  subjectIds: SubjectId[];
}

const WEEKDAY_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function toJakartaDateIso(isoTimestamp: string): string | null {
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return null;
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(dt);
  } catch {
    return isoTimestamp.slice(0, 10);
  }
}

function addDaysIso(dateIso: string, deltaDays: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return utc.toISOString().slice(0, 10);
}

function formatReadableIndoDate(dateIso: string): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  const monthLabel = MONTH_NAMES_ID[(m || 1) - 1] || '';
  return `${d} ${monthLabel} ${y}`;
}

export function ActivityCalendar({ results, studentName }: ActivityCalendarProps) {
  const todayIso = useMemo(() => getTodayJakartaIso(), []);
  const [viewYearMonth, setViewYearMonth] = useState<{ year: number; month: number }>(() => {
    const [y, m] = todayIso.split('-').map(Number);
    return { year: y || 2026, month: m || 11 };
  });

  const activityByDate = useMemo(() => {
    const map = new Map<string, DayActivity>();
    for (const r of results) {
      const dateIso = toJakartaDateIso(r.completedAt);
      if (!dateIso) continue;
      const sid = r.subjectId === 'event-minggu' ? null : (r.subjectId as SubjectId);
      const existing = map.get(dateIso);
      if (existing) {
        existing.count += 1;
        existing.bestScore = Math.max(existing.bestScore, r.score || 0);
        existing.totalXp += r.xpEarned || 0;
        if (sid && !existing.subjectIds.includes(sid)) {
          existing.subjectIds.push(sid);
        }
      } else {
        map.set(dateIso, {
          dateIso,
          count: 1,
          bestScore: r.score || 0,
          totalXp: r.xpEarned || 0,
          subjectIds: sid ? [sid] : [],
        });
      }
    }
    return map;
  }, [results]);

  const [selectedDateIso, setSelectedDateIso] = useState<string>(() => {
    if (activityByDate.has(todayIso)) return todayIso;
    const sortedDates = Array.from(activityByDate.keys()).sort((a, b) => b.localeCompare(a));
    return sortedDates[0] || todayIso;
  });

  const { currentStreak, longestStreak, totalActiveDays } = useMemo(() => {
    const dates = Array.from(activityByDate.keys()).sort();
    const total = dates.length;
    if (total === 0) {
      return { currentStreak: 0, longestStreak: 0, totalActiveDays: 0 };
    }

    // Longest streak calculation
    let longest = 1;
    let run = 1;
    for (let i = 1; i < dates.length; i++) {
      if (addDaysIso(dates[i - 1], 1) === dates[i]) {
        run += 1;
        if (run > longest) longest = run;
      } else {
        run = 1;
      }
    }

    // Current active streak (ending today or yesterday in Jakarta)
    let current = 0;
    let cursor = activityByDate.has(todayIso)
      ? todayIso
      : activityByDate.has(addDaysIso(todayIso, -1))
        ? addDaysIso(todayIso, -1)
        : '';
    while (cursor && activityByDate.has(cursor)) {
      current += 1;
      cursor = addDaysIso(cursor, -1);
    }

    return { currentStreak: current, longestStreak: longest, totalActiveDays: total };
  }, [activityByDate, todayIso]);

  const calendarCells = useMemo(() => {
    const { year, month } = viewYearMonth;
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const firstDayUtc = new Date(Date.UTC(year, month - 1, 1)).getUTCDay(); // 0=Sun..6=Sat
    const mondayOffset = (firstDayUtc + 6) % 7; // 0=Mon..6=Sun

    const cells: ({ day: number; dateIso: string } | null)[] = [];
    for (let i = 0; i < mondayOffset; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(month).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ day: d, dateIso: `${year}-${mm}-${dd}` });
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [viewYearMonth]);

  const monthPrefix = `${viewYearMonth.year}-${String(viewYearMonth.month).padStart(2, '0')}-`;
  const activeDaysThisMonth = useMemo(
    () =>
      Array.from(activityByDate.keys()).filter((d) => d.startsWith(monthPrefix)).length,
    [activityByDate, monthPrefix],
  );

  const shiftMonth = (delta: number) => {
    setViewYearMonth((prev) => {
      let nextMonth = prev.month + delta;
      let nextYear = prev.year;
      if (nextMonth < 1) {
        nextMonth = 12;
        nextYear -= 1;
      } else if (nextMonth > 12) {
        nextMonth = 1;
        nextYear += 1;
      }
      return { year: nextYear, month: nextMonth };
    });
  };

  const selectedActivity = activityByDate.get(selectedDateIso) || null;
  const monthTitle = `${MONTH_NAMES_ID[viewYearMonth.month - 1]} ${viewYearMonth.year}`;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700">
            <CalendarDays className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
              Kalender Aktivitas Belajar
            </h2>
            <p className="text-xs text-slate-600">
              Tanda centang hijau muncul otomatis tiap hari {studentName} menyelesaikan minimal 1 kuis ·{' '}
              <span className="font-mono font-bold tabular-nums text-emerald-700">
                {activeDaysThisMonth} hari aktif bulan ini
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1 font-mono font-bold tabular-nums text-amber-700">
            <Flame className="h-3.5 w-3.5 text-amber-500" />
            <span>Streak: {currentStreak} hari</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-slate-700">
            Rekor: {longestStreak} hari
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-slate-700">
            Total: {totalActiveDays} hari
          </span>
        </div>
      </div>

      {/* Month Navigator */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2">
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          aria-label="Bulan sebelumnya"
          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 transition"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="font-display text-sm sm:text-base font-bold text-slate-900">
          {monthTitle}
        </div>

        <button
          type="button"
          onClick={() => shiftMonth(1)}
          aria-label="Bulan berikutnya"
          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 transition"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Weekday Headers + Day Cells */}
      <div className="space-y-1.5">
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center">
          {WEEKDAY_LABELS.map((dayName) => (
            <div
              key={dayName}
              className="py-1 text-[10px] sm:text-[11px] font-bold uppercase tracking-wide text-slate-500"
            >
              {dayName}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {calendarCells.map((cell, idx) => {
            if (!cell) {
              return <div key={`empty-${idx}`} className="h-10 sm:h-14 rounded-xl" />;
            }

            const activity = activityByDate.get(cell.dateIso);
            const isToday = cell.dateIso === todayIso;
            const isSelected = cell.dateIso === selectedDateIso;
            const isFuture = cell.dateIso > todayIso;

            return (
              <button
                key={cell.dateIso}
                type="button"
                onClick={() => setSelectedDateIso(cell.dateIso)}
                aria-label={`${formatReadableIndoDate(cell.dateIso)}: ${
                  activity ? `${activity.count} kuis selesai` : 'belum ada aktivitas'
                }`}
                className={`relative h-10 sm:h-14 rounded-xl border p-1 sm:p-1.5 flex flex-col items-center justify-between transition ${
                  activity
                    ? isSelected
                      ? 'border-emerald-600 bg-emerald-100/80 ring-2 ring-emerald-500/35'
                      : 'border-emerald-300 bg-emerald-50/80 hover:border-emerald-400'
                    : isSelected
                      ? 'border-sky-500 bg-sky-50/70 ring-2 ring-sky-400/30'
                      : isFuture
                        ? 'border-slate-100 bg-slate-50/40 text-slate-400'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="w-full flex items-center justify-between px-0.5">
                  <span
                    className={`font-mono text-[11px] font-bold tabular-nums ${
                      isToday
                        ? 'text-sky-700 underline underline-offset-2'
                        : activity
                          ? 'text-emerald-900'
                          : isFuture
                            ? 'text-slate-400'
                            : 'text-slate-600'
                    }`}
                  >
                    {cell.day}
                  </span>
                  {activity && activity.count > 1 && (
                    <span className="font-mono text-[10px] font-bold tabular-nums text-emerald-700">
                      {activity.count}x
                    </span>
                  )}
                </div>

                {activity ? (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white shadow-xs">
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-400">
                    {isToday ? 'Hari ini' : '—'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Activity Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-xs">
        <div className="font-bold text-slate-800">
          {formatReadableIndoDate(selectedDateIso)}
          {selectedDateIso === todayIso ? ' (Hari Ini)' : ''}
        </div>
        {selectedActivity ? (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-600">
            <span className="font-bold text-emerald-700">
              Aktif · {selectedActivity.count} sesi kuis selesai
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-semibold tabular-nums text-slate-800">
              Nilai terbaik {selectedActivity.bestScore}/100
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono font-semibold tabular-nums text-sky-700">
              +{selectedActivity.totalXp} XP
            </span>
            {selectedActivity.subjectIds.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate max-w-[240px]">
                  {selectedActivity.subjectIds
                    .map((sid) => getSubjectById(sid)?.shortTitle || sid)
                    .join(', ')}
                </span>
              </>
            )}
          </div>
        ) : (
          <span className="text-slate-500">
            Belum ada kuis selesai di tanggal ini · Kerjakan 1 kuis untuk membuka tanda centang!
          </span>
        )}
      </div>
    </div>
  );
}
