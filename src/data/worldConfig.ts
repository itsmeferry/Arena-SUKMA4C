import type { AcademicGrade, EducationLevelId, WorldZoneConfig } from '../types/platform';
import type { SubjectId } from '../types/quiz';

export const BRAND_IDENTITY = {
  name: 'PINTARVERSE',
  concept: 'DUNIA BELAJAR, ARENA JUARA',
  taglineEn: 'LEARN. PLAY. EXPLORE. ACHIEVE.',
  taglineId: 'Belajar Lebih Seru, Raih Prestasi Lebih Tinggi!',
} as const;

export const SMP_BRAND_IDENTITY = {
  name: 'PINTARVERSE SAINS',
  concept: 'OSN IPA SMP · LEARNING ADVENTURE',
  taglineEn: 'LEARN. EXPLORE. DISCOVER. ACHIEVE.',
  taglineId: 'Eksplorasi Sains Tingkat Provinsi dengan Video Penjelasan 3D!',
} as const;

export const SMA_BRAND_IDENTITY = {
  name: 'PINTARVERSE SMA',
  concept: 'SMA / MA · LEARNING ADVENTURE',
  taglineEn: 'LEARN. EXPLORE. EXCEL. ACHIEVE.',
  taglineId: 'Eksplorasi Konsep SMA, Latihan SNBT & Duel Mabar Pintar!',
} as const;

export function getBrandIdentityForGrade(gradeId?: string | null) {
  const lower = String(gradeId || '').toLowerCase();
  if (lower.startsWith('sma')) return SMA_BRAND_IDENTITY;
  if (lower.startsWith('smp')) return SMP_BRAND_IDENTITY;
  return BRAND_IDENTITY;
}

export const SMP_WORLD_ZONES: WorldZoneConfig[] = [
  {
    id: 'smp-bio-sel',
    title: 'BioCell Sanctuary',
    subtitle: 'Pulau Fisiologi Sel, Daun & Genetika',
    description:
      'Jelajahi penampang jaringan daun palisade, osmosis sel, termoregulasi kulit, hingga persilangan dihibrid.',
    accentHex: '#059669',
    secondaryHex: '#047857',
    badgeClass: 'bg-emerald-600 text-white',
    position: [-5.2, 0.35, -3.2],
    subjectIds: ['smp8-biologi-sel'],
    iconName: 'atom',
  },
  {
    id: 'smp-biotech-lab',
    title: 'DNA & Eco Genome',
    subtitle: 'Pulau Klasifikasi, DNA & Bioteknologi',
    description:
      'Pelajari PCR leukosit, forensik odontologi, tanaman transgenik GMO, serta klasifikasi Pteridophyta.',
    accentHex: '#0284C7',
    secondaryHex: '#0369A1',
    badgeClass: 'bg-sky-600 text-white',
    position: [5.2, 0.35, -3.0],
    subjectIds: ['smp8-ekologi-biotek'],
    iconName: 'book',
  },
  {
    id: 'smp-mechanics-tower',
    title: 'Mechanics & Hydro Peak',
    subtitle: 'Menara Mekanika, Fluida & Asas Black',
    description:
      'Kuasai grafik v–t, Hukum Pascal dongkrak hidrolik, bandul, bidang miring, hingga kalorimetri es.',
    accentHex: '#7C3AED',
    secondaryHex: '#5B21B6',
    badgeClass: 'bg-violet-600 text-white',
    position: [-4.6, 0.3, 3.6],
    subjectIds: ['smp8-mekanika-fluida'],
    iconName: 'calculator',
  },
  {
    id: 'smp-optics-cosmos',
    title: 'Optics & Cosmos Spire',
    subtitle: 'Observatorium Optik, Faraday & Antariksa',
    description:
      'Pecahkan kasus cermin cekung, lup, induksi elektromagnetik, rotasi Bumi, dan gerak parabola.',
    accentHex: '#0F766E',
    secondaryHex: '#115E59',
    badgeClass: 'bg-teal-600 text-white',
    position: [4.8, 0.4, 3.4],
    subjectIds: ['smp8-listrik-optik-antariksa'],
    iconName: 'trophy',
  },
  {
    id: 'exam-citadel',
    title: 'Science Duel Citadel',
    subtitle: 'Benteng OSN IPA SMP & Simulasi Berwaktu',
    description:
      'Uji kemampuan 4 modul OSN IPA Tingkat Provinsi berurutan lengkap dengan Video Penjelasan 3D interaktif!',
    accentHex: '#1E293B',
    secondaryHex: '#0F766E',
    badgeClass: 'bg-slate-800 text-white',
    position: [0.0, 0.65, 4.6],
    subjectIds: [
      'smp8-biologi-sel',
      'smp8-ekologi-biotek',
      'smp8-mekanika-fluida',
      'smp8-listrik-optik-antariksa',
    ],
    iconName: 'castle',
  },
];

