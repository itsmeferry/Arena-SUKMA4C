import type { ExamMode } from '../types/platform';
import type { LevelId, QuizResultRecord, StudentProfile } from '../types/quiz';
import { apiFetch } from './apiBase';

const PENDING_QUEUE_STORAGE_KEY = 'kisi4_pending_results_v1';
const QUIZ_DRAFT_STORAGE_KEY = 'kisi4_quiz_draft_v1';

export interface PendingSyncItem {
  result: QuizResultRecord;
  newlyUnlockedBadgeTitles: string[];
  queuedAt: string;
  attempts: number;
  lastError?: string;
}

export function listPendingResults(): PendingSyncItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PENDING_QUEUE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PendingSyncItem =>
        Boolean(item && item.result && typeof item.result.id === 'string'),
    );
  } catch {
    return [];
  }
}

function writePendingResults(items: PendingSyncItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    if (items.length === 0) {
      localStorage.removeItem(PENDING_QUEUE_STORAGE_KEY);
    } else {
      localStorage.setItem(PENDING_QUEUE_STORAGE_KEY, JSON.stringify(items.slice(-40)));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function enqueuePendingResult(
  result: QuizResultRecord,
  newlyUnlockedBadgeTitles: string[] = [],
  lastError?: string,
): PendingSyncItem[] {
  const existing = listPendingResults();
  const idx = existing.findIndex((i) => i.result.id === result.id);
  const nextItem: PendingSyncItem = {
    result,
    newlyUnlockedBadgeTitles,
    queuedAt: idx >= 0 ? existing[idx].queuedAt : new Date().toISOString(),
    attempts: idx >= 0 ? existing[idx].attempts + 1 : 1,
    lastError,
  };
  const updated =
    idx >= 0 ? existing.map((i, k) => (k === idx ? nextItem : i)) : [...existing, nextItem];
  writePendingResults(updated);
  return updated;
}

export function removePendingResult(resultId: string): PendingSyncItem[] {
  const next = listPendingResults().filter((i) => i.result.id !== resultId);
  writePendingResults(next);
  return next;
}

export function hasPendingResult(resultId: string): boolean {
  return listPendingResults().some((i) => i.result.id === resultId);
}

export async function syncSingleQuizResult(params: {
  result: QuizResultRecord;
  newlyUnlockedBadgeTitles?: string[];
  lockToken?: string | null;
}): Promise<{
  ok: boolean;
  retryable: boolean;
  error?: string;
  json?: {
    savedResult?: QuizResultRecord;
    student?: StudentProfile;
    subjectRank?: number;
    levelBefore?: { level: number };
    levelInfo?: { level: number; title: string; badgeName: string };
    idempotentReplay?: boolean;
  };
}> {
  const { result, newlyUnlockedBadgeTitles = [], lockToken } = params;
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (lockToken) {
    headers['x-student-token'] = lockToken;
  }

  try {
    const res = await apiFetch('/api/results', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ...result,
        newlyUnlockedBadgeTitles,
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      removePendingResult(result.id);
      return { ok: true, retryable: false, json };
    }
    const retryable = res.status >= 500 || res.status === 408 || res.status === 429;
    const msg =
      typeof json?.error === 'string' && json.error.trim()
        ? json.error
        : `Server mengembalikan status ${res.status}.`;
    if (retryable) {
      enqueuePendingResult(result, newlyUnlockedBadgeTitles, msg);
    } else {
      removePendingResult(result.id);
    }
    return { ok: false, retryable, error: msg };
  } catch {
    const msg = 'Koneksi internet terputus saat mengirim hasil ke server.';
    enqueuePendingResult(result, newlyUnlockedBadgeTitles, msg);
    return { ok: false, retryable: true, error: msg };
  }
}

export async function flushPendingResults(params: {
  lockToken?: string | null;
  onItemSynced?: (record: QuizResultRecord, updatedStudent?: StudentProfile) => void;
}): Promise<{ syncedCount: number; remainingCount: number }> {
  const { lockToken, onItemSynced } = params;
  const items = listPendingResults();
  if (items.length === 0) return { syncedCount: 0, remainingCount: 0 };

  let syncedCount = 0;
  for (const item of items) {
    const out = await syncSingleQuizResult({
      result: item.result,
      newlyUnlockedBadgeTitles: item.newlyUnlockedBadgeTitles,
      lockToken,
    });
    if (out.ok && out.json) {
      syncedCount += 1;
      onItemSynced?.(out.json.savedResult || item.result, out.json.student);
    }
  }

  return {
    syncedCount,
    remainingCount: listPendingResults().length,
  };
}

export interface ExamAnswerDraft {
  selectedSingle?: string | null;
  selectedMulti?: string[];
  selectedBool?: boolean | null;
  isianText?: string;
  uraianText?: string;
  matchedPairs?: Record<string, string>;
}

export interface QuizSessionDraft {
  studentId: string;
  subjectId: string;
  levelId: LevelId;
  examMode: ExamMode;
  selectedPracticeTopic: string;
  practiceRevealTiming: 'immediate' | 'end';
  currentIndex: number;
  startedAt: number;
  hearts: number;
  xp: number;
  streak: number;
  maxStreak: number;
  correctPoints: number;
  totalPossiblePoints: number;
  topicStats: Record<string, { correct: number; total: number }>;
  examSecondsLeft: number;
  examDraftAnswers: Record<string, ExamAnswerDraft>;
  flaggedQuestionIds: string[];
  savedAt: string;
}

export function saveQuizDraft(draft: QuizSessionDraft): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(QUIZ_DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // ignore storage quota errors
  }
}

export function loadQuizDraft(studentId?: string | null, subjectId?: string): QuizSessionDraft | null {
  if (typeof window === 'undefined' || !studentId || !subjectId) return null;
  try {
    const raw = sessionStorage.getItem(QUIZ_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as QuizSessionDraft;
    if (
      parsed &&
      parsed.studentId === studentId &&
      parsed.subjectId === subjectId &&
      parsed.startedAt > 0
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearQuizDraft(): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.removeItem(QUIZ_DRAFT_STORAGE_KEY);
  } catch {
    // ignore
  }
}
