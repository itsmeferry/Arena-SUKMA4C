import type {
  Avatar3DConfig,
  AvatarPartSlot,
  FrameId,
  ShopItem,
  ShopItemRarity,
  StudentProfile,
} from '../types/quiz';

export const RARITY_META: Record<
  ShopItemRarity,
  {
    label: string;
    scaleLabel: string;
    vfxScale: number;
    badgeClass: string;
    borderAccent: string;
  }
> = {
  common: {
    label: 'Biasa',
    scaleLabel: 'Dasar',
    vfxScale: 0,
    badgeClass: 'bg-slate-100 text-slate-700 border border-slate-200',
    borderAccent: 'border-slate-200',
  },
  special: {
    label: 'Spesial',
    scaleLabel: 'Efek 32%',
    vfxScale: 0.32,
    badgeClass: 'bg-sky-100 text-sky-900 border border-sky-200',
    borderAccent: 'border-sky-300',
  },
  exclusive: {
    label: 'Eksklusif',
    scaleLabel: 'Efek 55%',
    vfxScale: 0.55,
    badgeClass: 'bg-amber-100 text-amber-900 border border-amber-300',
    borderAccent: 'border-amber-400',
  },
  rare: {
    label: 'Langka',
    scaleLabel: 'Efek 100%',
    vfxScale: 1,
    badgeClass: 'bg-rose-600 text-white border border-rose-700',
    borderAccent: 'border-rose-500',
  },
};

export function getItemRarity(item: Pick<ShopItem, 'rarity' | 'exclusive' | 'price'>): ShopItemRarity {
  if (item.rarity) return item.rarity;
  if (item.price >= 1500) return 'rare';
  if (item.exclusive || item.price >= 1000) return 'exclusive';
  if (item.price >= 500) return 'special';
  return 'common';
}

export const DEFAULT_AVATAR_3D: Avatar3DConfig = {
  skinTone: 'tone_warm',
  hairOrHat: 'hair_spiky',
  glasses: 'glasses_none',
  face: 'face_happy',
  shirt: 'shirt_sky',
  pants: 'pants_navy',
  backItem: 'back_none',
  background: 'bg_sky_arena',
  pet: 'pet_none',
  equippedEmote: 'idle',
};

export interface BackgroundThemeMeta {
  id: string;
  label: string;
  topHex: string;
  bottomHex: string;
  spotlightHex: string;
  rimHex: string;
  isDarkScene: boolean;
  stars?: boolean;
  motif?: 'plain' | 'studio' | 'park' | 'aurora' | 'galaxy' | 'podium' | 'dragon_lair';
}

export const BACKGROUND_THEMES: Record<string, BackgroundThemeMeta> = {
  bg_sky_arena: {
    id: 'bg_sky_arena',
    label: 'Langit Cerah',
    topHex: '#E0F2FE',
    bottomHex: '#F8FAFC',
    spotlightHex: '#FFFFFF',
    rimHex: '#38BDF8',
    isDarkScene: false,
    motif: 'plain',
  },
  bg_mint_class: {
    id: 'bg_mint_class',
    label: 'Kelas Segar',
    topHex: '#D1FAE5',
    bottomHex: '#F0FDF4',
    spotlightHex: '#ECFDF5',
    rimHex: '#10B981',
    isDarkScene: false,
    motif: 'plain',
  },
  bg_sunset_warm: {
    id: 'bg_sunset_warm',
    label: 'Senja Hangat',
    topHex: '#FDE68A',
    bottomHex: '#FFEDD5',
    spotlightHex: '#FFFBEB',
    rimHex: '#F59E0B',
    isDarkScene: false,
    motif: 'plain',
  },
  bg_night_stars: {
    id: 'bg_night_stars',
    label: 'Malam Bintang',
    topHex: '#0F172A',
    bottomHex: '#1E1B4B',
    spotlightHex: '#38BDF8',
    rimHex: '#818CF8',
    isDarkScene: true,
    stars: true,
    motif: 'plain',
  },
  bg_sukma_blue: {
    id: 'bg_sukma_blue',
    label: 'Studio Foto Biru SUKMA',
    topHex: '#0B5ED7',
    bottomHex: '#083D9B',
    spotlightHex: '#60A5FA',
    rimHex: '#93C5FD',
    isDarkScene: true,
    motif: 'studio',
  },
  bg_sukma_park: {
    id: 'bg_sukma_park',
    label: 'Taman Sekolah SUKMA',
    topHex: '#7DD3FC',
    bottomHex: '#BBF7D0',
    spotlightHex: '#FEF08A',
    rimHex: '#22C55E',
    isDarkScene: false,
    motif: 'park',
  },
  bg_aurora_magic: {
    id: 'bg_aurora_magic',
    label: 'Langit Aurora Ajaib',
    topHex: '#064E3B',
    bottomHex: '#1E1B4B',
    spotlightHex: '#34D399',
    rimHex: '#2DD4BF',
    isDarkScene: true,
    stars: true,
    motif: 'aurora',
  },
  bg_galaxy_stars: {
    id: 'bg_galaxy_stars',
    label: 'Galaksi Bintang Juara',
    topHex: '#2E1065',
    bottomHex: '#0F172A',
    spotlightHex: '#C084FC',
    rimHex: '#E879F9',
    isDarkScene: true,
    stars: true,
    motif: 'galaxy',
  },
  bg_gold_podium: {
    id: 'bg_gold_podium',
    label: 'Panggung Emas SUKMA',
    topHex: '#78350F',
    bottomHex: '#1E293B',
    spotlightHex: '#FDE047',
    rimHex: '#FBBF24',
    isDarkScene: true,
    stars: true,
    motif: 'podium',
  },
  bg_dragon_lair: {
    id: 'bg_dragon_lair',
    label: 'Sarang Naga Vulkanik',
    topHex: '#450A0A',
    bottomHex: '#0F0714',
    spotlightHex: '#FB923C',
    rimHex: '#EF4444',
    isDarkScene: true,
    stars: true,
    motif: 'dragon_lair',
  },
  bg_palace_garden: {
    id: 'bg_palace_garden',
    label: 'Taman Istana Minggu Berkah',
    topHex: '#1E3A8A',
    bottomHex: '#0F172A',
    spotlightHex: '#FDE047',
    rimHex: '#FBBF24',
    isDarkScene: true,
    stars: true,
    motif: 'park',
  },
};

export interface PetMeta {
  id: string;
  name: string;
  shortLabel: string;
  subjectLabel: string;
  badgeHex: string;
  accentHex: string;
  exclusive?: boolean;
  effectLabel: string;
}

export const PET_META: Record<string, PetMeta> = {
  pet_dragon_fire: {
    id: 'pet_dragon_fire',
    name: 'Naga Api Legendaris',
    shortLabel: 'Naga Api',
    subjectLabel: 'Eksklusif Sang Juara',
    badgeHex: '#DC2626',
    accentHex: '#F59E0B',
    exclusive: true,
    effectLabel: 'Terbang Mengitari & Semburan Api 3D',
  },
  pet_dove_indo: {
    id: 'pet_dove_indo',
    name: 'Merpati Pustaka',
    shortLabel: 'Merpati',
    subjectLabel: 'Bahasa Indonesia',
    badgeHex: '#0284C7',
    accentHex: '#38BDF8',
    effectLabel: 'Membawa Gulungan Cerita Emas',
  },
  pet_owl_math: {
    id: 'pet_owl_math',
    name: 'Burung Hantu Kalkulator',
    shortLabel: 'Hantu Math',
    subjectLabel: 'Matematika',
    badgeHex: '#4F46E5',
    accentHex: '#818CF8',
    effectLabel: 'Kacamata Cendekia & Topi Toga',
  },
  pet_chameleon_ipas: {
    id: 'pet_chameleon_ipas',
    name: 'Bunglon Sains',
    shortLabel: 'Bunglon IPAS',
    subjectLabel: 'IPAS',
    badgeHex: '#059669',
    accentHex: '#34D399',
    effectLabel: 'Daun Tropis & Kristal Eksperimen',
  },
  pet_fox_eng: {
    id: 'pet_fox_eng',
    name: 'Rubah Cendekia',
    shortLabel: 'Rubah Eng',
    subjectLabel: 'Bahasa Inggris',
    badgeHex: '#EA580C',
    accentHex: '#FBBF24',
    effectLabel: 'Syal Oxford & Topi Detektif',
  },
  pet_canary_music: {
    id: 'pet_canary_music',
    name: 'Kenari Harmoni',
    shortLabel: 'Kenari Nada',
    subjectLabel: 'Seni Musik',
    badgeHex: '#DB2777',
    accentHex: '#F472B6',
    effectLabel: 'Melayang Membawa Not Balok Emas',
  },
  pet_cheetah_pjok: {
    id: 'pet_cheetah_pjok',
    name: 'Citah Lari',
    shortLabel: 'Citah PJOK',
    subjectLabel: 'PJOK',
    badgeHex: '#CA8A04',
    accentHex: '#FACC15',
    effectLabel: 'Ikat Kepala Sporty & Peluit Juara',
  },
  pet_deer_jawa: {
    id: 'pet_deer_jawa',
    name: 'Kancil Aksara',
    shortLabel: 'Kancil Jawa',
    subjectLabel: 'Bahasa Jawa',
    badgeHex: '#92400E',
    accentHex: '#D97706',
    effectLabel: 'Blangkon Mungil & Selendang Batik',
  },
  pet_garuda_pkn: {
    id: 'pet_garuda_pkn',
    name: 'Garuda Cilik',
    shortLabel: 'Garuda PKN',
    subjectLabel: 'Pendidikan Pancasila',
    badgeHex: '#B91C1C',
    accentHex: '#FBBF24',
    effectLabel: 'Sayap Emas & Perisai Bintang',
  },
  pet_camel_pai: {
    id: 'pet_camel_pai',
    name: 'Unta Gurun Hikmah',
    shortLabel: 'Unta Hikmah',
    subjectLabel: 'PAI & Bahasa Arab',
    badgeHex: '#047857',
    accentHex: '#FDE047',
    effectLabel: 'Pelana Lentera Zamrud & Bulan Sabit',
  },
  pet_golden_lion: {
    id: 'pet_golden_lion',
    name: 'Singa Emas Minggu Berkah',
    shortLabel: 'Singa Emas',
    subjectLabel: 'Hadiah Khusus Minggu',
    badgeHex: '#D97706',
    accentHex: '#FDE047',
    exclusive: true,
    effectLabel: 'Surai Emas Berkilau & Aura Singa Juara',
  },
  pet_phoenix_prism: {
    id: 'pet_phoenix_prism',
    name: 'Phoenix Air Prisma Misteri',
    shortLabel: 'Phoenix Air',
    subjectLabel: 'Mystery Drop Jum’at',
    badgeHex: '#0284C7',
    accentHex: '#38BDF8',
    exclusive: true,
    effectLabel: 'Sayap Gelombang Air & Riak Ombak 3D',
  },
};