export const SUKMA_WORLD_ZONES: WorldZoneConfig[] = [
  {
    id: 'math-kingdom',
    title: 'Math Kingdom',
    subtitle: 'Kerajaan Angka, Pengukuran & Geometri',
    description:
      'Jelajahi menara pecahan, penggaris kristal, keliling bangun datar, dan teka-teki logika angka.',
    accentHex: '#2787F5',
    secondaryHex: '#1554B8',
    badgeClass: 'bg-sky-600 text-white',
    position: [-5.4, 0.2, -3.2],
    subjectIds: ['matematika'],
    iconName: 'calculator',
  },
  {
    id: 'literacy-forest',
    title: 'Literacy Forest',
    subtitle: 'Hutan Bahasa, Cerita & Aksara',
    description:
      'Kuasai pemahaman teks, kalimat efektif, dialog Bahasa Inggris, Unggah-ungguh Jawa, dan kosakata Bahasa Arab.',
    accentHex: '#39C77A',
    secondaryHex: '#047857',
    badgeClass: 'bg-emerald-600 text-white',
    position: [0.0, 0.4, -5.2],
    subjectIds: ['bahasa-indonesia', 'bahasa-inggris', 'bahasa-jawa', 'bahasa-arab'],
    iconName: 'book',
  },
  {
    id: 'science-galaxy',
    title: 'Science Galaxy',
    subtitle: 'Galaksi Alam, Energi & Ekosistem',
    description:
      'Observatorium IPAS untuk mengamati bagian tumbuhan, fotosintesis, perubahan wujud benda, dan gaya.',
    accentHex: '#A77BEE',
    secondaryHex: '#6D28D9',
    badgeClass: 'bg-violet-600 text-white',
    position: [5.4, 0.3, -3.0],
    subjectIds: ['ipas'],
    iconName: 'atom',
  },
  {
    id: 'culture-kingdom',
    title: 'Culture Kingdom',
    subtitle: 'Istana Nilai Luhur, Sejarah & Adab',
    description:
      'Pelajari Pancasila, Akidah Akhlak, Fikih, Qur’an Hadis, SKI, dan nilai moderasi Aswaja.',
    accentHex: '#FF8A4C',
    secondaryHex: '#C2410C',
    badgeClass: 'bg-orange-600 text-white',
    position: [-5.0, 0.25, 3.6],
    subjectIds: ['pendidikan-pancasila', 'akidah-akhlak', 'fikih', 'quran-hadis', 'ski', 'aswaja'],
    iconName: 'landmark',
  },
  {
    id: 'skill-arena',
    title: 'Skill Arena',
    subtitle: 'Gelanggang Kebugaran, Gerak & Seni',
    description:
      'Asah ketangkasan gerak PJOK serta harmoni nada, ritme, dan alat musik di Seni Musik.',
    accentHex: '#FFC247',
    secondaryHex: '#B45309',
    badgeClass: 'bg-amber-500 text-slate-950',
    position: [5.0, 0.25, 3.6],
    subjectIds: ['pjok', 'seni-musik'],
    iconName: 'trophy',
  },
  {
    id: 'exam-citadel',
    title: 'Exam Citadel',
    subtitle: 'Benteng Simulasi Ujian & Event Minggu',
    description:
      'Uji ketangguhanmu lewat Mode Latihan, Tantangan Pos, Simulasi Ujian Timer, & Event Spesial Minggu!',
    accentHex: '#263858',
    secondaryHex: '#1554B8',
    badgeClass: 'bg-[#263858] text-white',
    position: [0.0, 0.65, 4.6],
    subjectIds: ['matematika', 'ipas', 'bahasa-indonesia'],
    iconName: 'castle',
  },
];

export const EDUCATION_LEVEL_META: Record<
  EducationLevelId,
  { id: EducationLevelId; label: string; fullName: string; badgeClass: string }
> = {
  sd: {
    id: 'sd',
    label: 'SD / MI',
    fullName: 'Sekolah Dasar / Madrasah Ibtidaiyah',
    badgeClass: 'bg-sky-600 text-white',
  },
  smp: {
    id: 'smp',
    label: 'SMP / MTs',
    fullName: 'Sekolah Menengah Pertama / MTs',
    badgeClass: 'bg-violet-600 text-white',
  },
  sma: {
    id: 'sma',
    label: 'SMA / MA',
    fullName: 'Sekolah Menengah Atas / MA',
    badgeClass: 'bg-emerald-600 text-white',
  },
};

