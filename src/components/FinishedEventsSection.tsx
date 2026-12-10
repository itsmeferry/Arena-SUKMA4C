import { useMemo } from 'react';
import {
  ArrowRight,
  Award,
  CalendarCheck2,
  CheckCircle2,
  Coins,
  Crown,
  Gift,
  History,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { getTodayJakartaIso } from '../data/examSchedule';
import { FRIDAY_MISSION_ID } from '../data/fridayDrop';
import { FRIDAY_DROP_ITEMS } from '../data/shopCatalog';
import {
  SUNDAY_EVENT_ID,
  SUNDAY_EVENT_MAX_COINS,
  getEarnedSundayRewardBundles,
  getStudentSundayEventEarnedCoins,
  getSundayEventStatus,
  getSundayRewardBundle,
  getSundayWeekIndex,
  isSundayAllStagesCleared,
} from '../data/sundayEvent';
import type { CmsStore } from '../types/platform';
import type { QuizResultRecord, StudentProfile } from '../types/quiz';
import { sfx } from '../utils/sound';

interface FinishedEventsSectionProps {
  student: StudentProfile | null;
  studentResults: QuizResultRecord[];
  isSmp: boolean;
  isDeveloper?: boolean;
  cmsStore?: CmsStore | null;
  onOpenActiveEvents?: () => void;
  onOpenShop?: () => void;
}

interface FinishedEventCardItem {
  id: string;
  sortDateIso: string;
  category: 'sunday' | 'friday' | 'cms';
  title: string;
  dateLabel: string;
  statusBadge: string;
  statusTone: 'emerald' | 'slate' | 'amber';
  description: string;
  rewardSummary: string;
  scoreSummary?: string;
}

function addDaysIso(dateIso: string, daysToAdd: number): string {
  const base = new Date(`${dateIso}T12:00:00+07:00`);
  base.setUTCDate(base.getUTCDate() + daysToAdd);
  return getTodayJakartaIso(base);
}

function formatLongIndoDate(dateIso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date(`${dateIso}T12:00:00+07:00`));
  } catch {
    return dateIso;
  }
}

