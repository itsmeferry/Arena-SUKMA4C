import type { AcademyChapter, AcademyTopic, CmsStore } from '../types/platform';
import type { QuizQuestion, SubjectConfig, SubjectId } from '../types/quiz';
import { ALL_SUBJECTS, SUBJECTS } from './subjects';
import { SMP8_MODULES } from './smp8Science';
import { ACADEMIC_GRADES } from './worldConfig';

function extractAnswerFromQuestion(q?: QuizQuestion): string {
  if (!q) return 'Ikuti langkah penyelesaian di atas dengan teliti.';
  if (q.type === 'pilihan_ganda' && q.options && q.correctOptionId) {
    const opt = q.options.find((o) => o.id === q.correctOptionId);
    return opt ? `${opt.id}. ${opt.text}` : q.correctOptionId;
  }
  if (q.type === 'pilihan_ganda_kompleks' && q.options && q.correctOptionIds) {
    return q.options
      .filter((o) => q.correctOptionIds!.includes(o.id))
      .map((o) => `${o.id}. ${o.text}`)
      .join(' · ');
  }
  if (q.type === 'benar_salah') {
    return q.correctBoolean ? 'BENAR' : 'SALAH';
  }
  if (q.type === 'menjodohkan' && q.pairs) {
    return q.pairs.map((p) => `${p.left} -> ${p.right}`).join(' · ');
  }
  if (q.type === 'isian' && q.acceptedAnswers?.length) {
    return q.acceptedAnswers[0];
  }
  if (q.sampleAnswer) return q.sampleAnswer;
  return 'Lihat pembahasan langkah di atas.';
}

function buildGrade4Chapters(): AcademyChapter[] {
  return SUBJECTS.map((subj: SubjectConfig) => {
    const topics: AcademyTopic[] = subj.kisiKisi.map((kisi, idx) => {
      const sampleQ =
        subj.questions.find((q) =>
          q.topic.toLowerCase().includes(kisi.topic.toLowerCase().split(' ')[0]),
        ) || subj.questions[idx % subj.questions.length];

      const keyPoints = [
        kisi.summary,
        sampleQ?.hint || `Perhatikan kata kunci utama pada materi ${kisi.topic}.`,
        `Fokus kisi-kisi ${kisi.code} (${kisi.questionRange}) untuk persiapan ujian.`,
      ];

      const steps =
        sampleQ?.steps && sampleQ.steps.length > 0
          ? sampleQ.steps
          : [
              sampleQ?.hint || 'Baca pertanyaan dengan cermat dan tandai kata kuncinya.',
              sampleQ?.explanation || kisi.summary,
            ];

      return {
        id: `acad-sd-4-${subj.id}-${kisi.code.toLowerCase()}`,
        subjectId: subj.id,
        gradeId: 'sd-4',
        chapterCode: kisi.code,
        title: kisi.topic,
        summary: kisi.summary,
        keyPoints,
        workedExample: {
          question: sampleQ?.prompt || `Contoh penerapan ${kisi.topic} pada ${subj.shortTitle}.`,
          solutionSteps: steps,
          answer: extractAnswerFromQuestion(sampleQ),
        },
        visualAid: sampleQ?.visualAid,
        estimatedMinutes: 4,
      };
    });

    return {
      id: `chap-sd-4-${subj.id}`,
      subjectId: subj.id,
      gradeId: 'sd-4',
      code: subj.shortTitle,
      title: `Modul Belajar ${subj.title}`,
      description: subj.subtitle,
      topics,
    };
  });
}

const PREVIEW_MODULES_BY_GRADE: Record<
  string,
  Array<{
    subjectId: SubjectId;
    title: string;
    summary: string;
    keyPoints: string[];
    exampleQuestion: string;
    exampleSteps: string[];
    exampleAnswer: string;
  }>