export const ACADEMIC_GRADES: AcademicGrade[] = [
  {
    id: 'sd-1',
    educationLevel: 'sd',
    gradeNumber: 1,
    label: 'Kelas 1 SD',
    shortLabel: '1 SD',
    academicYear: '2026/2027',
    isLiveFull: true,
    description: 'Fondasi membaca, berhitung 1–100, dan pengenalan lingkungan.',
  },
  {
    id: 'sd-2',
    educationLevel: 'sd',
    gradeNumber: 2,
    label: 'Kelas 2 SD',
    shortLabel: '2 SD',
    academicYear: '2026/2027',
    isLiveFull: true,
    description: 'Operasi hitung dasar, waktu, satuan panjang, dan cerita pendek.',
  },
  {
    id: 'sd-3',
    educationLevel: 'sd',
    gradeNumber: 3,
    label: 'Kelas 3 SD',
    shortLabel: '3 SD',
    academicYear: '2026/2027',
    isLiveFull: true,
    description: 'Perkalian-pembagian, pecahan sederhana, dan perubahan energi.',
  },
  {
    id: 'sd-4',
    educationLevel: 'sd',
    gradeNumber: 4,
    label: 'Kelas 4 SD',
    shortLabel: '4 SD',
    academicYear: '2026/2027',
    isLiveFull: true,
    description: 'Kurikulum penuh 14 Mata Pelajaran, PintarVerse Academy, Simulasi Ujian & Event Minggu.',
  },
  {
    id: 'sd-5',
    educationLevel: 'sd',
    gradeNumber: 5,
    label: 'Kelas 5 SD',
    shortLabel: '5 SD',
    academicYear: '2026/2027',
    isLiveFull: true,
    description: 'Pecahan desimal, volume bangun ruang, ekosistem, dan persiapan ANBK.',
  },
  {
    id: 'sd-6',
    educationLevel: 'sd',
    gradeNumber: 6,
    label: 'Kelas 6 SD',
    shortLabel: '6 SD',
    academicYear: '2026/2027',
    isLiveFull: true,
    description: 'Bilangan bulat, lingkaran, tata surya, dan pemantapan ujian akhir SD.',
  },
  {
    id: 'smp-7',
    educationLevel: 'smp',
    gradeNumber: 7,
    label: 'Kelas 7 SMP',
    shortLabel: '7 SMP',
    academicYear: '2026/2027',
    isLiveFull: true,
    description: 'Aljabar pemula, himpunan, klasifikasi makhluk hidup, dan teks deskripsi.',
  },
  {
    id: 'smp-8',
    educationLevel: 'smp',
    gradeNumber: 8,
    label: 'Kelas 8 SMP',
    shortLabel: '8 SMP',
    academicYear: '2026/2027',
    isLiveFull: true,
    description: '40 Soal Prediksi OSN IPA SMP Tingkat Provinsi (4 Modul Berurutan), Video Penjelasan 3D Interaktif & Akademi Sains.',
  },
  {
    id: 'smp-9',
    educationLevel: 'smp',
    gradeNumber: 9,
    label: 'Kelas 9 SMP',
    shortLabel: '9 SMP',
    academicYear: '2026/2027',
    isLiveFull: true,
    description: 'Persamaan kuadrat, transformasi geometri, listrik dinamis, dan genetika.',
  },
  {
    id: 'sma-10',
    educationLevel: 'sma',
    gradeNumber: 10,
    label: 'Kelas 10 SMA',
    shortLabel: '10 SMA',
    academicYear: '2026/2027',
    isLiveFull: true,
    description: 'Eksponen, logaritma, vektor, struktur atom, dan teks laporan observasi.',
  },
  {
    id: 'sma-11',
    educationLevel: 'sma',
    gradeNumber: 11,
    label: 'Kelas 11 SMA',
    shortLabel: '11 SMA',
    academicYear: '2026/2027',
    isLiveFull: true,
    description: 'Matriks, polinomial, termodinamika, kesetimbangan kimia, dan biologi sel.',
  },
  {
    id: 'sma-12',
    educationLevel: 'sma',
    gradeNumber: 12,
    label: 'Kelas 12 SMA',
    shortLabel: '12 SMA',
    academicYear: '2026/2027',
    isLiveFull: true,
    description: 'Kalkulus integral, induksi elektromagnetik, dan persiapan SNBT/Ujian Sekolah.',
  },
];

export const DEFAULT_GRADE_ID = 'sd-4';

export function getGradeById(gradeId?: string | null): AcademicGrade {
  return ACADEMIC_GRADES.find((g) => g.id === gradeId) || ACADEMIC_GRADES[3]; // sd-4
}

export function getWorldZonesForGrade(gradeId?: string | null): WorldZoneConfig[] {
  const lower = String(gradeId || '').toLowerCase();
  if (lower.startsWith('smp-8')) return SMP_WORLD_ZONES;
  return SUKMA_WORLD_ZONES;
}

export function getWorldZoneForSubject(subjectId: SubjectId): WorldZoneConfig {
  return (
    SMP_WORLD_ZONES.find(
      (z) => z.id !== 'exam-citadel' && z.subjectIds.includes(subjectId),
    ) ||
    SUKMA_WORLD_ZONES.find(
      (z) => z.id !== 'exam-citadel' && z.subjectIds.includes(subjectId),
    ) ||
    SUKMA_WORLD_ZONES[0]
  );
}