export const SHIRT_EFFECT_META: Record<
  string,
  { name: string; description: string; badgeHex: string }
> = {
  shirt_sukma_hijau: {
    name: 'Efek Daun Zamrud Berkilau',
    description: 'Daun zamrud & bintang emas mengorbit ceria di sekitar Avatar 3D',
    badgeHex: '#16A34A',
  },
  shirt_sukma_oranye: {
    name: 'Efek Kunang-Kunang Mentari Rabu',
    description: 'Cahaya kunang-kunang senja & cincin mentari hangat mengelilingi karakter',
    badgeHex: '#EA580C',
  },
  shirt_sukma_batik: {
    name: 'Efek Kembang Api Batik Nusantara',
    description: 'Bintang kristal warna-warni berputar meriah mengelilingi Avatar 3D',
    badgeHex: '#0284C7',
  },
  shirt_sukma_pink: {
    name: 'Efek Kelopak Sakura Bersinar',
    description: 'Kelopak bunga sakura merah muda melayang lembut mengelilingi karakter',
    badgeHex: '#DB2777',
  },
  shirt_sukma_pramuka: {
    name: 'Efek Api Unggun & Bintang Pandu',
    description: 'Percikan bara api unggun & bintang kompas berputar di sekitar Avatar 3D',
    badgeHex: '#92400E',
  },
};

export const SKIN_TONE_OPTIONS: { id: string; label: string; hex: string }[] = [
  { id: 'tone_warm', label: 'Kuning Langsat', hex: '#F6C89F' },
  { id: 'tone_fair', label: 'Cerah', hex: '#FBE0C8' },
  { id: 'tone_tan', label: 'Sawo Matang', hex: '#D89E6E' },
  { id: 'tone_caramel', label: 'Karamel', hex: '#B47449' },
  { id: 'tone_mint_bot', label: 'Bloxy Cyan', hex: '#67E8F9' },
];

export const FEMALE_HAIR_AND_HAT_IDS = new Set([
  'hair_ponytail',
  'hair_long_wavy',
  'hair_twin_tails',
  'hair_hijab_modern',
  'hat_ribbon_bow',
  'hat_tiara_princess',
]);

export function isFemaleSkinTone(skinTone?: string | null): boolean {
  return String(skinTone || '').endsWith('_f');
}

export function stripSkinToneGender(skinTone?: string | null): string {
  const clean = String(skinTone || 'tone_warm').replace(/_f$/, '');
  return SKIN_TONE_OPTIONS.some((t) => t.id === clean) ? clean : 'tone_warm';
}

export function withSkinToneGender(skinTone: string | undefined | null, female: boolean): string {
  const base = stripSkinToneGender(skinTone);
  return female ? `${base}_f` : base;
}

export function isFemaleAvatarConfig(
  cfg?: Pick<Avatar3DConfig, 'skinTone' | 'hairOrHat' | 'face' | 'shirt' | 'pants'> | null,
): boolean {
  if (!cfg) return false;
  if (isFemaleSkinTone(cfg.skinTone)) return true;
  if (FEMALE_HAIR_AND_HAT_IDS.has(cfg.hairOrHat || '')) return true;
  if (String(cfg.face || '').startsWith('face_girl_')) return true;
  if (
    String(cfg.shirt || '').startsWith('shirt_girl_') ||
    cfg.shirt === 'shirt_sakura_dress' ||
    cfg.shirt === 'shirt_princess_royal'
  ) {
    return true;
  }
  if (String(cfg.pants || '').startsWith('pants_skirt_')) return true;
  return false;
}

export const FREE_AVATAR_OPTIONS: Record<
  AvatarPartSlot,
  { value: string; label: string; hex?: string }[]
> = {
  skinTone: [
    ...SKIN_TONE_OPTIONS.map((s) => ({ value: s.id, label: s.label, hex: s.hex })),
    ...SKIN_TONE_OPTIONS.map((s) => ({ value: `${s.id}_f`, label: `${s.label} (Putri)`, hex: s.hex })),
  ],
  hairOrHat: [
    { value: 'hair_spiky', label: 'Rambut Pahlawan (Leon)', hex: '#3B281B' },
    { value: 'hair_ponytail', label: 'Kuncir Tinggi (Claire)', hex: '#5C3A21' },
    { value: 'hair_long_wavy', label: 'Rambut Panjang Wavy', hex: '#4A2C1D' },
    { value: 'hair_twin_tails', label: 'Kuncir Dua Lucu', hex: '#1E293B' },
    { value: 'hair_hijab_modern', label: 'Hijab Modern Rapi', hex: '#0284C7' },
    { value: 'hair_bob', label: 'Rambut Bob Rapi', hex: '#5C3A21' },
    { value: 'hair_curly', label: 'Rambut Keriting Lucu', hex: '#3B2314' },
    { value: 'hat_none', label: 'Polos', hex: '#CBD5E1' },
  ],
  glasses: [{ value: 'glasses_none', label: 'Tanpa Kacamata', hex: '#94A3B8' }],
  face: [
    { value: 'face_happy', label: 'Senyum Ceria', hex: '#F59E0B' },
    { value: 'face_girl_sweet', label: 'Putri Manis Bulu Mata', hex: '#F43F5E' },
    { value: 'face_girl_wink', label: 'Putri Kedip Ceria', hex: '#EC4899' },
    { value: 'face_girl_cool', label: 'Putri Berani Fokus', hex: '#0284C7' },
    { value: 'face_wink', label: 'Kedip Lucu', hex: '#0EA5E9' },
    { value: 'face_smile_blush', label: 'Senyum Manis', hex: '#FB7185' },
  ],
  shirt: [
    { value: 'shirt_sky', label: 'Kaos Biru Langit', hex: '#0284C7' },
    { value: 'shirt_emerald', label: 'Kaos Hijau Zamrud', hex: '#059669' },
    { value: 'shirt_amber', label: 'Kaos Kuning Juara', hex: '#D97706' },
    { value: 'shirt_rose', label: 'Kaos Merah Ceria', hex: '#E11D48' },
    { value: 'shirt_girl_jacket', label: 'Jaket Merah Petualang', hex: '#B91C1C' },
    { value: 'shirt_girl_pastel', label: 'Kardigan Pastel Manis', hex: '#EC4899' },
  ],
  pants: [
    { value: 'pants_navy', label: 'Celana Navy', hex: '#1E293B' },
    { value: 'pants_denim', label: 'Celana Jeans Biru', hex: '#2563EB' },
    { value: 'pants_charcoal', label: 'Celana Abu Gelap', hex: '#334155' },
    { value: 'pants_emerald', label: 'Celana Hijau Rimba', hex: '#065F46' },
    { value: 'pants_skirt_denim', label: 'Rok Jeans & Sepatu Boot', hex: '#2563EB' },
    { value: 'pants_skirt_pleated', label: 'Rok Lipit Sekolah', hex: '#1E3A8A' },
    { value: 'pants_skirt_pink', label: 'Rok Pastel Manis', hex: '#DB2777' },
    { value: 'pants_skirt_sukma', label: 'Rok Panjang SUKMA', hex: '#166534' },
    { value: 'pants_sukma_hijau', label: 'Hijau SUKMA', hex: '#166534' },
    { value: 'pants_sukma_oranye', label: 'Oranye SUKMA', hex: '#C2410C' },
    { value: 'pants_sukma_putih', label: 'Putih SUKMA', hex: '#F1F5F9' },
    { value: 'pants_sukma_magenta', label: 'Magenta SUKMA', hex: '#9D174D' },
    { value: 'pants_sukma_coklat', label: 'Coklat Pramuka', hex: '#4A2C11' },
  ],
  backItem: [{ value: 'back_none', label: 'Tanpa Item Punggung', hex: '#94A3B8' }],
  background: [
    { value: 'bg_sky_arena', label: 'Langit Cerah', hex: '#BAE6FD' },
    { value: 'bg_mint_class', label: 'Kelas Segar', hex: '#A7F3D0' },
    { value: 'bg_sunset_warm', label: 'Senja Hangat', hex: '#FDE68A' },
    { value: 'bg_night_stars', label: 'Malam Bintang', hex: '#1E1B4B' },
  ],
  pet: [{ value: 'pet_none', label: 'Tanpa Pet', hex: '#94A3B8' }],
  emote: [
    { value: 'idle', label: 'Santai Interaktif', hex: '#64748B' },
    { value: 'wave', label: 'Sapa Ceria', hex: '#0EA5E9' },
    { value: 'dance', label: 'Joget Dasar', hex: '#10B981' },
    { value: 'cheer', label: 'Sorak Juara', hex: '#F59E0B' },
  ],
};