> = {
  'sd-1': [
    {
      subjectId: 'matematika',
      title: 'Penjumlahan & Pengurangan Bilangan 1–20',
      summary: 'Mengenal nilai tempat puluhan & satuan serta menghitung maju dan mundur.',
      keyPoints: ['Gunakan garis bilangan untuk menghitung maju.', 'Kelompokkan benda per 10 buah.'],
      exampleQuestion: 'Rina punya 8 apel dan diberi 5 apel lagi. Berapa jumlah apel Rina?',
      exampleSteps: ['Mulai dari angka 8.', 'Hitung maju 5 langkah: 9, 10, 11, 12, 13.'],
      exampleAnswer: '13 apel',
    },
  ],
  'sd-2': [
    {
      subjectId: 'matematika',
      title: 'Perkalian Sebagai Penjumlahan Berulang',
      summary: 'Memahami konsep a × b sebagai menjumlahkan bilangan b sebanyak a kali.',
      keyPoints: ['3 × 4 artinya 4 + 4 + 4.', 'Gunakan kelompok benda yang sama banyak.'],
      exampleQuestion: 'Ada 4 keranjang berisi masing-masing 5 jeruk. Berapa total jeruk?',
      exampleSteps: ['Hitung 5 + 5 + 5 + 5.', 'Hasilnya adalah 20.'],
      exampleAnswer: '20 jeruk',
    },
  ],
  'sd-3': [
    {
      subjectId: 'ipas',
      title: 'Perubahan Wujud Benda di Sekitar Kita',
      summary: 'Mengenal proses mencair, membeku, menguap, mengembun, dan menyublim.',
      keyPoints: ['Es mencair karena menyerap kalor.', 'Air membeku saat didinginkan.'],
      exampleQuestion: 'Mengapa embun muncul di permukaan luar gelas berisi es?',
      exampleSteps: [
        'Uap air hangat di udara menyentuh dinding gelas yang dingin.',
        'Uap air melepaskan panas dan berubah menjadi titik-titik air (mengembun).',
      ],
      exampleAnswer: 'Proses mengembun (gas menjadi cair)',
    },
  ],
  'sd-5': [
    {
      subjectId: 'matematika',
      title: 'Operasi Pecahan & Volume Kubus-Balok',
      summary: 'Menyamakan penyebut saat menjumlah pecahan dan menghitung V = p × l × t.',
      keyPoints: ['Cari KPK penyebut sebelum menjumlah.', 'Volume balok = panjang × lebar × tinggi.'],
      exampleQuestion: 'Sebuah akuarium balok berukuran 40 cm × 20 cm × 30 cm. Berapa volumenya?',
      exampleSteps: ['Kalikan 40 × 20 = 800 cm².', 'Kalikan 800 × 30 = 24.000 cm³.'],
      exampleAnswer: '24.000 cm³ (24 liter)',
    },
  ],
  'sd-6': [
    {
      subjectId: 'matematika',
      title: 'Keliling & Luas Lingkaran serta Tata Surya',
      summary: 'Menggunakan konstanta π (22/7 atau 3,14) pada bangun datar lingkaran.',
      keyPoints: ['K = 2 × π × r atau π × d.', 'L = π × r × r.'],
      exampleQuestion: 'Hitung luas lingkaran berjari-jari 7 cm (π = 22/7).',
      exampleSteps: ['Masukkan rumus L = (22/7) × 7 × 7.', 'Sederhanakan 7 dengan 7, lalu 22 × 7 = 154.'],
      exampleAnswer: '154 cm²',
    },
  ],
  'smp-7': [
    {
      subjectId: 'matematika',
      title: 'Aljabar Dasar & Persamaan Linear Satu Variabel',
      summary: 'Memahami suku sejenis, koefisien, konstanta, dan menyelesaikan bentuk ax + b = c.',
      keyPoints: ['Kelompokkan suku dengan variabel yang sama.', 'Operasi seimbang pada kedua ruas.'],
      exampleQuestion: 'Tentukan nilai x jika 3x + 5 = 20.',
      exampleSteps: ['Kurangi kedua ruas dengan 5: 3x = 15.', 'Bagi kedua ruas dengan 3: x = 5.'],
      exampleAnswer: 'x = 5',
    },
  ],
  'smp-8': [
    {
      subjectId: 'matematika',
      title: 'Teorema Pythagoras pada Segitiga Siku-Siku',
      summary: 'Kuadrat sisi miring sama dengan jumlah kuadrat dua sisi penyikunya (c² = a² + b²).',
      keyPoints: ['Tripel populer: (3,4,5), (5,12,13), (8,15,17).'],
      exampleQuestion: 'Segitiga siku-siku memiliki alas 6 cm dan tinggi 8 cm. Berapa sisi miringnya?',
      exampleSteps: ['Hitung c² = 6² + 8² = 36 + 64 = 100.', 'Akar kuadrat dari 100 adalah 10.'],
      exampleAnswer: '10 cm',
    },
  ],
  'smp-9': [
    {
      subjectId: 'matematika',
      title: 'Persamaan Kuadrat & Transformasi Geometri',
      summary: 'Menentukan akar persamaan ax² + bx + c = 0 melalui pemfaktoran dan rumus kuadrat.',
      keyPoints: ['Jika x² - 5x + 6 = 0, cari dua bilangan berjumlah -5 dan berkalikan 6.'],
      exampleQuestion: 'Tentukan himpunan penyelesaian x² - 5x + 6 = 0.',
      exampleSteps: ['Faktorkan menjadi (x - 2)(x - 3) = 0.', 'Didapat x = 2 atau x = 3.'],
      exampleAnswer: '{2, 3}',
    },
  ],
  'sma-10': [
    {
      subjectId: 'matematika',
      title: 'Eksponen, Logaritma & Fungsi Kuadrat',
      summary: 'Menerapkan sifat pangkat a^m · a^n = a^(m+n) dan konversi logaritma.',
      keyPoints: ['a^log b = c setara dengan a^c = b.', 'Sederhanakan basis terlebih dahulu.'],
      exampleQuestion: 'Tentukan nilai dari ²log 32 + ³log 27.',
      exampleSteps: ['2^5 = 32 maka ²log 32 = 5.', '3^3 = 27 maka ³log 27 = 3.', 'Jumlahkan: 5 + 3 = 8.'],
      exampleAnswer: '8',
    },
  ],
  'sma-11': [
    {
      subjectId: 'matematika',
      title: 'Matriks, Determinan & Turunan Fungsi Aljabar',
      summary: 'Operasi baris matriks 2×2 dan gradien garis singgung kurva.',
      keyPoints: ['Det([[a,b],[c,d]]) = ad - bc.', 'Turunan ax^n adalah a·n·x^(n-1).'],
      exampleQuestion: 'Tentukan determinan matriks A = [[4, 3], [2, 5]].',
      exampleSteps: ['Hitung (4 × 5) - (3 × 2) = 20 - 6.'],
      exampleAnswer: '14',
    },
  ],
  'sma-12': [
    {
      subjectId: 'matematika',
      title: 'Integral Tentu & Peluang Kejadian Majemuk',
      summary: 'Menghitung luas daerah di bawah kurva dan kombinasi peluang.',
      keyPoints: ['∫ ax^n dx = (a/(n+1)) x^(n+1) + C.'],
      exampleQuestion: 'Hitung hasil integral tentu ∫₀² 3x² dx.',
      exampleSteps: ['Antiturunan 3x² adalah x³.', 'Substitusi batas: 2³ - 0³ = 8.'],
      exampleAnswer: '8',
    },
  ],
};

