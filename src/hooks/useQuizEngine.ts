import { useCallback, useRef, useState } from 'react';
import type { QuizQuestion } from '../types/quiz';
import { apiFetch } from '../utils/apiBase';

export interface SocraticHintState {
  loading: boolean;
  hintText: string | null;
  error: string | null;
  questionId: string | null;
}

/**
 * Custom hook modular untuk mengelola state combo streak, guard double-submit,
 * dan Tutor AI Socratic tanpa stale closure.
 */
export function useQuizEngine(gradeId?: string) {
  const [comboStreak, setComboStreak] = useState(0);
  const [maxComboStreak, setMaxComboStreak] = useState(0);
  const [socraticState, setSocraticState] = useState<SocraticHintState>({
    loading: false,
    hintText: null,
    error: null,
    questionId: null,
  });

  // Guard untuk mencegah double-submission XP/koin akibat klik ganda atau race condition
  const isSubmittingRef = useRef(false);

  const registerAnswerOutcome = useCallback((isCorrect: boolean) => {
    if (isCorrect) {
      setComboStreak((prev) => {
        const next = prev + 1;
        setMaxComboStreak((m) => Math.max(m, next));
        return next;
      });
    } else {
      setComboStreak(0);
    }
  }, []);

  const resetSocraticHint = useCallback(() => {
    setSocraticState({ loading: false, hintText: null, error: null, questionId: null });
  }, []);

  const requestSocraticHint = useCallback(
    async (question: QuizQuestion, studentAnswer?: string) => {
      setSocraticState({
        loading: true,
        hintText: null,
        error: null,
        questionId: question.id,
      });

      try {
        const resp = await apiFetch('/api/ai/socratic-hint', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            questionPrompt: question.prompt,
            topic: question.topic,
            baseHint: question.hint,
            studentAnswer: studentAnswer || '',
            gradeId: gradeId || 'sd-4',
          }),
        });
        const data = (await resp.json().catch(() => ({}))) as { hint?: string; error?: string };
        if (!resp.ok || !data.hint) {
          setSocraticState({
            loading: false,
            hintText: question.hint || 'Coba baca kembali kata kunci pada soal dengan teliti ya!',
            error: data.error || null,
            questionId: question.id,
          });
          return;
        }
        setSocraticState({
          loading: false,
          hintText: data.hint,
          error: null,
          questionId: question.id,
        });
      } catch {
        setSocraticState({
          loading: false,
          hintText: question.hint || 'Coba perhatikan kata kunci pada soal dan eliminasi pilihan yang kurang tepat.',
          error: null,
          questionId: question.id,
        });
      }
    },
    [gradeId],
  );

  return {
    comboStreak,
    maxComboStreak,
    isSubmittingRef,
    socraticState,
    registerAnswerOutcome,
    resetSocraticHint,
    requestSocraticHint,
  };
}