export const EMOTE_META: Record<
  string,
  { id: string; label: string; shortLabel: string; rarity: ShopItemRarity; accentHex: string }
> = {
  idle: { id: 'idle', label: 'Santai Interaktif', shortLabel: 'Santai', rarity: 'common', accentHex: '#64748B' },
  wave: { id: 'wave', label: 'Sapa Ceria', shortLabel: 'Sapa', rarity: 'common', accentHex: '#0284C7' },
  dance: { id: 'dance', label: 'Joget Dasar', shortLabel: 'Joget', rarity: 'common', accentHex: '#059669' },
  cheer: { id: 'cheer', label: 'Sorak Juara', shortLabel: 'Sorak', rarity: 'common', accentHex: '#D97706' },
  emote_kicau_mania: {
    id: 'emote_kicau_mania',
    label: 'Joget Kicau Mania Viral',
    shortLabel: 'Kicau Mania',
    rarity: 'special',
    accentHex: '#0284C7',
  },
  emote_pacu_aura: {
    id: 'emote_pacu_aura',
    label: 'Joget Pacu Jalur Aura',
    shortLabel: 'Pacu Aura',
    rarity: 'special',
    accentHex: '#0D9488',
  },
  emote_jedag_jedug: {
    id: 'emote_jedag_jedug',
    label: 'Joget Jedag-Jedug Eksklusif',
    shortLabel: 'Jedag-Jedug',
    rarity: 'exclusive',
    accentHex: '#D97706',
  },
  emote_viral_hop: {
    id: 'emote_viral_hop',
    label: 'Joget Bintang Super Langka',
    shortLabel: 'Joget Super',
    rarity: 'rare',
    accentHex: '#E11D48',
  },
  emote_samba_juara: {
    id: 'emote_samba_juara',
    label: 'Joget Samba Juara Berkah',
    shortLabel: 'Samba Juara',
    rarity: 'rare',
    accentHex: '#F59E0B',
  },
};