function buildSmp8Chapters(): AcademyChapter[] {
  return SMP8_MODULES.map((subj: SubjectConfig) => {
    const topics: AcademyTopic[] = subj.kisiKisi.map((kisi, idx) => {
      const sampleQ =
        subj.questions[idx * 3] ||
        subj.questions.find((q) =>
          q.topic.toLowerCase().includes(kisi.topic.toLowerCase().split(' ')[0]),
        ) ||
        subj.questions[idx % subj.questions.length];

      const keyPoints = [
        kisi.summary,
        sampleQ?.hint || `Pahami konsep inti pada ${kisi.topic}.`,
        `Latihan terarah untuk ${kisi.questionRange} tingkat Provinsi.`,
      ];

      const steps =
        sampleQ?.steps && sampleQ.steps.length > 0
          ? sampleQ.steps
          : [
              sampleQ?.hint || 'Identifikasi besaran dan konsep utama dari soal.',
              sampleQ?.explanation || kisi.summary,
            ];

      return {
        id: `acad-smp-8-${subj.id}-${kisi.code.toLowerCase()}`,
        subjectId: subj.id,
        gradeId: 'smp-8',
        chapterCode: kisi.code,
        title: kisi.topic,
        summary: kisi.summary,
        keyPoints,
        workedExample: {
          question: sampleQ?.prompt || `Contoh soal ${kisi.topic}`,
          solutionSteps: steps,
          answer: extractAnswerFromQuestion(sampleQ),
        },
        visualAid: sampleQ?.visualAid,
        estimatedMinutes: 5,
      };
    });

    return {
      id: `chap-smp-8-${subj.id}`,
      subjectId: subj.id,
      gradeId: 'smp-8',
      code: subj.shortTitle,
      title: subj.title,
      description: subj.subtitle,
      topics,
    };
  });
}

const GRADE4_CHAPTERS_CACHE = buildGrade4Chapters();
const GRADE8_SMP_CHAPTERS_CACHE = buildSmp8Chapters();

