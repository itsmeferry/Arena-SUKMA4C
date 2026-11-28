import type { LevelStage, QuizQuestion, SubjectConfig } from '../types/quiz';

/**
 * Deterministically partitions a subject's question bank into 3 progressive Pos Stages + 1 Boss Stage
 * plus an optional full-review 'komplit' mode.
 */
export function buildSubjectLevelMap(subject: SubjectConfig): LevelStage[] {
  const objective = subject.questions.filter((q) => q.type !== 'uraian_panduan');
  const uraian = subject.questions.filter((q) => q.type === 'uraian_panduan');

  // Split objective questions into 3 balanced pos slices
  const totalObj = objective.length;
  const cut1 = Math.max(4, Math.ceil(totalObj / 3));
  const cut2 = Math.max(cut1 + 4, Math.ceil((totalObj * 2) / 3));

  const pos1Questions: QuizQuestion[] = objective.slice(0, cut1);
  const pos2Questions: QuizQuestion[] = objective.slice(cut1, cut2);
  const pos3Questions: QuizQuestion[] = objective.slice(cut2);

  // Boss Battle curates a multi-topic gauntlet (2-3 questions per slice + non-uraian hard ones / uraian sampler)
  const bossPool: QuizQuestion[] = [];
  const addUnique = (q?: QuizQuestion) => {
    if (q && !bossPool.some((x) => x.id === q.id)) {
      bossPool.push(q);
    }
  };

  // Pick representative questions across pos1, pos2, pos3 (prioritize PG Kompleks, Menjodohkan, Isian, and last PG)
  [pos1Questions, pos2Questions, pos3Questions].forEach((slice) => {
    const complexOrSpecial = slice.filter(
      (q) =>
        q.type === 'pilihan_ganda_kompleks' ||
        q.type === 'menjodohkan' ||
        q.type === 'isian',
    );
    if (complexOrSpecial.length > 0) {
      addUnique(complexOrSpecial[0]);
      if (complexOrSpecial.length > 1) addUnique(complexOrSpecial[complexOrSpecial.length - 1]);
    }
    if (slice.length > 0) {
      addUnique(slice[0]);
      addUnique(slice[Math.floor(slice.length / 2)]);
    }
  });

  // Top up boss battle to ~8 graded questions if small
  for (const q of objective) {
    if (bossPool.length >= 8) break;
    addUnique(q);
  }
  if (uraian.length > 0) {
    addUnique(uraian[0]);
  }

  const topics = subject.kisiKisi.map((k) => k.topic);

  return [
    {
      id: 'pos-1',
      order: 1,
      title: 'Pos 1 · Gerbang Kisi-Kisi',
      subtitle: topics[0]
        ? `Fokus pemanasan: ${topics.slice(0, 2).join(' & ')}`
        : 'Tahap pembuka kisi-kisi dasar',
      isBoss: false,
      hasHearts: true,
      maxHearts: 3,
      rewardCoins: 25,
      questions: pos1Questions,
    },
    {
      id: 'pos-2',
      order: 2,
      title: 'Pos 2 · Lembah Ketelitian',
      subtitle: topics[1]
        ? `Pendalaman: ${topics.slice(1, 3).join(' & ')}`
        : 'Soal variasi & pemahaman konsep',
      isBoss: false,
      hasHearts: true,
      maxHearts: 3,
      rewardCoins: 35,
      questions: pos2Questions.length > 0 ? pos2Questions : pos1Questions,
    },
    {
      id: 'pos-3',
      order: 3,
      title: 'Pos 3 · Bukit Tantangan',
      subtitle: 'Uji ketepatan isian singkat & soal terapan',
      isBoss: false,
      hasHearts: true,
      maxHearts: 3,
      rewardCoins: 40,
      questions: pos3Questions.length > 0 ? pos3Questions : pos2Questions,
    },
    {
      id: 'boss',
      order: 4,
      title: `Pos Bos Akhir · Raja ${subject.shortTitle}`,
      subtitle: 'Tantangan puncak campuran semua topik kisi-kisi!',
      isBoss: true,
      hasHearts: true,
      maxHearts: 3,
      rewardCoins: 60,
      questions: bossPool,
    },
  ];
}

export function isLevelUnlocked(
  levelId: string,
  clearedForSubject: string[] = [],
  requirePos4ForBoss: boolean = false,
): boolean {
  if (levelId === 'pos-1' || levelId === 'komplit') return true;
  if (levelId === 'pos-2') return clearedForSubject.includes('pos-1');
  if (levelId === 'pos-3') return clearedForSubject.includes('pos-2');
  if (levelId === 'pos-4') return clearedForSubject.includes('pos-3');
  if (levelId === 'boss') {
    const baseCleared =
      clearedForSubject.includes('pos-1') &&
      clearedForSubject.includes('pos-2') &&
      clearedForSubject.includes('pos-3');
    return requirePos4ForBoss ? baseCleared && clearedForSubject.includes('pos-4') : baseCleared;
  }
  return true;
}