export const SHOP_CATALOG: ShopItem[] = [
  // ==================== 1. TOPI & AKSESORIS KEPALA 3D ====================
  {
    id: 'av_hat_cap',
    slot: 'avatar',
    avatarPart: 'hairOrHat',
    avatarValue: 'hat_cap',
    name: 'Topi Baseball Keren 3D',
    description: 'Topi olahraga biru-merah yang pas dipakai di kepala Avatar 3D kamu.',
    price: 150,
    rarity: 'common',
  },
  {
    id: 'av_hat_cat_ears',
    slot: 'avatar',
    avatarPart: 'hairOrHat',
    avatarValue: 'hat_cat_ears',
    name: 'Bandana Telinga Kucing 3D',
    description: 'Bandana telinga kucing imut warna pastel untuk Avatar 3D.',
    price: 250,
    rarity: 'common',
  },
  {
    id: 'av_hat_headset',
    slot: 'avatar',
    avatarPart: 'hairOrHat',
    avatarValue: 'hat_headset',
    name: 'Headset Gaming Neon 3D',
    description: 'Headset gamer 3D dengan lampu cyan menyala di sisi telinga.',
    price: 400,
    rarity: 'common',
  },
  {
    id: 'av_hat_wizard',
    slot: 'avatar',
    avatarPart: 'hairOrHat',
    avatarValue: 'hat_wizard',
    name: 'Topi Penyihir Bintang 3D',
    description: 'Topi kerucut ungu beraksen pita emas & bintang berputar!',
    price: 700,
    rarity: 'special',
  },
  {
    id: 'av_hat_astro',
    slot: 'avatar',
    avatarPart: 'hairOrHat',
    avatarValue: 'hat_astro',
    name: 'Helm Astronot Visor Kaca 3D',
    description: 'Helm penjelajah antariksa lengkap dengan kaca visor mengkilap.',
    price: 1000,
    rarity: 'exclusive',
    exclusive: true,
  },
  {
    id: 'av_hat_crown',
    slot: 'avatar',
    avatarPart: 'hairOrHat',
    avatarValue: 'hat_crown',
    name: 'Mahkota Raja Kuis 3D',
    description: 'Mahkota emas bertahta permata rubi untuk Avatar 3D di Podium #1!',
    price: 1500,
    rarity: 'rare',
    exclusive: true,
  },
  {
    id: 'av_hat_ribbon_bow',
    slot: 'avatar',
    avatarPart: 'hairOrHat',
    avatarValue: 'hat_ribbon_bow',
    name: 'Pita Besar Manis 3D',
    description: 'Rambut bergelombang berponi dengan pita merah-pink besar ala karakter Putri R15.',
    price: 200,
    rarity: 'common',
    themeTag: 'Gaya Putri · Baru',
  },
  {
    id: 'av_hat_beret_paris',
    slot: 'avatar',
    avatarPart: 'hairOrHat',
    avatarValue: 'hat_beret_paris',
    name: 'Topi Baret Seniman 3D',
    description: 'Topi baret merah anggur stylish lengkap dengan poni rambut 3D yang rapi.',
    price: 350,
    rarity: 'common',
    themeTag: 'Gaya Modis · Baru',
  },
  {
    id: 'av_hat_tactical_hair',
    slot: 'avatar',
    avatarPart: 'hairOrHat',
    avatarValue: 'hat_tactical_hair',
    name: 'Rambut Pahlawan R15 Berlapis',
    description: 'Gaya rambut belah samping berhelai tajam ala karakter game Roblox R15!',
    price: 450,
    rarity: 'special',
    themeTag: 'Gaya R15 · Baru',
  },
  {
    id: 'av_hat_tiara_princess',
    slot: 'avatar',
    avatarPart: 'hairOrHat',
    avatarValue: 'hat_tiara_princess',
    name: 'Tiara Putri Juara 3D',
    description: 'Rambut panjang ikal lembut dihiasi tiara emas bertahta permata biru-pink berkilau.',
    price: 950,
    rarity: 'exclusive',
    exclusive: true,
    themeTag: 'Eksklusif Putri · Baru',
  },

  // ==================== 2. KACAMATA 3D (BISA DIPADUKAN DENGAN TOPI) ====================
  {
    id: 'av_glasses_smart',
    slot: 'avatar',
    avatarPart: 'glasses',
    avatarValue: 'glasses_smart',
    name: 'Kacamata Pintar Biru 3D',
    description: 'Bingkai kacamata biru cendekia biar Avatar 3D makin teliti & keren.',
    price: 150,
    rarity: 'common',
  },
  {
    id: 'av_glasses_cool',
    slot: 'avatar',
    avatarPart: 'glasses',
    avatarValue: 'glasses_cool',
    name: 'Kacamata Hitam Santai 3D',
    description: 'Kacamata hitam glossy bergaya bintang kelas di papan peringkat!',
    price: 250,
    rarity: 'common',
  },
  {
    id: 'av_glasses_star',
    slot: 'avatar',
    avatarPart: 'glasses',
    avatarValue: 'glasses_star',
    name: 'Kacamata Bintang Emas 3D',
    description: 'Kacamata unik berbentuk bintang keemasan yang super nyentrik.',
    price: 550,
    rarity: 'special',
  },
  {
    id: 'av_glasses_vr',
    slot: 'avatar',
    avatarPart: 'glasses',
    avatarValue: 'glasses_vr',
    name: 'Kacamata Cyber VR Neon 3D',
    description: 'Visor futuristik bercahaya cyan untuk penjelajah teknologi & sains!',
    price: 1000,
    rarity: 'exclusive',
    exclusive: true,
  },
  {
    id: 'av_glasses_cat_eye',
    slot: 'avatar',
    avatarPart: 'glasses',
    avatarValue: 'glasses_cat_eye',
    name: 'Kacamata Cat-Eye Merah 3D',
    description: 'Bingkai cat-eye merah modis yang cocok untuk karakter Putri maupun Putra!',
    price: 250,
    rarity: 'common',
    themeTag: 'Aksesoris Modis · Baru',
  },
  {
    id: 'av_glasses_heart',
    slot: 'avatar',
    avatarPart: 'glasses',
    avatarValue: 'glasses_heart',
    name: 'Kacamata Hati Pastel 3D',
    description: 'Kacamata bingkai hati merah muda berkilau untuk tampilan ceria penuh gaya.',
    price: 450,
    rarity: 'special',
    themeTag: 'Aksesoris Putri · Baru',
  },

  // ==================== 3. EKSPRESI WAJAH 3D ====================
  {
    id: 'av_face_cool',
    slot: 'avatar',
    avatarPart: 'face',
    avatarValue: 'face_cool',
    name: 'Ekspresi Santai Keren',
    description: 'Senyum percaya diri dengan gaya santai juara kelas 4.',
    price: 200,
    rarity: 'common',
  },
  {
    id: 'av_face_star',
    slot: 'avatar',
    avatarPart: 'face',
    avatarValue: 'face_star',
    name: 'Wajah Mata Bintang Bersinar',
    description: 'Ekspresi mata berbinar bintang emas penuh semangat!',
    price: 350,
    rarity: 'common',
  },

  // ==================== 4. BAJU & KOSTUM 3D (TERMASUK 5 SERAGAM ALA ANAK SUKMA) ====================
  {
    id: 'av_shirt_sukma_hijau',
    slot: 'avatar',
    avatarPart: 'shirt',
    avatarValue: 'shirt_sukma_hijau',
    name: 'Seragam SUKMA Hijau (Senin & Selasa)',
    description: 'Kemeja hijau mint dengan rompi kotak-kotak hijau zamrud khas MI Islamiyah Malang.',
    price: 500,
    rarity: 'special',
    tierOnly: 'sd',
    themeTag: 'Seragam Anak SUKMA · Senin-Selasa',
    effectLabel: 'Efek Daun Zamrud Berkilau',
  },
  {
    id: 'av_shirt_sukma_oranye',
    slot: 'avatar',
    avatarPart: 'shirt',
    avatarValue: 'shirt_sukma_oranye',
    name: 'Seragam SUKMA Oranye (Rabu)',
    description: 'Kemeja kuning lembut berbalut rompi kotak oranye-emas & emblem sekolah.',
    price: 550,
    rarity: 'special',
    tierOnly: 'sd',
    themeTag: 'Seragam Anak SUKMA · Rabu',
    effectLabel: 'Efek Kunang-Kunang Mentari Rabu',
  },
  {
    id: 'av_shirt_sukma_batik',
    slot: 'avatar',
    avatarPart: 'shirt',
    avatarValue: 'shirt_sukma_batik',
    name: 'Batik SUKMA Nusantara (Kamis)',
    description: 'Seragam batik motif flora Nusantara warna-warni yang ceria dan penuh prestasi.',
    price: 1000,
    rarity: 'exclusive',
    exclusive: true,
    tierOnly: 'sd',
    themeTag: 'Seragam Anak SUKMA · Kamis',
    effectLabel: 'Efek Kembang Api Batik Nusantara',
  },
  {
    id: 'av_shirt_sukma_pink',
    slot: 'avatar',
    avatarPart: 'shirt',
    avatarValue: 'shirt_sukma_pink',
    name: 'Seragam SUKMA Pink (Jum’at)',
    description: 'Baju lengan panjang pink pastel dengan list & saku garis magenta elegan.',
    price: 600,
    rarity: 'special',
    tierOnly: 'sd',
    themeTag: 'Seragam Anak SUKMA · Jum’at',
    effectLabel: 'Efek Kelopak Sakura Bersinar',
  },
  {
    id: 'av_shirt_sukma_pramuka',
    slot: 'avatar',
    avatarPart: 'shirt',
    avatarValue: 'shirt_sukma_pramuka',
    name: 'Seragam Pramuka SUKMA (Sabtu)',
    description: 'Setelan pramuka khaki-coklat lengkap dengan hasduk merah-putih 3D & ring emas!',
    price: 1000,
    rarity: 'exclusive',
    exclusive: true,
    tierOnly: 'sd',
    themeTag: 'Seragam Anak SUKMA · Sabtu',
    effectLabel: 'Efek Api Unggun & Bintang Pandu',
  },
  {
    id: 'av_shirt_hoodie_purple',
    slot: 'avatar',
    avatarPart: 'shirt',
    avatarValue: 'shirt_hoodie_purple',
    name: 'Hoodie Galaksi Ungu 3D',
    description: 'Jaket hoodie modern ungu dengan lambang bintang di dada.',
    price: 350,
    rarity: 'common',
  },
  {
    id: 'av_shirt_batik_gold',
    slot: 'avatar',
    avatarPart: 'shirt',
    avatarValue: 'shirt_batik_gold',
    name: 'Baju Batik Emas Nusantara 3D',
    description: 'Kostum batik coklat-emas bermotif khas Nusantara untuk Avatar 3D.',
    price: 1000,
    rarity: 'exclusive',
    exclusive: true,
  },
  {
    id: 'av_shirt_scientist',
    slot: 'avatar',
    avatarPart: 'shirt',
    avatarValue: 'shirt_scientist',
    name: 'Jas Ilmuwan Cerdas 3D',
    description: 'Jas lab putih dengan dasi biru dan saku catatan peneliti cilik.',
    price: 650,
    rarity: 'special',
  },
  {
    id: 'av_shirt_ninja',
    slot: 'avatar',
    avatarPart: 'shirt',
    avatarValue: 'shirt_ninja',
    name: 'Kostum Ninja Penjelajah 3D',
    description: 'Setelan ninja biru gelap dengan sabuk selempang tangguh.',
    price: 750,
    rarity: 'special',
  },
  {
    id: 'av_shirt_superhero',
    slot: 'avatar',
    avatarPart: 'shirt',
    avatarValue: 'shirt_superhero',
    name: 'Kostum Pahlawan Juara 3D',
    description: 'Baju zirah biru-merah berlogo perisai petir emas sang juara!',
    price: 1050,
    rarity: 'exclusive',
    exclusive: true,
  },
  {
    id: 'av_shirt_astronaut',
    slot: 'avatar',
    avatarPart: 'shirt',
    avatarValue: 'shirt_astronaut',
    name: 'Seragam Astronot Antariksa 3D',
    description: 'Baju antariksa lengkap dengan panel kontrol futuristik di dada.',
    price: 1150,
    rarity: 'exclusive',
    exclusive: true,
  },
  {
    id: 'av_shirt_biker_red',
    slot: 'avatar',
    avatarPart: 'shirt',
    avatarValue: 'shirt_biker_red',
    name: 'Jaket Merah Ikonik 3D',
    description: 'Jaket merah berkerah resleting perak & emblem punggung bergaya R15 Petualang!',
    price: 500,
    rarity: 'special',
    themeTag: 'Koleksi R15 · Baru',
  },
  {
    id: 'av_shirt_tactical_blue',
    slot: 'avatar',
    avatarPart: 'shirt',
    avatarValue: 'shirt_tactical_blue',
    name: 'Seragam Taktis Biru Juara 3D',
    description: 'Rompi pelindung biru tua bergaya hero R15 lengkap dengan saku, sabuk & lencana!',
    price: 650,
    rarity: 'special',
    themeTag: 'Koleksi R15 · Baru',
  },
  {
    id: 'av_shirt_sakura_dress',
    slot: 'avatar',
    avatarPart: 'shirt',
    avatarValue: 'shirt_sakura_dress',
    name: 'Gaun Sakura Putri 3D',
    description: 'Blus & kerah pita sakura pink-putih manis yang serasi dipadukan dengan rok 3D.',
    price: 750,
    rarity: 'special',
    themeTag: 'Gaya Putri · Baru',
  },
  {
    id: 'av_shirt_princess_royal',
    slot: 'avatar',
    avatarPart: 'shirt',
    avatarValue: 'shirt_princess_royal',
    name: 'Gaun Kerajaan Emas 3D',
    description: 'Kostum kerajaan biru langit beraksen renda emas & permata kristal berkilau!',
    price: 1250,
    rarity: 'exclusive',
    exclusive: true,
    themeTag: 'Eksklusif Putri · Baru',
  },

  // ==================== 5. SAYAP & ITEM PUNGGUNG 3D ====================
  {
    id: 'av_back_backpack',
    slot: 'avatar',
    avatarPart: 'backItem',
    avatarValue: 'back_backpack',
    name: 'Ransel Petualang 3D',
    description: 'Tas ransel sekolah merah-emas yang menempel di punggung Avatar 3D.',
    price: 200,
    rarity: 'common',
  },
  {
    id: 'av_back_cape',
    slot: 'avatar',
    avatarPart: 'backItem',
    avatarValue: 'back_cape',
    name: 'Jubah Pahlawan Berkibar 3D',
    description: 'Jubah merah gagah yang ikut bergoyang saat Avatar 3D menari!',
    price: 500,
    rarity: 'special',
  },
  {
    id: 'av_back_guitar',
    slot: 'avatar',
    avatarPart: 'backItem',
    avatarValue: 'back_guitar',
    name: 'Gitar Bintang Musik 3D',
    description: 'Gitar elektrik warna biru-emas keren yang disandang di punggung.',
    price: 650,
    rarity: 'special',
  },
  {
    id: 'av_back_wings',
    slot: 'avatar',
    avatarPart: 'backItem',
    avatarValue: 'back_wings',
    name: 'Sayap Emas Penjelajah 3D',
    description: 'Sepasang sayap emas bercahaya di punggung Avatar 3D kamu.',
    price: 1000,
    rarity: 'exclusive',
    exclusive: true,
  },
  {
    id: 'av_back_jetpack',
    slot: 'avatar',
    avatarPart: 'backItem',
    avatarValue: 'back_jetpack',
    name: 'Jetpack Roket Turbo 3D',
    description: 'Jetpack ganda berlapis krom dengan nosel api biru di punggung!',
    price: 1500,
    rarity: 'rare',
    exclusive: true,
  },
  {
    id: 'av_back_sling_bag',
    slot: 'avatar',
    avatarPart: 'backItem',
    avatarValue: 'back_sling_bag',
    name: 'Tas Selempang Modis 3D',
    description: 'Tas selempang trendi warna krem-coklat dengan gantungan bintang emas.',
    price: 300,
    rarity: 'common',
    themeTag: 'Aksesoris Baru',
  },
  {
    id: 'av_back_cat_plush',
    slot: 'avatar',
    avatarPart: 'backItem',
    avatarValue: 'back_cat_plush',
    name: 'Tas Boneka Kucing 3D',
    description: 'Tas punggung berbentuk boneka kucing pastel super imut yang menempel di punggung!',
    price: 650,
    rarity: 'special',
    themeTag: 'Aksesoris Putri · Baru',
  },
  {
    id: 'av_back_butterfly_wings',
    slot: 'avatar',
    avatarPart: 'backItem',
    avatarValue: 'back_butterfly_wings',
    name: 'Sayap Kupu-Kupu Kristal 3D',
    description: 'Sepasang sayap kupu-kupu ungu-pink berkilau yang mengepak anggun di punggung!',
    price: 1150,
    rarity: 'exclusive',
    exclusive: true,
    themeTag: 'Eksklusif Putri · Baru',
  },

  // ==================== 6. LATAR BELAKANG PROFIL 3D ====================
  {
    id: 'av_bg_sukma_blue',
    slot: 'avatar',
    avatarPart: 'background',
    avatarValue: 'bg_sukma_blue',
    name: 'Latar Studio Foto Biru SUKMA',
    description: 'Latar studio biru ikonik khas foto seragam MI Islamiyah Malang!',
    price: 250,
    rarity: 'common',
    tierOnly: 'sd',
    themeTag: 'Latar Resmi SUKMA',
  },
  {
    id: 'av_bg_sukma_park',
    slot: 'avatar',
    avatarPart: 'background',
    avatarValue: 'bg_sukma_park',
    name: 'Latar Taman Sekolah SUKMA',
    description: 'Pemandangan langit biru & taman hijau segar tempat anak SUKMA belajar.',
    price: 350,
    rarity: 'common',
    tierOnly: 'sd',
    themeTag: 'Latar Ceria SUKMA',
  },
  {
    id: 'av_bg_aurora_magic',
    slot: 'avatar',
    avatarPart: 'background',
    avatarValue: 'bg_aurora_magic',
    name: 'Latar Langit Aurora Ajaib',
    description: 'Cahaya aurora hijau zamrud & nila berkilau di belakang Avatar 3D kamu.',
    price: 750,
    rarity: 'special',
  },
  {
    id: 'av_bg_galaxy_stars',
    slot: 'avatar',
    avatarPart: 'background',
    avatarValue: 'bg_galaxy_stars',
    name: 'Latar Galaksi Bintang Juara',
    description: 'Nebula ungu-malam penuh taburan bintang antariksa untuk si juara sains!',
    price: 1000,
    rarity: 'exclusive',
    exclusive: true,
  },
  {
    id: 'av_bg_gold_podium',
    slot: 'avatar',
    avatarPart: 'background',
    avatarValue: 'bg_gold_podium',
    name: 'Latar Panggung Emas SUKMA',
    description: 'Sorotan lampu emas mewah bagaikan panggung juara Sekolah Para Juara.',
    price: 1100,
    rarity: 'exclusive',
    exclusive: true,
    tierOnly: 'sd',
  },
  {
    id: 'av_bg_dragon_lair',
    slot: 'avatar',
    avatarPart: 'background',
    avatarValue: 'bg_dragon_lair',
    name: 'Latar Sarang Naga Vulkanik',
    description: 'Arena kawah emas membara penuh percikan api untuk sang pemilik Naga Api!',
    price: 1500,
    rarity: 'rare',
    exclusive: true,
    themeTag: 'Otomatis Terbuka Saat Beli Naga Api',
  },

  // ==================== 6B. PET SAHABAT BELAJAR 3D (DIBELI PAKAI KOIN) ====================
  {
    id: 'av_pet_dragon_fire',
    slot: 'avatar',
    avatarPart: 'pet',
    avatarValue: 'pet_dragon_fire',
    name: 'Naga Api Legendaris 3D',
    description:
      'Pet paling langka! Naga raksasa merah-emas yang terbang memutari badan sambil menyemburkan api & otomatis membuka Latar Sarang Naga Vulkanik!',
    price: 1500,
    rarity: 'rare',
    exclusive: true,
    effectLabel: 'Terbang Mengitari + Semburan Api Besar + Auto Ganti Latar',
    themeTag: 'Pet Langka Legendaris',
    autoUnlockBackgroundItemId: 'av_bg_dragon_lair',
    autoEquipBackgroundValue: 'bg_dragon_lair',
  },
  {
    id: 'av_pet_dove_indo',
    slot: 'avatar',
    avatarPart: 'pet',
    avatarValue: 'pet_dove_indo',
    name: 'Merpati Pustaka (B. Indonesia)',
    description: 'Merpati putih pembawa surat cerita & dongeng khas pelajaran Bahasa Indonesia.',
    price: 550,
    rarity: 'special',
    subjectId: 'bahasa-indonesia',
    themeTag: 'Pet Mapel · Bahasa Indonesia',
    effectLabel: 'Membawa Gulungan Cerita Emas',
  },
  {
    id: 'av_pet_owl_math',
    slot: 'avatar',
    avatarPart: 'pet',
    avatarValue: 'pet_owl_math',
    name: 'Burung Hantu Kalkulator (Matematika)',
    description: 'Burung hantu pintar berkacamata & bertoga yang jago berhitung cepat!',
    price: 600,
    rarity: 'special',
    subjectId: 'matematika',
    themeTag: 'Pet Mapel · Matematika',
    effectLabel: 'Topi Toga & Kacamata Angka',
  },
  {
    id: 'av_pet_chameleon_ipas',
    slot: 'avatar',
    avatarPart: 'pet',
    avatarValue: 'pet_chameleon_ipas',
    name: 'Bunglon Sains (IPAS)',
    description: 'Bunglon hijau cerdas berhias kristal alam & daun ekosistem kelas 4.',
    price: 650,
    rarity: 'special',
    subjectId: 'ipas',
    themeTag: 'Pet Mapel · IPAS',
    effectLabel: 'Aura Daun & Kristal Sains',
  },
  {
    id: 'av_pet_fox_eng',
    slot: 'avatar',
    avatarPart: 'pet',
    avatarValue: 'pet_fox_eng',
    name: 'Rubah Cendekia (B. Inggris)',
    description: 'Rubah manis bersyal Oxford & topi klasik teman latihan kosakata English.',
    price: 650,
    rarity: 'special',
    subjectId: 'bahasa-inggris',
    themeTag: 'Pet Mapel · Bahasa Inggris',
    effectLabel: 'Syal Oxford & Topi Klasik',
  },
  {
    id: 'av_pet_canary_music',
    slot: 'avatar',
    avatarPart: 'pet',
    avatarValue: 'pet_canary_music',
    name: 'Kenari Harmoni (Seni Musik)',
    description: 'Burung kenari merdu dengan not balok emas yang menari di samping karakter.',
    price: 650,
    rarity: 'special',
    subjectId: 'seni-musik',
    themeTag: 'Pet Mapel · Seni Musik',
    effectLabel: 'Irama Not Balok Emas',
  },
  {
    id: 'av_pet_cheetah_pjok',
    slot: 'avatar',
    avatarPart: 'pet',
    avatarValue: 'pet_cheetah_pjok',
    name: 'Citah Lari (PJOK)',
    description: 'Anak citah lincah berikat kepala olahraga untuk juara kebugaran PJOK!',
    price: 750,
    rarity: 'special',
    subjectId: 'pjok',
    themeTag: 'Pet Mapel · PJOK',
    effectLabel: 'Ikat Kepala Sporty & Peluit',
  },
  {
    id: 'av_pet_deer_jawa',
    slot: 'avatar',
    avatarPart: 'pet',
    avatarValue: 'pet_deer_jawa',
    name: 'Kancil Aksara (B. Jawa)',
    description: 'Si Kancil cerdik memakai blangkon mungil & selendang batik khas Jawa!',
    price: 750,
    rarity: 'special',
    subjectId: 'bahasa-jawa',
    themeTag: 'Pet Mapel · Bahasa Jawa',
    effectLabel: 'Blangkon Mungil & Batik Jawa',
  },
  {
    id: 'av_pet_garuda_pkn',
    slot: 'avatar',
    avatarPart: 'pet',
    avatarValue: 'pet_garuda_pkn',
    name: 'Garuda Cilik (Pend. Pancasila)',
    description: 'Garuda keemasan gagah berkalung perisai bintang semangat kebangsaan.',
    price: 1000,
    rarity: 'exclusive',
    exclusive: true,
    subjectId: 'pendidikan-pancasila',
    themeTag: 'Pet Mapel Eksklusif · Pend. Pancasila',
    effectLabel: 'Sayap Emas & Perisai Bintang',
  },
  {
    id: 'av_pet_camel_pai',
    slot: 'avatar',
    avatarPart: 'pet',
    avatarValue: 'pet_camel_pai',
    name: 'Unta Gurun Hikmah (PAI & B. Arab)',
    description: 'Unta ramah berpelana zamrud & hiasan lentera bulan sabit peneman belajar PAI.',
    price: 1000,
    rarity: 'exclusive',
    exclusive: true,
    tierOnly: 'sd',
    subjectId: 'akidah-akhlak',
    themeTag: 'Pet Mapel Eksklusif · PAI & Bahasa Arab',
    effectLabel: 'Pelana Lentera & Bulan Sabit',
  },
  {
    id: 'av_pet_golden_lion',
    slot: 'avatar',
    avatarPart: 'pet',
    avatarValue: 'pet_golden_lion',
    name: 'Singa Emas Minggu Berkah 3D',
    description:
      'Pet sahabat langka hadiah gratis penakluk tuntas 5/5 Pos Event Minggu Berkah Koin. Berjalan gagah dengan surai emas bercahaya!',
    price: 0,
    rarity: 'rare',
    exclusive: true,
    rewardOnly: true,
    tierOnly: 'sd',
    themeTag: 'Hadiah Khusus Event Minggu',
    effectLabel: 'Surai Emas & Aura Juara Minggu',
  },
  {
    id: 'av_bg_palace_garden',
    slot: 'avatar',
    avatarPart: 'background',
    avatarValue: 'bg_palace_garden',
    name: 'Latar Taman Istana Minggu Berkah',
    description:
      'Latar taman malam berbintang & cahaya lentera emas khusus penakluk Event Minggu Pekan Genap.',
    price: 0,
    rarity: 'rare',
    exclusive: true,
    rewardOnly: true,
    tierOnly: 'sd',
    themeTag: 'Hadiah Khusus Event Minggu (Genap)',
    effectLabel: 'Sorotan Istana Berkah Emas',
  },

  // ==================== 6C. ITEM MISTERI MINGGUAN HARI JUM'AT (FRIDAY DROP) ====================
  {
    id: 'av_hat_cyber_helm',
    slot: 'avatar',
    avatarPart: 'hairOrHat',
    avatarValue: 'hat_cyber_helm',
    name: 'Helm Cyber Prism Misteri 3D',
    description:
      'Item Langka Misteri Hari Jum’at! Helm futuristik bercahaya cyan-magenta khusus penuntas Misi Jum’at.',
    price: 0,
    rarity: 'rare',
    exclusive: true,
    fridayDrop: true,
    themeTag: 'Mystery Drop · Khusus Hari Jum’at',
    effectLabel: 'Visor Prism Hologram 3D',
  },
  {
    id: 'av_pet_phoenix_prism',
    slot: 'avatar',
    avatarPart: 'pet',
    avatarValue: 'pet_phoenix_prism',
    name: 'Pet Phoenix Air Prisma 3D',
    description:
      'Pet Eksklusif Misteri Hari Jum’at! Burung phoenix bertema air dengan sayap kristal ombak & efek riak gelombang air yang mengawal avatarmu.',
    price: 0,
    rarity: 'exclusive',
    exclusive: true,
    fridayDrop: true,
    themeTag: 'Mystery Drop · Khusus Hari Jum’at',
    effectLabel: 'Gelombang Air 3D & Butiran Embun',
  },
  {
    id: 'av_back_quantum_cape',
    slot: 'avatar',
    avatarPart: 'backItem',
    avatarValue: 'back_quantum_cape',
    name: 'Sayap Kuantum Cahaya 3D',
    description:
      'Item Langka Misteri Hari Jum’at! Sayap energi kuantum bercahaya neon yang berkibar indah di belakang avatar.',
    price: 0,
    rarity: 'rare',
    exclusive: true,
    fridayDrop: true,
    themeTag: 'Mystery Drop · Khusus Hari Jum’at',
    effectLabel: 'Sayap Energi Kuantum Berkibar',
  },

  // ==================== 7. BINGKAI PROFIL EKSKLUSIF (TERMASUK 5 BINGKAI SUKMA) ====================
  {
    id: 'frame_sukma_hijau',
    slot: 'frame',
    name: 'Bingkai Zamrud SUKMA (Senin-Selasa)',
    description: 'Bahan bingkai hijau kotak-kotak segar khas seragam Senin-Selasa Anak SUKMA.',
    price: 500,
    rarity: 'special',
    tierOnly: 'sd',
    themeTag: '5 Bahan Bingkai Baru · SUKMA',
  },
  {
    id: 'frame_sukma_oranye',
    slot: 'frame',
    name: 'Bingkai Mentari SUKMA (Rabu)',
    description: 'Bahan bingkai oranye-kuning cerah penuh semangat belajar hari Rabu.',
    price: 550,
    rarity: 'special',
    tierOnly: 'sd',
    themeTag: '5 Bahan Bingkai Baru · SUKMA',
  },
  {
    id: 'frame_sukma_batik',
    slot: 'frame',
    name: 'Bingkai Batik Pelangi SUKMA (Kamis)',
    description: 'Bahan bingkai bermotif warna batik Nusantara khas seragam hari Kamis.',
    price: 1000,
    rarity: 'exclusive',
    exclusive: true,
    tierOnly: 'sd',
    themeTag: '5 Bahan Bingkai Baru · SUKMA',
  },
  {
    id: 'frame_sukma_pink',
    slot: 'frame',
    name: 'Bingkai Sakura SUKMA (Jum’at)',
    description: 'Bahan bingkai pink pastel & magenta manis serasi dengan seragam Jum’at.',
    price: 600,
    rarity: 'special',
    tierOnly: 'sd',
    themeTag: '5 Bahan Bingkai Baru · SUKMA',
  },
  {
    id: 'frame_sukma_pramuka',
    slot: 'frame',
    name: 'Bingkai Pandu SUKMA (Sabtu)',
    description: 'Bahan bingkai khaki-coklat Pramuka dengan aksen hasduk merah-putih tangguh.',
    price: 1000,
    rarity: 'exclusive',
    exclusive: true,
    tierOnly: 'sd',
    themeTag: '5 Bahan Bingkai Baru · SUKMA',
  },
  {
    id: 'frame_rocket',
    slot: 'frame',
    name: 'Bingkai Roket Biru',
    description: 'Lencana roket luar angkasa dengan bingkai kartu biru cerah.',
    price: 250,
    rarity: 'common',
  },
  {
    id: 'frame_owl',
    slot: 'frame',
    name: 'Bingkai Zamrud Bijak',
    description: 'Lencana kebijaksanaan dengan bingkai kartu hijau zamrud.',
    price: 400,
    rarity: 'common',
  },
  {
    id: 'frame_lion',
    slot: 'frame',
    name: 'Bingkai Singa Emas',
    description: 'Lencana singa pantang menyerah dengan bingkai emas cerah.',
    price: 650,
    rarity: 'special',
  },
  {
    id: 'frame_galaxy',
    slot: 'frame',
    name: 'Bingkai Bintang Galaksi',
    description: 'Lencana bintang penjelajah dengan bingkai ungu kosmik.',
    price: 800,
    rarity: 'special',
  },
  {
    id: 'frame_neon_cyber',
    slot: 'frame',
    name: 'Bingkai Eksklusif Cyber Hologram',
    description: 'Bingkai profil futuristik bercahaya biru-indigo untuk jagoan coding & sains!',
    price: 1100,
    rarity: 'exclusive',
    exclusive: true,
  },
  {
    id: 'frame_royal_batik',
    slot: 'frame',
    name: 'Bingkai Eksklusif Batik Emas Nusantara',
    description: 'Bingkai eksklusif berornamen emas klasik khas budaya Indonesia.',
    price: 1200,
    rarity: 'exclusive',
    exclusive: true,
  },
  {
    id: 'frame_champion',
    slot: 'frame',
    name: 'Bingkai Piala Agung Pelangi',
    description: 'Bingkai kolektor tinggi untuk sang Juara Arena.',
    price: 1500,
    rarity: 'rare',
    exclusive: true,
  },
  {
    id: 'frame_dragon_fire',
    slot: 'frame',
    name: 'Bingkai Eksklusif Naga Pelangi',
    description: 'Bingkai kolektor paling langka dengan aura emas & merah menyala!',
    price: 1750,
    rarity: 'rare',
    exclusive: true,
  },
  {
    id: 'frame_sunday_champion',
    slot: 'frame',
    name: 'Bingkai Langka Juara Minggu Berkah',
    description:
      'Hadiah langka khusus bagi penakluk lengkap 5 Pos Event Minggu Berkah Koin. Tidak dijual di toko!',
    price: 0,
    rarity: 'rare',
    exclusive: true,
    rewardOnly: true,
    tierOnly: 'sd',
    themeTag: 'Hadiah Khusus Event Minggu',
    effectLabel: 'Aura Kerajaan Emas Minggu Berkah',
  },
  {
    id: 'frame_quantum_prism',
    slot: 'frame',
    name: 'Bingkai Prisma Kuantum Misteri',
    description:
      'Bingkai Eksklusif Mystery Drop Hari Jum’at! Berkilau gradasi cyan-violet khusus penuntas Misi Jum’at.',
    price: 0,
    rarity: 'exclusive',
    exclusive: true,
    fridayDrop: true,
    themeTag: 'Mystery Drop · Khusus Hari Jum’at',
    effectLabel: 'Bingkai Prisma Hologram Eksklusif',
  },

  // ==================== 8. JOGET VIRAL & GERAKAN KARAKTER 3D ====================
  {
    id: 'av_emote_kicau_mania',
    slot: 'avatar',
    avatarPart: 'emote',
    avatarValue: 'emote_kicau_mania',
    name: 'Joget Kicau Mania Viral',
    description: 'Gerakan goyang sayap ceria & kepala lincah yang tampil di Profil & Papan Peringkat!',
    price: 550,
    rarity: 'special',
    themeTag: 'Gerakan Viral TikTok',
    effectLabel: 'Joget Kicau Mania di Profil & Podium',
  },
  {
    id: 'av_emote_pacu_aura',
    slot: 'avatar',
    avatarPart: 'emote',
    avatarValue: 'emote_pacu_aura',
    name: 'Joget Pacu Jalur Aura',
    description: 'Ayunan tangan mendayung penuh percaya diri ala tren Pacu Jalur yang lagi hits!',
    price: 800,
    rarity: 'special',
    themeTag: 'Gerakan Viral TikTok',
    effectLabel: 'Gerakan Mendayung & Aura Keren',
  },
  {
    id: 'av_emote_jedag_jedug',
    slot: 'avatar',
    avatarPart: 'emote',
    avatarValue: 'emote_jedag_jedug',
    name: 'Joget Jedag-Jedug Eksklusif',
    description: 'Kombinasi lompat berirama, bahu naik-turun, dan cincin cahaya eksklusif.',
    price: 1050,
    rarity: 'exclusive',
    exclusive: true,
    themeTag: 'Joget Eksklusif',
    effectLabel: 'Irama Beat + Cincin Cahaya Eksklusif',
  },
  {
    id: 'av_emote_viral_hop',
    slot: 'avatar',
    avatarPart: 'emote',
    avatarValue: 'emote_viral_hop',
    name: 'Joget Bintang Super Langka',
    description: 'Tarian juara paling meriah dengan lompatan akrobatik, putaran 360°, & aura bintang langka!',
    price: 1550,
    rarity: 'rare',
    exclusive: true,
    themeTag: 'Joget Langka Bintang Kelas',
    effectLabel: 'Putaran 360° + Aura Bintang Ganda Langka',
  },
  {
    id: 'av_emote_samba_juara',
    slot: 'avatar',
    avatarPart: 'emote',
    avatarValue: 'emote_samba_juara',
    name: 'Joget Samba Juara Berkah',
    description: 'Tarian kemenangan berenergi tinggi hadiah tuntas 5/5 Pos Event Minggu (Pekan Genap).',
    price: 0,
    rarity: 'rare',
    exclusive: true,
    rewardOnly: true,
    tierOnly: 'sd',
    themeTag: 'Hadiah Khusus Event Minggu (Genap)',
    effectLabel: 'Gerakan Samba Cepat + Aura Emas',
  },
];

