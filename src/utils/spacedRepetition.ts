import type { QuizResultRecord, SubjectId } from '../types/quiz';

export interface WeakTopicPriority {
  topic: string;
  subjectId: SubjectId;
  subjectTitle: string;
  missCount: number;
  lastSeenAt: string;
  urgencyScore: number;
}

/**
 * Menghitung daftar topik lemah untuk fitur "Misi Penyelamatan Materi" (Spaced Repetition).
 * Topik yang sering salah dan belum dikuasai ulang mendapat prioritas lebih tinggi.
 */
export function computeWeakTopicPriorities(
  results: QuizResultRecord[],
  maxItems = 4,
): WeakTopicPriority[] {
  const map = new Map<string, WeakTopicPriority>();

  const sorted = [...results].sort(
    (a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime(),
  );

  for (const r of sorted) {
    const subj = r.subjectId as SubjectId;
    if (subj === ('event-minggu' as unknown as SubjectId) || subj === ('misi-jumat' as unknown as SubjectId)) {
      continue;
    }

    for (const rawTopic of r.weakTopics || []) {
      const topic = rawTopic.trim();
      if (!topic) continue;
      const key = `${subj}::${topic.toLowerCase()}`;
      const existing = map.get(key);
      if (existing) {
        existing.missCount += 1;
        existing.lastSeenAt = r.completedAt;
        existing.urgencyScore += r.score < 70 ? 2 : 1;
      } else {
        map.set(key, {
          topic,
          subjectId: subj,
          subjectTitle: r.subjectTitle,
          missCount: 1,
          lastSeenAt: r.completedAt,
          urgencyScore: r.score < 70 ? 3 : 2,
        });
      }
    }

    // Jika topik kemudian dikuasai dengan skor >= 85, turunkan urgensinya
    if (r.score >= 85) {
      for (const rawStrong of r.strongTopics || []) {
        const key = `${subj}::${rawStrong.trim().toLowerCase()}`;
        const existing = map.get(key);
        if (existing) {
          existing.urgencyScore = Math.max(0, existing.urgencyScore - 2);
          if (existing.urgencyScore === 0) {
            map.delete(key);
          }
        }
      }
    }
  }

  return Array.from(map.values())
    .sort((a, b) => b.urgencyScore - a.urgencyScore || b.missCount - a.missCount)
    .slice(0, maxItems);
}