export function getAcademyChaptersForGrade(
  gradeId: string,
  cms?: CmsStore | null,
): AcademyChapter[] {
  const baseChapters: AcademyChapter[] =
    gradeId === 'sd-4'
      ? GRADE4_CHAPTERS_CACHE
      : gradeId === 'smp-8'
        ? GRADE8_SMP_CHAPTERS_CACHE
        : (PREVIEW_MODULES_BY_GRADE[gradeId] || []).map((mod, idx) => ({
          id: `chap-${gradeId}-${mod.subjectId}-${idx}`,
          subjectId: mod.subjectId,
          gradeId,
          code: `MODUL ${idx + 1}`,
          title: mod.title,
          description: mod.summary,
          topics: [
            {
              id: `acad-${gradeId}-${mod.subjectId}-${idx}`,
              subjectId: mod.subjectId,
              gradeId,
              chapterCode: `M${idx + 1}`,
              title: mod.title,
              summary: mod.summary,
              keyPoints: mod.keyPoints,
              workedExample: {
                question: mod.exampleQuestion,
                solutionSteps: mod.exampleSteps,
                answer: mod.exampleAnswer,
              },
              estimatedMinutes: 5,
            },
          ],
        }));

  if (!cms || !Array.isArray(cms.chapters)) return baseChapters;

  const customPublished = cms.chapters
    .filter((c) => c.gradeId === gradeId && c.status === 'published')
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  if (customPublished.length === 0) return baseChapters;

  const extraChapters: AcademyChapter[] = customPublished.map((c, idx) => {
    const validSubject = (ALL_SUBJECTS.find((s) => s.id === c.subjectId)?.id || 'matematika') as SubjectId;
    return {
      id: `cms-chap-${c.id}`,
      subjectId: validSubject,
      gradeId,
      code: `CMS-${c.order ?? idx + 1}`,
      title: c.title,
      description: c.summary,
      topics: [
        {
          id: `cms-topic-${c.id}`,
          subjectId: validSubject,
          gradeId,
          chapterCode: c.subChapterTitle?.trim() || `MOD-${c.order ?? idx + 1}`,
          title: c.topicTitle?.trim() || c.title,
          summary: c.summary,
          keyPoints: c.keyPoints.length > 0 ? c.keyPoints : [c.summary],
          workedExample: {
            question: c.exampleQuestion || `Latihan konsep ${c.title}`,
            solutionSteps:
              c.exampleSteps.length > 0 ? c.exampleSteps : [c.summary],
            answer: c.exampleAnswer || 'Sesuai pembahasan guru.',
          },
          ...(c.mediaUrl ? { mediaUrl: c.mediaUrl } : {}),
          ...(c.mediaCaption ? { mediaCaption: c.mediaCaption } : {}),
          ...(c.linkedPackageId ? { linkedPackageId: c.linkedPackageId } : {}),
          estimatedMinutes: 5,
        },
      ],
    };
  });

  return [...baseChapters, ...extraChapters];
}

export function getTotalAcademyTopicsCount(gradeId: string = 'sd-4'): number {
  return getAcademyChaptersForGrade(gradeId).reduce((sum, ch) => sum + ch.topics.length, 0);
}

export function listAllSupportedGrades() {
  return ACADEMIC_GRADES;
}

function normalizeMatchTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[^a-z0-9\s]/gi, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
}

export function findAcademyTopicForWeakTopic(
  subjectId: string,
  weakTopicText: string,
  gradeId: string = 'sd-4',
  cms?: CmsStore | null,
): AcademyTopic | null {
  const chapters = getAcademyChaptersForGrade(gradeId, cms);
  const subjectTopics = chapters
    .filter((ch) => ch.subjectId === subjectId)
    .flatMap((ch) => ch.topics);
  const pool = subjectTopics.length > 0 ? subjectTopics : chapters.flatMap((ch) => ch.topics);
  if (pool.length === 0) return null;

  const cleanNeedle = weakTopicText.replace(/\[[^\]]*\]/g, '').trim().toLowerCase();
  if (!cleanNeedle) return pool[0];

  const needleTokens = normalizeMatchTokens(cleanNeedle);
  let bestTopic: AcademyTopic = pool[0];
  let bestScore = -1;

  for (const topic of pool) {
    const titleLower = topic.title.toLowerCase();
    const summaryLower = topic.summary.toLowerCase();
    let score = 0;
    if (titleLower === cleanNeedle) score += 100;
    else if (titleLower.includes(cleanNeedle) || cleanNeedle.includes(titleLower)) score += 45;

    for (const tok of needleTokens) {
      if (titleLower.includes(tok)) score += 12;
      else if (summaryLower.includes(tok)) score += 5;
    }

    if (score > bestScore) {
      bestScore = score;
      bestTopic = topic;
    }
  }

  return bestTopic;
}