export const FRAME_STYLES: Record<
  FrameId,
  {
    label: string;
    borderClass: string;
    bgClass: string;
    badgeClass: string;
    accentText: string;
    ringHex: string;
    exclusive?: boolean;
  }
> = {
  frame_default: {
    label: 'Klasik',
    borderClass: 'border-slate-200',
    bgClass: 'bg-white',
    badgeClass: 'bg-slate-100 text-slate-700',
    accentText: 'text-slate-700',
    ringHex: '#CBD5E1',
  },
  frame_sukma_hijau: {
    label: 'Zamrud SUKMA',
    borderClass: 'border-emerald-400',
    bgClass: 'bg-emerald-50/80 dark:bg-emerald-950/60',
    badgeClass: 'bg-emerald-600 text-white',
    accentText: 'text-emerald-800 dark:text-emerald-300',
    ringHex: '#16A34A',
  },
  frame_sukma_oranye: {
    label: 'Mentari SUKMA',
    borderClass: 'border-orange-400',
    bgClass: 'bg-amber-50/80 dark:bg-orange-950/60',
    badgeClass: 'bg-orange-600 text-white',
    accentText: 'text-orange-800 dark:text-orange-300',
    ringHex: '#EA580C',
  },
  frame_sukma_batik: {
    label: 'Batik SUKMA',
    borderClass: 'border-sky-500',
    bgClass: 'bg-[#0F1E3A]',
    badgeClass: 'bg-sky-500 text-white',
    accentText: 'text-amber-300',
    ringHex: '#0EA5E9',
    exclusive: true,
  },
  frame_sukma_pink: {
    label: 'Sakura SUKMA',
    borderClass: 'border-pink-400',
    bgClass: 'bg-pink-50/80 dark:bg-pink-950/60',
    badgeClass: 'bg-pink-600 text-white',
    accentText: 'text-pink-800 dark:text-pink-300',
    ringHex: '#DB2777',
  },
  frame_sukma_pramuka: {
    label: 'Pandu SUKMA',
    borderClass: 'border-amber-700',
    bgClass: 'bg-amber-50/90 dark:bg-stone-900',
    badgeClass: 'bg-amber-800 text-amber-50',
    accentText: 'text-amber-900 dark:text-amber-200',
    ringHex: '#92400E',
    exclusive: true,
  },
  frame_rocket: {
    label: 'Roket Biru',
    borderClass: 'border-sky-300',
    bgClass: 'bg-sky-50/75',
    badgeClass: 'bg-sky-600 text-white',
    accentText: 'text-sky-700',
    ringHex: '#0284C7',
  },
  frame_owl: {
    label: 'Zamrud Bijak',
    borderClass: 'border-emerald-300',
    bgClass: 'bg-emerald-50/75',
    badgeClass: 'bg-emerald-600 text-white',
    accentText: 'text-emerald-700',
    ringHex: '#059669',
  },
  frame_lion: {
    label: 'Singa Emas',
    borderClass: 'border-amber-300',
    bgClass: 'bg-amber-50/75',
    badgeClass: 'bg-amber-600 text-white',
    accentText: 'text-amber-800',
    ringHex: '#D97706',
  },
  frame_galaxy: {
    label: 'Bintang Ungu',
    borderClass: 'border-violet-300',
    bgClass: 'bg-violet-50/75',
    badgeClass: 'bg-violet-600 text-white',
    accentText: 'text-violet-800',
    ringHex: '#7C3AED',
  },
  frame_neon_cyber: {
    label: 'Eksklusif Cyber',
    borderClass: 'border-cyan-400',
    bgClass: 'bg-[#0F172A]',
    badgeClass: 'bg-cyan-500 text-slate-950',
    accentText: 'text-cyan-300',
    ringHex: '#06B6D4',
    exclusive: true,
  },
  frame_royal_batik: {
    label: 'Eksklusif Batik Emas',
    borderClass: 'border-amber-500',
    bgClass: 'bg-amber-50/85 dark:bg-amber-950/60',
    badgeClass: 'bg-amber-700 text-amber-50',
    accentText: 'text-amber-900 dark:text-amber-300',
    ringHex: '#B45309',
    exclusive: true,
  },
  frame_champion: {
    label: 'Juara Pelangi',
    borderClass: 'border-rose-400',
    bgClass: 'bg-rose-50/80 dark:bg-rose-950/60',
    badgeClass: 'bg-rose-600 text-white',
    accentText: 'text-rose-700 dark:text-rose-300',
    ringHex: '#E11D48',
    exclusive: true,
  },
  frame_dragon_fire: {
    label: 'Eksklusif Naga Pelangi',
    borderClass: 'border-orange-500',
    bgClass: 'bg-[#220B0E]',
    badgeClass: 'bg-orange-600 text-white',
    accentText: 'text-orange-300',
    ringHex: '#EA580C',
    exclusive: true,
  },
  frame_sunday_champion: {
    label: 'Juara Minggu Berkah',
    borderClass: 'border-amber-400',
    bgClass: 'bg-[#1D1633]',
    badgeClass: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white',
    accentText: 'text-amber-300',
    ringHex: '#F59E0B',
    exclusive: true,
  },
  frame_quantum_prism: {
    label: 'Prisma Kuantum',
    borderClass: 'border-cyan-400',
    bgClass: 'bg-[#0B1120]',
    badgeClass: 'bg-gradient-to-r from-cyan-500 to-violet-600 text-white',
    accentText: 'text-cyan-300',
    ringHex: '#22D3EE',
    exclusive: true,
  },
};