export function FinishedEventsSection({
  student,
  studentResults,
  isSmp,
  isDeveloper = false,
  cmsStore,
  onOpenActiveEvents,
  onOpenShop,
}: FinishedEventsSectionProps) {
  const todayIso = useMemo(() => getTodayJakartaIso(), []);
  const sundayStatus = useMemo(() => getSundayEventStatus(), []);

  const finishedEvents = useMemo<FinishedEventCardItem[]>(() => {
    const items: FinishedEventCardItem[] = [];

    // 1. Sunday Event: today's closed event, completed 5/5 stages / 5000 coin cap, & past Sunday dates
    if (!isSmp || isDeveloper) {
      const sundayClearedAll = isSundayAllStagesCleared(
        student?.clearedLevels?.[SUNDAY_EVENT_ID],
      );
      const earnedToday = getStudentSundayEventEarnedCoins(
        studentResults,
        sundayStatus.todayIso,
      );
      const sundayRewardMeta = getEarnedSundayRewardBundles(
        studentResults,
        student?.clearedLevels?.[SUNDAY_EVENT_ID],
      );

      // Group recorded Sunday results by Jakarta date
      const sundayByDate = new Map<string, QuizResultRecord[]>();
      for (const r of studentResults) {
        if (r.subjectId !== SUNDAY_EVENT_ID) continue;
        const d = r.completedAt ? new Date(r.completedAt) : null;
        if (!d || Number.isNaN(d.getTime())) continue;
        const iso = getTodayJakartaIso(d);
        const list = sundayByDate.get(iso);
        if (list) list.push(r);
        else sundayByDate.set(iso, [r]);
      }

      // Check past Sunday schedule anchored at 2026-11-29 up to todayIso
      const anchorSundayIso = '2026-11-29';
      const seenSundayDates = new Set<string>();
      for (let w = 0; w < 520; w++) {
        const sunIso = addDaysIso(anchorSundayIso, w * 7);
        if (sunIso > todayIso) break;
        const isToday = sunIso === todayIso;
        const isClosedToday = isToday && sundayStatus.phase === 'closed_after_today';
        const isFinishedForStudent =
          isToday && (sundayClearedAll || earnedToday >= SUNDAY_EVENT_MAX_COINS);

        if (!isToday || isClosedToday || isFinishedForStudent) {
          seenSundayDates.add(sunIso);
          const recs = sundayByDate.get(sunIso) || [];
          const totalCoins = recs.reduce((s, r) => s + (r.coinsEarned || 0), 0);
          const bestScore = recs.reduce((m, r) => Math.max(m, r.score || 0), 0);
          const weekIdx = getSundayWeekIndex(sunIso);
          const bundle = getSundayRewardBundle(weekIdx);

          items.push({
            id: `sunday-${sunIso}`,
            sortDateIso: sunIso,
            category: 'sunday',
            title: `Event Minggu Berkah Koin · Pekan #${weekIdx}`,
            dateLabel: formatLongIndoDate(sunIso),
            statusBadge:
              sundayClearedAll && (recs.length > 0 || sundayRewardMeta.earnedWeekIndices.includes(weekIdx))
                ? 'Tuntas 5/5 Pos'
                : isClosedToday || !isToday
                  ? 'Event Berakhir'
                  : 'Target Koin Tercapai',
            statusTone: recs.length > 0 || isFinishedForStudent ? 'emerald' : 'slate',
            description:
              recs.length > 0
                ? `Kamu menyelesaikan ${recs.length} sesi pada event Minggu pekan ini dengan hadiah bundel ${bundle.title}.`
                : 'Waktu event Minggu (06:00–17:00 WIB) pada tanggal ini telah selesai.',
            rewardSummary:
              totalCoins > 0
                ? `+${totalCoins.toLocaleString('id-ID')} Koin diraih`
                : bundle.title,
            scoreSummary: recs.length > 0 ? `Skor Terbaik ${bestScore}/100` : undefined,
          });
        }
      }

      // Also include any older historical Sunday records earlier than anchor
      for (const [iso, recs] of sundayByDate.entries()) {
        if (seenSundayDates.has(iso) || iso >= todayIso) continue;
        const totalCoins = recs.reduce((s, r) => s + (r.coinsEarned || 0), 0);
        const bestScore = recs.reduce((m, r) => Math.max(m, r.score || 0), 0);
        items.push({
          id: `sunday-hist-${iso}`,
          sortDateIso: iso,
          category: 'sunday',
          title: 'Event Minggu Berkah Koin',
          dateLabel: formatLongIndoDate(iso),
          statusBadge: 'Selesai Diikuti',
          statusTone: 'emerald',
          description: `Riwayat keikutsertaan ${recs.length} sesi Event Minggu Berkah Koin.`,
          rewardSummary: `+${totalCoins.toLocaleString('id-ID')} Koin`,
          scoreSummary: `Skor Terbaik ${bestScore}/100`,
        });
      }
    }

    // 2. Friday Mystery Drop: completed today / unlocked today OR past Friday cycles
    const fridayByDate = new Map<string, QuizResultRecord[]>();
    for (const r of studentResults) {
      if (r.subjectId !== FRIDAY_MISSION_ID) continue;
      const d = r.completedAt ? new Date(r.completedAt) : null;
      if (!d || Number.isNaN(d.getTime())) continue;
      const iso = getTodayJakartaIso(d);
      const list = fridayByDate.get(iso);
      if (list) list.push(r);
      else fridayByDate.set(iso, [r]);
    }

    const fridayAnchorIso = '2026-11-27';
    for (let w = 0; w < 520; w++) {
      const friIso = addDaysIso(fridayAnchorIso, w * 7);
      if (friIso > todayIso) break;
      const featured =
        FRIDAY_DROP_ITEMS.length > 0
          ? FRIDAY_DROP_ITEMS[w % FRIDAY_DROP_ITEMS.length]
          : null;
      const recs = fridayByDate.get(friIso) || [];
      const unlockedByStudent = Boolean(
        featured && student?.unlockedItems?.includes(featured.id),
      );
      const passedOnDate = recs.some((r) => r.score >= 60);
      const isToday = friIso === todayIso;
      const completedCurrent = isToday && (passedOnDate || unlockedByStudent);

      if (!isToday || completedCurrent) {
        const bestScore = recs.reduce((m, r) => Math.max(m, r.score || 0), 0);
        items.push({
          id: `friday-${friIso}`,
          sortDateIso: friIso,
          category: 'friday',
          title: `Misi Mystery Drop Jum’at · ${featured?.name || 'Item Rahasia'}`,
          dateLabel: formatLongIndoDate(friIso),
          statusBadge:
            unlockedByStudent || passedOnDate ? 'Hadiah Terbuka' : 'Periode Selesai',
          statusTone: unlockedByStudent || passedOnDate ? 'emerald' : 'slate',
          description:
            unlockedByStudent || passedOnDate
              ? `Kamu berhasil membuka hadiah ${featured?.rarity === 'rare' ? 'Langka' : 'Eksklusif'} dari Misi Mystery Drop.`
              : `Periode Misi Jum’at untuk item ${featured?.name || 'rahasia'} telah berakhir.`,
          rewardSummary: featured ? featured.name : 'Hadiah Mystery Drop',
          scoreSummary: recs.length > 0 ? `Skor ${bestScore}/100` : undefined,
        });
      }
    }

    // 3. CMS Exam Schedules whose end date has passed
    const nowMs = Date.now();
    const targetGrade = isSmp ? 'smp-8' : 'sd-4';
    for (const pkg of cmsStore?.examSchedules || []) {
      if (!pkg || pkg.status !== 'published') continue;
      if (!isDeveloper && pkg.gradeId && pkg.gradeId !== targetGrade) continue;
      const endIso =
        pkg.endsAtWib || (pkg.examDate ? `${pkg.examDate}T23:59:59+07:00` : '');
      if (!endIso) continue;
      const endMs = Date.parse(endIso);
      if (!Number.isNaN(endMs) && endMs < nowMs) {
        items.push({
          id: `cms-${pkg.id}`,
          sortDateIso: endIso.slice(0, 10),
          category: 'cms',
          title: pkg.title,
          dateLabel: formatLongIndoDate(endIso.slice(0, 10)),
          statusBadge: 'Paket Event Selesai',
          statusTone: 'slate',
          description: pkg.notes || 'Jadwal pelaksanaan paket event ini telah berakhir.',
          rewardSummary: `${pkg.questionCount || 15} Soal · ${pkg.durationMinutes || 20} Menit`,
        });
      }
    }

    // Sort newest dates first chronologically
    return items.sort(
      (a, b) => b.sortDateIso.localeCompare(a.sortDateIso) || b.id.localeCompare(a.id),
    );
  }, [
    isSmp,
    isDeveloper,
    student,
    studentResults,
    todayIso,
    sundayStatus.todayIso,
    sundayStatus.phase,
    cmsStore?.examSchedules,
  ]);

  const completedCount = finishedEvents.filter((e) => e.statusTone === 'emerald').length;

  return (
    <section
      id="event-selesai-section"
      className="rounded-3xl border-2 border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-5 scroll-mt-20"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-600">
            <History className="h-4 w-4 text-sky-600" />
            <span>Arsip &amp; Rekap Event Selesai</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-[#263858]">
            Daftar Event yang Sudah Selesai
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            Semua event mingguan yang waktunya sudah berakhir atau sudah kamu tuntaskan tercatat rapi di sini agar tidak tercampur dengan event aktif.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {student && (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 font-mono text-xs font-extrabold text-emerald-800 tabular-nums">
              <Trophy className="h-4 w-4 text-emerald-600" />
              <span>{completedCount} Event Dituntaskan</span>
            </span>
          )}
          {onOpenActiveEvents && (
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                onOpenActiveEvents();
              }}
              className="min-h-[40px] rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-bold text-[#1554B8] hover:bg-sky-100 inline-flex items-center gap-1.5 whitespace-nowrap transition"
            >
              <Sparkles className="h-4 w-4" />
              <span>Cek Event Aktif</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {finishedEvents.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center space-y-3">
          <CalendarCheck2 className="mx-auto h-9 w-9 text-slate-400" />
          <div className="font-display text-base font-bold text-slate-800">
            Belum Ada Event yang Selesai Saat Ini
          </div>
          <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
            Ikuti {isSmp ? 'Misi Mystery Drop setiap hari Jum’at' : 'Event Minggu Berkah Koin atau Misi Mystery Drop Jum’at'}. Setelah event selesai atau berakhir, riwayat &amp; hadiahnya akan muncul di menu ini.
          </p>
          {onOpenActiveEvents && (
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                onOpenActiveEvents();
              }}
              className="min-h-[42px] rounded-xl bg-[#2787F5] px-4 py-2 text-xs font-bold text-white hover:bg-[#1554B8] inline-flex items-center gap-1.5 transition"
            >
              <span>Lihat Event Aktif Sekarang</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {finishedEvents.map((item) => {
            const isSuccess = item.statusTone === 'emerald';
            return (
              <article
                key={item.id}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 transition ${
                  isSuccess
                    ? 'border-emerald-200 bg-emerald-50/45'
                    : 'border-slate-200 bg-slate-50/60'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          item.category === 'sunday'
                            ? 'bg-amber-100 text-amber-700'
                            : item.category === 'friday'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-sky-100 text-sky-700'
                        }`}
                      >
                        {item.category === 'sunday' ? (
                          <Coins className="h-4.5 w-4.5" />
                        ) : item.category === 'friday' ? (
                          <Gift className="h-4.5 w-4.5" />
                        ) : (
                          <Award className="h-4.5 w-4.5" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-slate-500">
                          {item.dateLabel}
                        </div>
                        <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 truncate">
                          {item.title}
                        </h3>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-extrabold ${
                        isSuccess
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {isSuccess && <CheckCircle2 className="h-3 w-3" />}
                      <span>{item.statusBadge}</span>
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800">
                    <Crown className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                    <span>{item.rewardSummary}</span>
                  </div>
                  {item.scoreSummary ? (
                    <span className="font-mono text-xs font-extrabold text-emerald-700 tabular-nums">
                      {item.scoreSummary}
                    </span>
                  ) : (
                    student &&
                    onOpenShop &&
                    isSuccess && (
                      <button
                        type="button"
                        onClick={() => {
                          sfx.playTap();
                          onOpenShop();
                        }}
                        className="text-xs font-bold text-[#1554B8] hover:underline"
                      >
                        Cek di Koleksi →
                      </button>
                    )
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
