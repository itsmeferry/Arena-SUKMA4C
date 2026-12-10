import type { SubjectConfig, SubjectId } from '../types/quiz';
import { MATEMATIKA_KISI_KISI, MATEMATIKA_QUESTIONS } from './matematika';
import { BAHASA_INDONESIA_KISI_KISI, BAHASA_INDONESIA_QUESTIONS } from './bahasaIndonesia';
import { IPAS_KISI_KISI, IPAS_QUESTIONS } from './ipas';
import { BAHASA_INGGRIS_KISI_KISI, BAHASA_INGGRIS_QUESTIONS } from './bahasaInggris';
import {
  PENDIDIKAN_PANCASILA_KISI_KISI,
  PENDIDIKAN_PANCASILA_QUESTIONS,
} from './pendidikanPancasila';
import { PJOK_KISI_KISI, PJOK_QUESTIONS } from './pjok';
import { SENI_MUSIK_KISI_KISI, SENI_MUSIK_QUESTIONS } from './seniMusik';
import { BAHASA_JAWA_KISI_KISI, BAHASA_JAWA_QUESTIONS } from './bahasaJawa';
import { AKIDAH_AKHLAK_KISI_KISI, AKIDAH_AKHLAK_QUESTIONS } from './akidahAkhlak';
import { FIKIH_KISI_KISI, FIKIH_QUESTIONS } from './fikih';
import { QURAN_HADIS_KISI_KISI, QURAN_HADIS_QUESTIONS } from './quranHadis';
import { BAHASA_ARAB_KISI_KISI, BAHASA_ARAB_QUESTIONS } from './bahasaArab';
import { SKI_KISI_KISI, SKI_QUESTIONS } from './ski';
import { ASWAJA_KISI_KISI, ASWAJA_QUESTIONS } from './aswaja';
import { SMP8_MODULES } from './smp8Science';
import { buildPublicSubjectsForNonCoreGrade } from './publicGradeSubjects';

export const MASCOT_OWL_IMAGE = '/src/assets/images/mascot_owl_hero_1795600924526.jpg';