export function isDarkThemedFrame(frame?: FrameId): boolean {
  return (
    frame === 'frame_neon_cyber' ||
    frame === 'frame_sukma_batik' ||
    frame === 'frame_dragon_fire' ||
    frame === 'frame_sunday_champion' ||
    frame === 'frame_quantum_prism'
  );
}

export function getShopItemById(id: string): ShopItem | undefined {
  return SHOP_CATALOG.find((item) => item.id === id);
}

export function getDefaultAvatarForName(name: string): Avatar3DConfig {
  const shirts = ['shirt_sky', 'shirt_emerald', 'shirt_amber', 'shirt_rose'];
  const hairs = ['hair_spiky', 'hair_bob', 'hair_curly'];
  const tones = ['tone_warm', 'tone_fair', 'tone_tan'];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  const abs = Math.abs(hash);
  return {
    skinTone: tones[abs % tones.length],
    hairOrHat: hairs[abs % hairs.length],
    glasses: 'glasses_none',
    face: 'face_happy',
    shirt: shirts[abs % shirts.length],
    pants: 'pants_navy',
    backItem: 'back_none',
    background: 'bg_sky_arena',
    pet: 'pet_none',
    equippedEmote: 'idle',
  };
}

export function resolveStudentAvatar3d(
  student?: Pick<StudentProfile, 'name' | 'avatar3d'> | null,
): Avatar3DConfig {
  if (!student) return { ...DEFAULT_AVATAR_3D };
  const fallback = getDefaultAvatarForName(student.name || 'Juara');
  return {
    ...fallback,
    ...(student.avatar3d || {}),
    glasses: student.avatar3d?.glasses || fallback.glasses || 'glasses_none',
    background: student.avatar3d?.background || fallback.background || 'bg_sky_arena',
    pet: student.avatar3d?.pet || fallback.pet || 'pet_none',
    equippedEmote: student.avatar3d?.equippedEmote || fallback.equippedEmote || 'idle',
  };
}

