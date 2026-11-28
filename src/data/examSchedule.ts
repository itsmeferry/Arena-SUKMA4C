import type {
  ExamScheduleDay,
  QuizResultRecord,
  SubjectId,
  SubjectScheduleStatus,
} from '../types/quiz';

/**
 * Official Jadwal Asesmen Sumatif Akhir Semester (ASAS) Kelas 4 - MI Islamiyah Malang
 * Schedule spans Kamis, 26 November 2026 through Jum'at, 4 Desember 2026.
 * Each subject opens on H-1 (unlockDate = 1 day prior to examDate, except Day 1 already open)
 * AND requires all subjects from earlier schedule days to be completed first.
 */
export const EXAM_SCHEDULE: ExamScheduleDay[] = [
  {
    dayIndex: 0,
    examDate: '2026-11-26',
    unlockDate: '2026-11-25',
    dayLabel: 'Kamis, 26 November 2026',
    shortDateLabel: '26 Nov',
    subjects: ['matematika', 'akidah-akhlak'],
    note: 'Jam 1: Matematika · Jam 2: Akidah Akhlak',
  },
  {
    dayIndex: 1,
    examDate: '2026-11-27',
    unlockDate: '2026-11-26',
    dayLabel: "Jum'at, 27 November 2026",
    shortDateLabel: '27 Nov',
    subjects: ['bahasa-indonesia', 'ski'],
    note: 'Jam 1: Bahasa Indonesia · Jam 2: SKI',
  },
  {
    dayIndex: 2,
    examDate: '2026-11-28',
    unlockDate: '2026-11-27',
    dayLabel: 'Sabtu, 28 November 2026',
    shortDateLabel: '28 Nov',
    subjects: ['pendidikan-pancasila', 'quran-hadis'],
    note: "Jam 1: Pendidikan Pancasila · Jam 2: Qur'an Hadis",
  },
  {
    dayIndex: 3,
    examDate: '2026-11-30',
    unlockDate: '2026-11-29',
    dayLabel: 'Senin, 30 November 2026',
    shortDateLabel: '30 Nov',
    subjects: ['ipas'],
    note: 'Ujian IPAS (4A/4B/4C)',
  },
  {
    dayIndex: 4,
    examDate: '2026-12-01',
    unlockDate: '2026-11-30',
    dayLabel: 'Selasa, 1 Desember 2026',
    shortDateLabel: '1 Des',
    subjects: ['bahasa-arab', 'bahasa-jawa'],
    note: 'Jam 1 & 2: Bahasa Arab & Bahasa Jawa (4A/4B/4C)',
  },
  {
    dayIndex: 5,
    examDate: '2026-12-02',
    unlockDate: '2026-12-01',
    dayLabel: 'Rabu, 2 Desember 2026',
    shortDateLabel: '2 Des',
    subjects: ['bahasa-inggris', 'aswaja'],
    note: 'Jam 1: Bahasa Inggris · Jam 2: Aswaja',
  },
  {
    dayIndex: 6,
    examDate: '2026-12-03',
    unlockDate: '2026-12-02',
    dayLabel: 'Kamis, 3 Desember 2026',
    shortDateLabel: '3 Des',
    subjects: ['fikih', 'pjok'],
    note: 'Jam 1: Fikih · Jam 2: PJOK',
  },
  {
    dayIndex: 7,
    examDate: '2026-12-04',
    unlockDate: '2026-12-03',
    dayLabel: "Jum'at, 4 Desember 2026",
    shortDateLabel: '4 Des',
    subjects: ['seni-musik'],
    note: 'Jam 1: Pendidikan Seni (Musik)',
  },
];

export const OFFICIAL_SCHEDULE_IMAGE = '/assets/aistudio/IMG-20261123-WA0015_50f60a37.jpg';

/**
 * Returns YYYY-MM-DD in Asia/Jakarta (WIB) so school schedule dates align cleanly.
 */
export function getTodayJakartaIso(now: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

export function getStudentResults(
  studentName: string | null | undefined,
  studentId: string | null | undefined,
  results: QuizResultRecord[],
): QuizResultRecord[] {
  const cleanName = studentName?.trim().toLowerCase() || '';
  if (!cleanName && !studentId) return [];
  return results.filter(
    (r) =>
      (studentId && r.studentId === studentId) ||
      (cleanName && r.studentName.trim().toLowerCase() === cleanName),
  );
}

export function getStudentCompletedSubjects(
  studentName: string | null | undefined,
  studentId: string | null | undefined,
  results: QuizResultRecord[],
): Set<SubjectId> {
  const studentRes = getStudentResults(studentName, studentId, results).filter(
    (r) => r.subjectId !== 'event-minggu',
  );
  return new Set<SubjectId>(studentRes.map((r) => r.subjectId as SubjectId));
}

export function getScheduleDayForSubject(subjectId: SubjectId): ExamScheduleDay {
  return (
    EXAM_SCHEDULE.find((day) => day.subjects.includes(subjectId)) ||
    EXAM_SCHEDULE[0]
  );
}

export function getSubjectScheduleStatus(
  subjectId: SubjectId,
  completedSubjects: Set<SubjectId>,
  enforceSchedule: boolean = true,
  todayIso: string = getTodayJakartaIso(),
): SubjectScheduleStatus {
  const scheduleDay = getScheduleDayForSubject(subjectId);
  const isCompleted = completedSubjects.has(subjectId);

  if (!enforceSchedule) {
    return {
      subjectId,
      scheduleDay,
      isDateUnlocked: true,
      missingPrereqs: [],
      isUnlocked: true,
      isCompleted,
      statusKind: isCompleted ? 'completed' : 'ready',
    };
  }

  const isDateUnlocked = todayIso >= scheduleDay.unlockDate;

  // All subjects from earlier schedule days MUST be completed first
  const missingPrereqs: SubjectId[] = [];
  for (const prevDay of EXAM_SCHEDULE) {
    if (prevDay.dayIndex >= scheduleDay.dayIndex) break;
    for (const reqSubj of prevDay.subjects) {
      if (!completedSubjects.has(reqSubj)) {
        missingPrereqs.push(reqSubj);
      }
    }
  }

  const isUnlocked = isDateUnlocked && missingPrereqs.length === 0;

  let statusKind: SubjectScheduleStatus['statusKind'] = 'ready';
  if (isCompleted) {
    statusKind = 'completed';
  } else if (!isDateUnlocked) {
    statusKind = 'date_locked';
  } else if (missingPrereqs.length > 0) {
    statusKind = 'prereq_locked';
  }

  return {
    subjectId,
    scheduleDay,
    isDateUnlocked,
    missingPrereqs,
    isUnlocked,
    isCompleted,
    statusKind,
  };
}