export const SUBJECTS: SubjectConfig[] = [
  {
    id: 'matematika',
    slug: 'matematika',
    gradeId: 'sd-4',
    category: 'umum',
    title: 'Matematika Kelas 4',
    shortTitle: 'Matematika',
    subtitle: 'Pecahan, Desimal, Bangun Datar, Panjang & Massa',
    sourceLabel: 'Latihan ASAS Matematika · Kelas IV',
    accentHex: '#0284C7',
    accentBgClass: 'bg-sky-600',
    accentTextClass: 'text-sky-700',
    accentBorderClass: 'border-sky-200',
    softBgClass: 'bg-sky-50',
    bannerImage: '/src/assets/images/subject_math_banner_1795600925206.jpg',
    kisiKisi: MATEMATIKA_KISI_KISI,
    questions: MATEMATIKA_QUESTIONS,
  },
  {
    id: 'bahasa-indonesia',
    slug: 'bahasa-indonesia',
    gradeId: 'sd-4',
    category: 'umum',
    title: 'Bahasa Indonesia Kelas 4',
    shortTitle: 'Bahasa Indonesia',
    subtitle: 'Cerita Anak, Transitif/Intransitif, Imbuhan & Denah',
    sourceLabel: 'Latihan SAS Bahasa Indonesia · Kelas IV',
    accentHex: '#D97706',
    accentBgClass: 'bg-amber-600',
    accentTextClass: 'text-amber-700',
    accentBorderClass: 'border-amber-200',
    softBgClass: 'bg-amber-50',
    bannerImage: '/src/assets/images/subject_bindo_banner_1795600924767.jpg',
    kisiKisi: BAHASA_INDONESIA_KISI_KISI,
    questions: BAHASA_INDONESIA_QUESTIONS,
  },
  {
    id: 'ipas',
    slug: 'ipas',
    gradeId: 'sd-4',
    category: 'umum',
    title: 'IPAS Kelas 4',
    shortTitle: 'IPAS',
    subtitle: 'Nilai Uang & Perniagaan, Peta & Pemda, serta Wujud Zat',
    sourceLabel: 'Latihan SAS IPAS · Kelas IV',
    accentHex: '#16A34A',
    accentBgClass: 'bg-green-600',
    accentTextClass: 'text-green-700',
    accentBorderClass: 'border-green-200',
    softBgClass: 'bg-green-50',
    bannerImage: '/src/assets/images/subject_ipa_banner_1795600924736.jpg',
    kisiKisi: IPAS_KISI_KISI,
    questions: IPAS_QUESTIONS,
  },
  {
    id: 'bahasa-inggris',
    slug: 'bahasa-inggris',
    gradeId: 'sd-4',
    category: 'umum',
    title: 'Bahasa Inggris Kelas 4',
    shortTitle: 'Bahasa Inggris',
    subtitle: 'Shapes, Telling Time, Comparative Degree & Do / Does',
    sourceLabel: 'Latihan Bahasa Inggris · Kelas IV',
    accentHex: '#4F46E5',
    accentBgClass: 'bg-indigo-600',
    accentTextClass: 'text-indigo-700',
    accentBorderClass: 'border-indigo-200',
    softBgClass: 'bg-indigo-50',
    bannerImage: '/src/assets/images/subject_bing_banner_1795672998085.jpg',
    kisiKisi: BAHASA_INGGRIS_KISI_KISI,
    questions: BAHASA_INGGRIS_QUESTIONS,
  },
  {
    id: 'pendidikan-pancasila',
    slug: 'pendidikan-pancasila',
    gradeId: 'sd-4',
    category: 'umum',
    title: 'Pendidikan Pancasila Kelas 4',
    shortTitle: 'Pendidikan Pancasila',
    subtitle: 'Lingkungan RT/RW/Kelurahan, Keberagaman Budaya & Gotong Royong',
    sourceLabel: 'Latihan ASAS Pendidikan Pancasila · Kelas IV',
    accentHex: '#E11D48',
    accentBgClass: 'bg-rose-600',
    accentTextClass: 'text-rose-700',
    accentBorderClass: 'border-rose-200',
    softBgClass: 'bg-rose-50',
    bannerImage: '/src/assets/images/subject_pancasila_banner_1795601612727.jpg',
    kisiKisi: PENDIDIKAN_PANCASILA_KISI_KISI,
    questions: PENDIDIKAN_PANCASILA_QUESTIONS,
  },
  {
    id: 'pjok',
    slug: 'pjok',
    gradeId: 'sd-4',
    category: 'umum',
    title: 'PJOK Kelas 4',
    shortTitle: 'PJOK',
    subtitle: 'Gerak Dasar, Permainan Bola & Kasti, Senam Irama & Lantai',
    sourceLabel: 'Latihan SAS PJOK · Kelas IV',
    accentHex: '#059669',
    accentBgClass: 'bg-emerald-600',
    accentTextClass: 'text-emerald-700',
    accentBorderClass: 'border-emerald-200',
    softBgClass: 'bg-emerald-50',
    bannerImage: '/src/assets/images/subject_pjok_banner_1795672998130.jpg',
    kisiKisi: PJOK_KISI_KISI,
    questions: PJOK_QUESTIONS,
  },
  {
    id: 'seni-musik',
    slug: 'seni-musik',
    gradeId: 'sd-4',
    category: 'umum',
    title: 'Seni Musik Kelas 4',
    shortTitle: 'Seni Musik',
    subtitle: 'Alat Musik & Perawatannya, Tangga Nada, Tempo & Dinamika',
    sourceLabel: 'Latihan SAS Seni Musik · Kelas IV',
    accentHex: '#7C3AED',
    accentBgClass: 'bg-violet-600',
    accentTextClass: 'text-violet-700',
    accentBorderClass: 'border-violet-200',
    softBgClass: 'bg-violet-50',
    bannerImage: '/src/assets/images/subject_seni_banner_1795672998698.jpg',
    kisiKisi: SENI_MUSIK_KISI_KISI,
    questions: SENI_MUSIK_QUESTIONS,
  },
  {
    id: 'bahasa-jawa',
    slug: 'bahasa-jawa',
    gradeId: 'sd-4',
    category: 'pai-mulok',
    title: 'Bahasa Jawa Kelas 4',
    shortTitle: 'Bahasa Jawa',
    subtitle: 'Geguritan, Pacelathon Hemat Energi, Crita Rakyat & Narasi-Deskripsi',
    sourceLabel: 'Latihan SAS Bahasa Jawa · Kelas IV',
    accentHex: '#B45309',
    accentBgClass: 'bg-amber-700',
    accentTextClass: 'text-amber-800',
    accentBorderClass: 'border-amber-200',
    softBgClass: 'bg-amber-50',
    bannerImage: '/src/assets/images/subject_bjawa_banner_1795672999141.jpg',
    kisiKisi: BAHASA_JAWA_KISI_KISI,
    questions: BAHASA_JAWA_QUESTIONS,
  },
  {
    id: 'akidah-akhlak',
    slug: 'akidah-akhlak',
    gradeId: 'sd-4',
    category: 'pai-mulok',
    title: 'Akidah Akhlak Kelas 4',
    shortTitle: 'Akidah Akhlak',
    subtitle: 'Kitab Allah, Asmaul Husna Al-Waliy & Al-‘Alim, Amanah & Adab Guru',
    sourceLabel: 'Latihan ASAS Akidah Akhlak · Kelas IV',
    accentHex: '#0D9488',
    accentBgClass: 'bg-teal-600',
    accentTextClass: 'text-teal-700',
    accentBorderClass: 'border-teal-200',
    softBgClass: 'bg-teal-50',
    bannerImage: '/src/assets/images/subject_akidah_banner_1795601612434.jpg',
    kisiKisi: AKIDAH_AKHLAK_KISI_KISI,
    questions: AKIDAH_AKHLAK_QUESTIONS,
  },
  {
    id: 'fikih',
    slug: 'fikih',
    gradeId: 'sd-4',
    category: 'pai-mulok',
    title: 'Fikih Kelas 4',
    shortTitle: 'Fikih',
    subtitle: 'Salat Jamak & Qasar, Salat Orang Sakit & Keringanan Musafir',
    sourceLabel: 'Latihan SAS Fikih · Kelas IV',
    accentHex: '#0891B2',
    accentBgClass: 'bg-cyan-600',
    accentTextClass: 'text-cyan-700',
    accentBorderClass: 'border-cyan-200',
    softBgClass: 'bg-cyan-50',
    bannerImage: '/src/assets/images/subject_fikih_banner_1795672999942.jpg',
    kisiKisi: FIKIH_KISI_KISI,
    questions: FIKIH_QUESTIONS,
  },
  {
    id: 'quran-hadis',
    slug: 'quran-hadis',
    gradeId: 'sd-4',
    category: 'pai-mulok',
    title: 'Al-Qur’an Hadis Kelas 4',
    shortTitle: 'Qur’an Hadis',
    subtitle: 'Al-‘Aṣr, Quraisy, Al-Mā‘ūn, At-Takāṣur, Idzhar-Ikhfa’ & Hadis Takwa',
    sourceLabel: 'Latihan SAS Al-Qur’an Hadis · Kelas IV',
    accentHex: '#047857',
    accentBgClass: 'bg-emerald-700',
    accentTextClass: 'text-emerald-800',
    accentBorderClass: 'border-emerald-200',
    softBgClass: 'bg-emerald-50',
    bannerImage: '/src/assets/images/subject_qh_banner_1795673000024.jpg',
    kisiKisi: QURAN_HADIS_KISI_KISI,
    questions: QURAN_HADIS_QUESTIONS,
  },
  {
    id: 'bahasa-arab',
    slug: 'bahasa-arab',
    gradeId: 'sd-4',
    category: 'pai-mulok',
    title: 'Bahasa Arab Kelas 4',
    shortTitle: 'Bahasa Arab',
    subtitle: 'Al-‘Unwān (Alamat), Al-Mihnah (Profesi) & Amalī (Cita-Cita)',
    sourceLabel: 'Latihan ASAS Bahasa Arab · Kelas IV',
    accentHex: '#EA580C',
    accentBgClass: 'bg-orange-600',
    accentTextClass: 'text-orange-700',
    accentBorderClass: 'border-orange-200',
    softBgClass: 'bg-orange-50',
    bannerImage: '/src/assets/images/subject_ba_banner_1795673001837.jpg',
    kisiKisi: BAHASA_ARAB_KISI_KISI,
    questions: BAHASA_ARAB_QUESTIONS,
  },
  {
    id: 'ski',
    slug: 'ski',
    gradeId: 'sd-4',
    category: 'pai-mulok',
    title: 'SKI Kelas 4',
    shortTitle: 'SKI',
    subtitle: 'Peristiwa & Bukti Kerasulan Nabi Muhammad saw. serta Ketabahan Dakwah',
    sourceLabel: 'Latihan Sumatif SKI · Kelas IV',
    accentHex: '#C2410C',
    accentBgClass: 'bg-orange-700',
    accentTextClass: 'text-orange-800',
    accentBorderClass: 'border-orange-200',
    softBgClass: 'bg-orange-50',
    bannerImage: '/src/assets/images/subject_ski_banner_1795673001284.jpg',
    kisiKisi: SKI_KISI_KISI,
    questions: SKI_QUESTIONS,
  },
  {
    id: 'aswaja',
    slug: 'aswaja',
    gradeId: 'sd-4',
    category: 'pai-mulok',
    title: 'Aswaja Ke-NU-an Kelas 4',
    shortTitle: 'Aswaja',
    subtitle: 'Islam Nusantara & NU, Adab Al-Qur’an & Menghormati Ulama',
    sourceLabel: 'Latihan Sumatif Aswaja · Kelas IV',
    accentHex: '#15803D',
    accentBgClass: 'bg-green-700',
    accentTextClass: 'text-green-800',
    accentBorderClass: 'border-green-200',
    softBgClass: 'bg-green-50',
    bannerImage: '/src/assets/images/subject_aswaja_banner_1795673002213.jpg',
    kisiKisi: ASWAJA_KISI_KISI,
    questions: ASWAJA_QUESTIONS,
  },
];