const RARE_PARTS = {
  hairOrHat: new Set(['hat_crown', 'hat_cyber_helm']),
  backItem: new Set(['back_jetpack', 'back_quantum_cape']),
  background: new Set(['bg_dragon_lair', 'bg_palace_garden']),
  pet: new Set(['pet_dragon_fire', 'pet_golden_lion']),
  emote: new Set(['emote_viral_hop', 'emote_samba_juara']),
  frame: new Set<FrameId>(['frame_dragon_fire', 'frame_champion', 'frame_sunday_champion']),
};

const EXCLUSIVE_PARTS = {
  hairOrHat: new Set(['hat_astro', 'hat_tiara_princess']),
  glasses: new Set(['glasses_vr']),
  shirt: new Set([
    'shirt_sukma_batik',
    'shirt_sukma_pramuka',
    'shirt_batik_gold',
    'shirt_superhero',
    'shirt_astronaut',
    'shirt_princess_royal',
  ]),
  backItem: new Set(['back_wings', 'back_butterfly_wings']),
  background: new Set(['bg_galaxy_stars', 'bg_gold_podium']),
  pet: new Set(['pet_garuda_pkn', 'pet_camel_pai', 'pet_phoenix_prism']),
  emote: new Set(['emote_jedag_jedug']),
  frame: new Set<FrameId>([
    'frame_sukma_batik',
    'frame_sukma_pramuka',
    'frame_neon_cyber',
    'frame_royal_batik',
    'frame_quantum_prism',
  ]),
};

