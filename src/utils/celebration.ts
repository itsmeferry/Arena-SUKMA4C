import confetti from 'canvas-confetti';
import type { QuizResultRecord, StudentProfile } from '../types/quiz';
import { evaluateAchievements, type AchievementBadge } from './achievements';

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const CELEBRATION_COLORS = [
  '#F59E0B', // gold
  '#10B981', // emerald
  '#0EA5E9', // sky
  '#EC4899', // pink
  '#6366F1', // indigo
];

/**
 * Multi-wave golden star & confetti burst for achieving a perfect 100 score.
 */
export function firePerfectScoreConfetti(): void {
  if (prefersReducedMotion()) return;

  confetti({
    particleCount: 110,
    spread: 95,
    startVelocity: 42,
    origin: { y: 0.56 },
    colors: ['#FACC15', '#F59E0B', '#10B981', '#38BDF8', '#FFFFFF'],
  });

  setTimeout(() => {
    confetti({
      particleCount: 65,
      angle: 55,
      spread: 70,
      origin: { x: 0.08, y: 0.65 },
      colors: CELEBRATION_COLORS,
    });
    confetti({
      particleCount: 65,
      angle: 125,
      spread: 70,
      origin: { x: 0.92, y: 0.65 },
      colors: CELEBRATION_COLORS,
    });
  }, 220);

  setTimeout(() => {
    confetti({
      particleCount: 55,
      spread: 110,
      scalar: 1.15,
      origin: { y: 0.42 },
      colors: ['#FDE047', '#F59E0B', '#34D399', '#EC4899'],
    });
  }, 500);
}

/**
 * Festive emerald & rainbow confetti shower when unlocking a new badge or medal.
 */
export function fireNewBadgeConfetti(): void {
  if (prefersReducedMotion()) return;

  confetti({
    particleCount: 90,
    spread: 85,
    startVelocity: 38,
    origin: { y: 0.6 },
    colors: CELEBRATION_COLORS,
  });

  setTimeout(() => {
    confetti({
      particleCount: 55,
      angle: 65,
      spread: 60,
      origin: { x: 0.15, y: 0.68 },
      colors: ['#10B981', '#F59E0B', '#0EA5E9'],
    });
    confetti({
      particleCount: 55,
      angle: 115,
      spread: 60,
      origin: { x: 0.85, y: 0.68 },
      colors: ['#EC4899', '#F59E0B', '#6366F1'],
    });
  }, 240);
}

/**
 * Standard uplifting burst when passing a quiz stage (>= 60).
 */
export function firePassConfetti(): void {
  if (prefersReducedMotion()) return;

  confetti({
    particleCount: 75,
    spread: 72,
    origin: { y: 0.6 },
    colors: CELEBRATION_COLORS,
  });
}

/**
 * Compare achievement badges before and after adding a new quiz result.
 */
export function getNewEarnedAchievementBadges(
  beforeResults: QuizResultRecord[],
  afterResults: QuizResultRecord[],
  targetScore: number,
  student?: StudentProfile | null,
): AchievementBadge[] {
  const beforeEarnedIds = new Set(
    evaluateAchievements(beforeResults, targetScore, student)
      .filter((b) => b.earned)
      .map((b) => b.id),
  );
  return evaluateAchievements(afterResults, targetScore, student).filter(
    (b) => b.earned && !beforeEarnedIds.has(b.id),
  );
}