export const SD4_SUBJECTS: SubjectConfig[] = SUBJECTS;
export { SMP8_MODULES };
export const SMP8_SUBJECTS: SubjectConfig[] = SMP8_MODULES;
export const ALL_SUBJECTS: SubjectConfig[] = [...SD4_SUBJECTS, ...SMP8_SUBJECTS];

export function isSmpGrade(gradeId?: string | null): boolean {
  const lower = String(gradeId || '').toLowerCase();
  return lower.startsWith('smp') || lower.startsWith('sma');
}

export function getSubjectsForGrade(gradeId?: string | null): SubjectConfig[] {
  const lower = String(gradeId || 'sd-4').toLowerCase().trim();
  if (!lower || lower === 'sd-4') return SD4_SUBJECTS;
  if (lower === 'smp-8') return SMP8_SUBJECTS;
  return buildPublicSubjectsForNonCoreGrade(lower);
}

export function getSubjectById(
  id: string | null | undefined,
  gradeId?: string | null,
): SubjectConfig | undefined {
  if (!id) return undefined;
  const normalized = id.toLowerCase().trim();
  if (gradeId && gradeId !== 'sd-4' && gradeId !== 'smp-8') {
    const gradeMatch = buildPublicSubjectsForNonCoreGrade(gradeId).find(
      (s) => s.id === normalized || s.slug === normalized,
    );
    if (gradeMatch) return gradeMatch;
  }
  return ALL_SUBJECTS.find(
    (s) => s.id === normalized || s.slug === normalized,
  );
}

export function getSubjectShareUrl(subjectId: SubjectId): string {
  if (typeof window === 'undefined') return `/${subjectId}`;
  return `${window.location.origin}/${subjectId}`;
}