export interface LoadoutRarityVisuals {
  tier: ShopItemRarity;
  hasSpecialBackground: boolean;
  isDarkRow: boolean;
  rowClass: string;
  tagLabel: string | null;
  tagClass: string;
}

export function hasEquippedSukmaItem(
  avatar3d?: Avatar3DConfig | null,
  equippedFrame: FrameId | string = 'frame_default',
): boolean {
  const cfg = avatar3d || DEFAULT_AVATAR_3D;
  return (
    (cfg.shirt || '').startsWith('shirt_sukma_') ||
    (cfg.shirt || '').startsWith('av_shirt_sukma_') ||
    (cfg.pants || '').startsWith('pants_sukma_') ||
    (cfg.background || '').startsWith('bg_sukma_') ||
    String(equippedFrame || '').startsWith('frame_sukma_')
  );
}

/**
 * Returns custom Android 17 flat leaderboard row background styling ONLY when the child equips
 * a Rare (LANGKA) item/pet/frame/emote. Exclusive, Special & Common items stay clean neutral.
 */
export function getLoadoutRarityVisuals(
  avatar3d?: Avatar3DConfig | null,
  equippedFrame: FrameId = 'frame_default',
): LoadoutRarityVisuals {
  const cfg = avatar3d || DEFAULT_AVATAR_3D;
  const isRare =
    RARE_PARTS.pet.has(cfg.pet || '') ||
    RARE_PARTS.background.has(cfg.background || '') ||
    RARE_PARTS.hairOrHat.has(cfg.hairOrHat) ||
    RARE_PARTS.backItem.has(cfg.backItem) ||
    RARE_PARTS.emote.has(cfg.equippedEmote || '') ||
    RARE_PARTS.frame.has(equippedFrame);

  if (isRare) {
    if (
      cfg.pet === 'pet_dragon_fire' ||
      cfg.background === 'bg_dragon_lair' ||
      equippedFrame === 'frame_dragon_fire'
    ) {
      return {
        tier: 'rare',
        hasSpecialBackground: true,
        isDarkRow: true,
        rowClass: 'border-orange-500 bg-[#220B0E] text-amber-50',
        tagLabel: 'Langka · Naga Vulkanik',
        tagClass: 'bg-orange-500 text-white',
      };
    }

    return {
      tier: 'rare',
      hasSpecialBackground: true,
      isDarkRow: false,
      rowClass: 'border-rose-400 bg-rose-50/90 text-slate-900',
      tagLabel: 'Koleksi Langka',
      tagClass: 'bg-rose-600 text-white',
    };
  }

  const isExclusive =
    EXCLUSIVE_PARTS.pet.has(cfg.pet || '') ||
    EXCLUSIVE_PARTS.background.has(cfg.background || '') ||
    EXCLUSIVE_PARTS.hairOrHat.has(cfg.hairOrHat) ||
    EXCLUSIVE_PARTS.glasses.has(cfg.glasses) ||
    EXCLUSIVE_PARTS.shirt.has(cfg.shirt) ||
    EXCLUSIVE_PARTS.backItem.has(cfg.backItem) ||
    EXCLUSIVE_PARTS.emote.has(cfg.equippedEmote || '') ||
    EXCLUSIVE_PARTS.frame.has(equippedFrame);

  if (isExclusive) {
    return {
      tier: 'exclusive',
      hasSpecialBackground: false,
      isDarkRow: false,
      rowClass: 'border-slate-200 bg-white text-slate-900',
      tagLabel: null,
      tagClass: '',
    };
  }

  return {
    tier: 'common',
    hasSpecialBackground: false,
    isDarkRow: false,
    rowClass: 'border-slate-200 bg-white text-slate-900',
    tagLabel: null,
    tagClass: '',
  };
}

export interface AvatarLoadoutRarityInfo {
  tier: ShopItemRarity;
  vfxScale: number;
  scaleLabel: string;
  primaryHex: string;
  secondaryHex: string;
}

const RARITY_RANK_ORDER: Record<ShopItemRarity, number> = {
  common: 0,
  special: 1,
  exclusive: 2,
  rare: 3,
};

/**
 * Resolves the highest equipped rarity tier across ALL Avatar3D slots & frame
 * using SHOP_CATALOG as the single source of truth:
 * Langka (rare) = 1.0 (100%), Eksklusif = 0.55 (55%), Spesial = 0.32 (32%), Biasa = 0.
 */
export function getAvatarLoadoutRarity(
  avatar3d?: Avatar3DConfig | null,
  equippedFrame: FrameId | string = 'frame_default',
): AvatarLoadoutRarityInfo {
  const cfg = avatar3d || DEFAULT_AVATAR_3D;
  let highest: ShopItemRarity = 'common';

  for (const item of SHOP_CATALOG) {
    const r = getItemRarity(item);
    let matched = false;
    if (item.slot === 'frame') {
      matched = item.id === equippedFrame;
    } else if (item.slot === 'avatar' && item.avatarPart && item.avatarValue) {
      const equippedVal =
        item.avatarPart === 'emote'
          ? cfg.equippedEmote || 'idle'
          : cfg[item.avatarPart];
      matched = equippedVal === item.avatarValue;
    }
    if (matched && RARITY_RANK_ORDER[r] > RARITY_RANK_ORDER[highest]) {
      highest = r;
    }
  }

  const isMagmaTheme =
    cfg.pet === 'pet_dragon_fire' ||
    cfg.background === 'bg_dragon_lair' ||
    equippedFrame === 'frame_dragon_fire';
  const isCyberTheme =
    equippedFrame === 'frame_neon_cyber' ||
    cfg.glasses === 'glasses_vr' ||
    cfg.hairOrHat === 'hat_astro' ||
    cfg.shirt === 'shirt_astronaut';

  const primaryHex = isMagmaTheme
    ? '#F97316'
    : isCyberTheme
      ? '#06B6D4'
      : highest === 'rare'
        ? '#FACC15'
        : highest === 'exclusive'
          ? '#F59E0B'
          : '#38BDF8';

  const secondaryHex = isMagmaTheme
    ? '#EF4444'
    : isCyberTheme
      ? '#38BDF8'
      : highest === 'rare'
        ? '#F43F5E'
        : highest === 'exclusive'
          ? '#38BDF8'
          : '#A855F7';

  return {
    tier: highest,
    vfxScale: RARITY_META[highest].vfxScale,
    scaleLabel: RARITY_META[highest].scaleLabel,
    primaryHex,
    secondaryHex,
  };
}

export const FRIDAY_DROP_ITEMS: ShopItem[] = SHOP_CATALOG.filter((item) => Boolean(item.fridayDrop));

export function isSukmaBrandedShopItem(item: Pick<ShopItem, 'id' | 'name' | 'themeTag' | 'tierOnly'>): boolean {
  if (item.tierOnly === 'sd') return true;
  const hay = `${item.id} ${item.name} ${item.themeTag || ''}`.toLowerCase();
  return hay.includes('sukma');
}

export function filterShopItemsForGrade(
  items: ShopItem[],
  gradeId?: string | null,
  isDeveloper: boolean = false,
): ShopItem[] {
  const isSmp = String(gradeId || '').toLowerCase().startsWith('smp');
  if (!isSmp) {
    return items.filter((it) => it.tierOnly !== 'smp');
  }
  if (isDeveloper) {
    return items.filter((it) => !isSukmaBrandedShopItem(it));
  }
  return items.filter((it) => !isSukmaBrandedShopItem(it));
}

export function getFreePantsOptionsForGrade(gradeId?: string | null) {
  const isSmp = String(gradeId || '').toLowerCase().startsWith('smp');
  if (!isSmp) return FREE_AVATAR_OPTIONS.pants;
  return FREE_AVATAR_OPTIONS.pants.filter(
    (opt) => !opt.value.includes('sukma') && !opt.label.toLowerCase().includes('sukma'),
  );
}



