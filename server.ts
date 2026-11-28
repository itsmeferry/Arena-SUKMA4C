import express from 'express';
import { createServer as createHttpServer } from 'http';
import fs from 'fs';
import path from 'path';
import { randomBytes } from 'crypto';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  syncStudentsAndResultsByUsername,
  mergeStudentPassportByUsername,
  getUsernameKey,
  makeCanonicalStudentId,
  buildStudentSyncPreview,
  computeUnlockedSpendCoins,
  readDeletedUsernames,
  addDeletedUsernameTombstone,
  isCustomAvatar,
  LATEST_CSV_FILENAME,
} from './server/usernameSync';
import {
  checkXpEligibilityForAttempt,
  computeFairRankingPoints,
  computeFairSubjectXpSummary,
  computeLegitimateAttemptCoins,
  getLevelInfo,
  inferStageIdFromResult,
} from './src/utils/leveling';
import { detectEarnedAchievementIds } from './src/utils/achievements';
import {
  SHOP_DISCOUNT_TIERS,
  SUNDAY_EVENT_ID,
  SUNDAY_EVENT_MAX_COINS,
  computeSundayEventAttemptCoins,
  getDiscountedShopPrice,
  getEligiblePastSubjectsForSundayEvent,
  getLevelShopDiscountPct,
  getStudentSundayEventEarnedCoins,
  getSundayEventStatus,
} from './src/data/sundayEvent';
import type { QuizResultRecord, StudentProfile } from './src/types/quiz';

dotenv.config();

let cachedAiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  if (!cachedAiClient) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const RESULTS_FILE = path.join(DATA_DIR, 'results.json');
const CONFIG_FILE = path.join(DATA_DIR, 'config.json');
const STUDENTS_FILE = path.join(DATA_DIR, 'students.json');

interface ParentMonitorConfig {
  parentName: string;
  targetScore: number;
  encouragementNote: string;
  enforceSchedule: boolean;
}

const DEFAULT_CONFIG: ParentMonitorConfig = {
  parentName: 'Ayah & Bunda',
  targetScore: 80,
  encouragementNote: 'Semangat belajarnya, nak! Kerjakan pelan-pelan dan teliti ya!',
  enforceSchedule: true,
};

type AvatarPartSlot =
  | 'skinTone'
  | 'hairOrHat'
  | 'glasses'
  | 'face'
  | 'shirt'
  | 'pants'
  | 'backItem'
  | 'background'
  | 'pet'
  | 'emote';

interface Avatar3DRecord {
  skinTone: string;
  hairOrHat: string;
  glasses: string;
  face: string;
  shirt: string;
  pants: string;
  backItem: string;
  background: string;
  pet: string;
  equippedEmote: string;
}

interface StudentProfileRecord {
  id: string;
  name: string;
  coins: number;
  totalCoinsEarned: number;
  shopDiscountSaved?: number;
  totalXp: number;
  unlockedItems: string[];
  equippedAccessory: string;
  equippedFrame: string;
  avatar3d: Avatar3DRecord;
  clearedLevels: Record<string, string[]>;
  achievements?: string[];
  lockToken: string;
  createdAt: string;
}

interface QuizResultPayload {
  id: string;
  studentId?: string;
  studentName: string;
  subjectId: string;
  subjectTitle: string;
  mode: 'inti' | 'lengkap';
  levelId?: string;
  levelTitle?: string;
  score: number;
  correctCount: number;
  totalGraded: number;
  stars: number;
  xpEarned: number;
  baseXpAttempted?: number;
  xpStatus?: 'completed_first_attempt' | 'repeat_no_xp';
  xpCappedReason?: 'stage_claimed' | 'subject_completed';
  coinsEarned?: number;
  coinsCappedReason?: 'repeat_stage_no_farm' | 'event_cap_5000';
  improvementDelta?: number;
  rankingPoints?: number;
  maxStreak: number;
  durationSeconds: number;
  weakTopics: string[];
  strongTopics: string[];
  uraianCount: number;
  completedAt: string;
}

type LiveActivityEventType =
  | 'quiz_start'
  | 'quiz_complete'
  | 'badge_unlock'
  | 'pet_unlock'
  | 'item_unlock'
  | 'milestone_boss'
  | 'milestone_record'
  | 'perfect_score';

interface LiveActivityStyleMeta {
  ringHex: string;
  equippedFrame?: string;
  avatar3d?: Avatar3DRecord;
  level?: number;
  petId?: string;
  shirtId?: string;
  hatId?: string;
  backItem?: string;
  badgeText?: string;
  rarityTier?: 'common' | 'special' | 'exclusive' | 'rare';
  isExclusive?: boolean;
  isDragon?: boolean;
}

interface LiveActivityEvent {
  id: string;
  type: LiveActivityEventType;
  studentId: string;
  studentName: string;
  subjectId?: string;
  subjectTitle?: string;
  levelTitle?: string;
  itemName?: string;
  badgeTitle?: string;
  score?: number;
  message: string;
  styleMeta: LiveActivityStyleMeta;
  createdAt: string;
}

const FRAME_RING_HEX: Record<string, string> = {
  frame_default: '#CBD5E1',
  frame_sukma_hijau: '#16A34A',
  frame_sukma_oranye: '#EA580C',
  frame_sukma_batik: '#0EA5E9',
  frame_sukma_pink: '#DB2777',
  frame_sukma_pramuka: '#92400E',
  frame_rocket: '#0284C7',
  frame_owl: '#059669',
  frame_lion: '#D97706',
  frame_galaxy: '#7C3AED',
  frame_neon_cyber: '#06B6D4',
  frame_royal_batik: '#B45309',
  frame_champion: '#E11D48',
  frame_dragon_fire: '#EA580C',
};

const FRAME_SHORT_LABELS: Record<string, string> = {
  frame_sukma_hijau: 'Zamrud SUKMA',
  frame_sukma_oranye: 'Mentari SUKMA',
  frame_sukma_batik: 'Batik SUKMA',
  frame_sukma_pink: 'Sakura SUKMA',
  frame_sukma_pramuka: 'Pandu SUKMA',
  frame_rocket: 'Roket Biru',
  frame_owl: 'Zamrud Bijak',
  frame_lion: 'Singa Emas',
  frame_galaxy: 'Bintang Ungu',
  frame_neon_cyber: 'Cyber Hologram',
  frame_royal_batik: 'Batik Emas',
  frame_champion: 'Juara Pelangi',
  frame_dragon_fire: 'Naga Pelangi',
};

const PET_SHORT_LABELS: Record<string, string> = {
  pet_dragon_fire: 'Naga Api',
  pet_dove_indo: 'Merpati Pustaka',
  pet_owl_math: 'Hantu Math',
  pet_chameleon_ipas: 'Bunglon IPAS',
  pet_fox_eng: 'Rubah Eng',
  pet_canary_music: 'Kenari Nada',
  pet_cheetah_pjok: 'Citah PJOK',
  pet_deer_jawa: 'Kancil Jawa',
  pet_garuda_pkn: 'Garuda PKN',
  pet_camel_pai: 'Unta Hikmah',
};

const SHIRT_SHORT_LABELS: Record<string, string> = {
  shirt_sukma_hijau: 'SUKMA Zamrud',
  shirt_sukma_oranye: 'SUKMA Mentari',
  shirt_sukma_batik: 'SUKMA Batik',
  shirt_sukma_pink: 'SUKMA Sakura',
  shirt_sukma_pramuka: 'SUKMA Pandu',
  shirt_superhero: 'Superhero',
  shirt_astronaut: 'Astronot',
  shirt_ninja: 'Ninja',
  shirt_scientist: 'Ilmuwan',
  shirt_batik_gold: 'Batik Emas',
};

function buildLiveStyleMeta(
  student?: Pick<StudentProfileRecord, 'name' | 'equippedFrame' | 'avatar3d' | 'totalXp'> | null,
): LiveActivityStyleMeta {
  const frame = student?.equippedFrame || 'frame_default';
  const resolvedAvatar = student
    ? resolveAvatar3d(student.name || 'Juara', student.avatar3d)
    : undefined;
  const petId = resolvedAvatar?.pet && resolvedAvatar.pet !== 'pet_none' ? resolvedAvatar.pet : undefined;
  const shirtId = resolvedAvatar?.shirt;
  const hatId = resolvedAvatar?.hairOrHat;
  const backItem = resolvedAvatar?.backItem;
  const glasses = resolvedAvatar?.glasses;
  const bg = resolvedAvatar?.background;
  const emote = resolvedAvatar?.equippedEmote;
  const level = student ? getLevelInfo(student.totalXp || 0).level : 1;

  const isDragon = petId === 'pet_dragon_fire' || frame === 'frame_dragon_fire' || bg === 'bg_dragon_lair';
  const isRare = Boolean(
    isDragon ||
      frame === 'frame_champion' ||
      hatId === 'hat_crown' ||
      backItem === 'back_jetpack' ||
      emote === 'emote_viral_hop',
  );
  const isExclusive = Boolean(
    isRare ||
      petId === 'pet_garuda_pkn' ||
      petId === 'pet_camel_pai' ||
      frame === 'frame_neon_cyber' ||
      frame === 'frame_royal_batik' ||
      frame === 'frame_sukma_batik' ||
      frame === 'frame_sukma_pramuka' ||
      shirtId === 'shirt_sukma_batik' ||
      shirtId === 'shirt_sukma_pramuka' ||
      shirtId === 'shirt_superhero' ||
      shirtId === 'shirt_astronaut' ||
      shirtId === 'shirt_batik_gold' ||
      hatId === 'hat_astro' ||
      glasses === 'glasses_vr' ||
      backItem === 'back_wings' ||
      emote === 'emote_jedag_jedug' ||
      bg === 'bg_galaxy_stars' ||
      bg === 'bg_gold_podium',
  );
  const rarityTier: 'common' | 'special' | 'exclusive' | 'rare' = isRare
    ? 'rare'
    : isExclusive
      ? 'exclusive'
      : petId ||
          (shirtId && shirtId.startsWith('shirt_sukma_')) ||
          frame !== 'frame_default' ||
          emote === 'emote_kicau_mania' ||
          emote === 'emote_pacu_aura'
        ? 'special'
        : 'common';

  const badgeText = isDragon
    ? 'Naga Api'
    : petId && PET_SHORT_LABELS[petId]
      ? PET_SHORT_LABELS[petId]
      : (shirtId && SHIRT_SHORT_LABELS[shirtId]) || FRAME_SHORT_LABELS[frame];

  return {
    ringHex: FRAME_RING_HEX[frame] || '#0284C7',
    equippedFrame: frame,
    avatar3d: resolvedAvatar,
    level,
    petId,
    shirtId,
    hatId,
    backItem,
    badgeText,
    rarityTier,
    isExclusive,
    isDragon,
  };
}

// Authoritative Shop Price & Slot Table (synced with src/data/shopCatalog.ts)
interface ShopMetaEntry {
  price: number;
  slot: 'frame' | 'avatar';
  avatarPart?: AvatarPartSlot;
  avatarValue?: string;
  label?: string;
  exclusive?: boolean;
  autoUnlockItems?: string[];
  autoEquipAvatar?: Partial<Avatar3DRecord>;
}

const SHOP_ITEM_META: Record<string, ShopMetaEntry> = {
  // Profile Frames (including 5 SUKMA frames)
  frame_sukma_hijau: { price: 500, slot: 'frame', label: 'Bingkai Zamrud SUKMA' },
  frame_sukma_oranye: { price: 550, slot: 'frame', label: 'Bingkai Mentari SUKMA' },
  frame_sukma_batik: { price: 1000, slot: 'frame', label: 'Bingkai Batik SUKMA', exclusive: true },
  frame_sukma_pink: { price: 600, slot: 'frame', label: 'Bingkai Sakura SUKMA' },
  frame_sukma_pramuka: { price: 1000, slot: 'frame', label: 'Bingkai Pandu SUKMA', exclusive: true },
  frame_rocket: { price: 250, slot: 'frame', label: 'Bingkai Roket Biru' },
  frame_owl: { price: 400, slot: 'frame', label: 'Bingkai Zamrud Bijak' },
  frame_lion: { price: 650, slot: 'frame', label: 'Bingkai Singa Emas' },
  frame_galaxy: { price: 800, slot: 'frame', label: 'Bingkai Bintang Galaksi' },
  frame_neon_cyber: { price: 1100, slot: 'frame', label: 'Bingkai Cyber Hologram', exclusive: true },
  frame_royal_batik: { price: 1200, slot: 'frame', label: 'Bingkai Batik Emas', exclusive: true },
  frame_champion: { price: 1500, slot: 'frame', label: 'Bingkai Piala Agung', exclusive: true },
  frame_dragon_fire: { price: 1750, slot: 'frame', label: 'Bingkai Naga Pelangi', exclusive: true },
  // 3D Avatar Hats
  av_hat_cap: { price: 150, slot: 'avatar', avatarPart: 'hairOrHat', avatarValue: 'hat_cap', label: 'Topi Baseball 3D' },
  av_hat_cat_ears: { price: 250, slot: 'avatar', avatarPart: 'hairOrHat', avatarValue: 'hat_cat_ears', label: 'Bandana Kucing 3D' },
  av_hat_headset: { price: 400, slot: 'avatar', avatarPart: 'hairOrHat', avatarValue: 'hat_headset', label: 'Headset Gaming 3D' },
  av_hat_wizard: { price: 700, slot: 'avatar', avatarPart: 'hairOrHat', avatarValue: 'hat_wizard', label: 'Topi Penyihir Bintang 3D' },
  av_hat_astro: { price: 1000, slot: 'avatar', avatarPart: 'hairOrHat', avatarValue: 'hat_astro', label: 'Helm Astronot 3D', exclusive: true },
  av_hat_crown: { price: 1500, slot: 'avatar', avatarPart: 'hairOrHat', avatarValue: 'hat_crown', label: 'Mahkota Raja Juara 3D', exclusive: true },
  // 3D Glasses
  av_glasses_smart: { price: 150, slot: 'avatar', avatarPart: 'glasses', avatarValue: 'glasses_smart', label: 'Kacamata Cendekia 3D' },
  av_glasses_cool: { price: 250, slot: 'avatar', avatarPart: 'glasses', avatarValue: 'glasses_cool', label: 'Kacamata Hitam Keren 3D' },
  av_glasses_star: { price: 550, slot: 'avatar', avatarPart: 'glasses', avatarValue: 'glasses_star', label: 'Kacamata Bintang Pop 3D' },
  av_glasses_vr: { price: 1000, slot: 'avatar', avatarPart: 'glasses', avatarValue: 'glasses_vr', label: 'Visor Cyber VR 3D', exclusive: true },
  // 3D Faces
  av_face_cool: { price: 200, slot: 'avatar', avatarPart: 'face', avatarValue: 'face_cool', label: 'Ekspresi Percaya Diri' },
  av_face_star: { price: 350, slot: 'avatar', avatarPart: 'face', avatarValue: 'face_star', label: 'Mata Bintang Berbinar' },
  // 3D Shirts (including 5 SUKMA uniforms)
  av_shirt_sukma_hijau: { price: 500, slot: 'avatar', avatarPart: 'shirt', avatarValue: 'shirt_sukma_hijau', label: 'Seragam Zamrud SUKMA' },
  av_shirt_sukma_oranye: { price: 550, slot: 'avatar', avatarPart: 'shirt', avatarValue: 'shirt_sukma_oranye', label: 'Seragam Mentari SUKMA' },
  av_shirt_sukma_batik: { price: 1000, slot: 'avatar', avatarPart: 'shirt', avatarValue: 'shirt_sukma_batik', label: 'Seragam Batik SUKMA', exclusive: true },
  av_shirt_sukma_pink: { price: 600, slot: 'avatar', avatarPart: 'shirt', avatarValue: 'shirt_sukma_pink', label: 'Seragam Sakura SUKMA' },
  av_shirt_sukma_pramuka: { price: 1000, slot: 'avatar', avatarPart: 'shirt', avatarValue: 'shirt_sukma_pramuka', label: 'Seragam Pandu SUKMA', exclusive: true },
  av_shirt_hoodie_purple: { price: 350, slot: 'avatar', avatarPart: 'shirt', avatarValue: 'shirt_hoodie_purple', label: 'Hoodie Ungu Bintang' },
  av_shirt_batik_gold: { price: 1000, slot: 'avatar', avatarPart: 'shirt', avatarValue: 'shirt_batik_gold', label: 'Kemeja Batik Emas', exclusive: true },
  av_shirt_scientist: { price: 650, slot: 'avatar', avatarPart: 'shirt', avatarValue: 'shirt_scientist', label: 'Jas Ilmuwan Cilik' },
  av_shirt_ninja: { price: 750, slot: 'avatar', avatarPart: 'shirt', avatarValue: 'shirt_ninja', label: 'Kostum Ninja Biru' },
  av_shirt_superhero: { price: 1050, slot: 'avatar', avatarPart: 'shirt', avatarValue: 'shirt_superhero', label: 'Kostum Superhero Merah', exclusive: true },
  av_shirt_astronaut: { price: 1150, slot: 'avatar', avatarPart: 'shirt', avatarValue: 'shirt_astronaut', label: 'Seragam Astronot Antariksa', exclusive: true },
  // 3D Back Gear
  av_back_backpack: { price: 200, slot: 'avatar', avatarPart: 'backItem', avatarValue: 'back_backpack', label: 'Ransel Petualang 3D' },
  av_back_cape: { price: 500, slot: 'avatar', avatarPart: 'backItem', avatarValue: 'back_cape', label: 'Jubah Pahlawan Emas 3D' },
  av_back_guitar: { price: 650, slot: 'avatar', avatarPart: 'backItem', avatarValue: 'back_guitar', label: 'Gitar Bintang Pop 3D' },
  av_back_wings: { price: 1000, slot: 'avatar', avatarPart: 'backItem', avatarValue: 'back_wings', label: 'Sayap Emas Penjelajah 3D', exclusive: true },
  av_back_jetpack: { price: 1500, slot: 'avatar', avatarPart: 'backItem', avatarValue: 'back_jetpack', label: 'Jetpack Roket Turbo 3D', exclusive: true },
  // 3D Profile Backgrounds
  av_bg_sukma_blue: { price: 250, slot: 'avatar', avatarPart: 'background', avatarValue: 'bg_sukma_blue', label: 'Latar Studio Biru SUKMA' },
  av_bg_sukma_park: { price: 350, slot: 'avatar', avatarPart: 'background', avatarValue: 'bg_sukma_park', label: 'Latar Taman Sekolah SUKMA' },
  av_bg_aurora_magic: { price: 750, slot: 'avatar', avatarPart: 'background', avatarValue: 'bg_aurora_magic', label: 'Latar Aurora Ajaib' },
  av_bg_galaxy_stars: { price: 1000, slot: 'avatar', avatarPart: 'background', avatarValue: 'bg_galaxy_stars', label: 'Latar Galaksi Bintang Juara', exclusive: true },
  av_bg_gold_podium: { price: 1100, slot: 'avatar', avatarPart: 'background', avatarValue: 'bg_gold_podium', label: 'Latar Panggung Emas SUKMA', exclusive: true },
  av_bg_dragon_lair: { price: 1500, slot: 'avatar', avatarPart: 'background', avatarValue: 'bg_dragon_lair', label: 'Latar Sarang Naga Vulkanik', exclusive: true },
  // 3D Companion Pets
  av_pet_dragon_fire: {
    price: 1500,
    slot: 'avatar',
    avatarPart: 'pet',
    avatarValue: 'pet_dragon_fire',
    label: 'Naga Api Legendaris',
    exclusive: true,
    autoUnlockItems: ['av_bg_dragon_lair'],
    autoEquipAvatar: { background: 'bg_dragon_lair' },
  },
  av_pet_dove_indo: { price: 550, slot: 'avatar', avatarPart: 'pet', avatarValue: 'pet_dove_indo', label: 'Merpati Pustaka (B. Indonesia)' },
  av_pet_owl_math: { price: 600, slot: 'avatar', avatarPart: 'pet', avatarValue: 'pet_owl_math', label: 'Burung Hantu Kalkulator (Matematika)' },
  av_pet_chameleon_ipas: { price: 650, slot: 'avatar', avatarPart: 'pet', avatarValue: 'pet_chameleon_ipas', label: 'Bunglon Sains (IPAS)' },
  av_pet_fox_eng: { price: 650, slot: 'avatar', avatarPart: 'pet', avatarValue: 'pet_fox_eng', label: 'Rubah Cendekia (B. Inggris)' },
  av_pet_canary_music: { price: 650, slot: 'avatar', avatarPart: 'pet', avatarValue: 'pet_canary_music', label: 'Kenari Harmoni (Seni Musik)' },
  av_pet_cheetah_pjok: { price: 750, slot: 'avatar', avatarPart: 'pet', avatarValue: 'pet_cheetah_pjok', label: 'Citah Lari (PJOK)' },
  av_pet_deer_jawa: { price: 750, slot: 'avatar', avatarPart: 'pet', avatarValue: 'pet_deer_jawa', label: 'Kancil Aksara (B. Jawa)' },
  av_pet_garuda_pkn: { price: 1000, slot: 'avatar', avatarPart: 'pet', avatarValue: 'pet_garuda_pkn', label: 'Garuda Cilik (Pend. Pancasila)', exclusive: true },
  av_pet_camel_pai: { price: 1000, slot: 'avatar', avatarPart: 'pet', avatarValue: 'pet_camel_pai', label: 'Unta Gurun Hikmah (PAI & B. Arab)', exclusive: true },
  // Viral Dance Emotes
  av_emote_kicau_mania: { price: 550, slot: 'avatar', avatarPart: 'emote', avatarValue: 'emote_kicau_mania', label: 'Joget Kicau Mania Viral' },
  av_emote_pacu_aura: { price: 800, slot: 'avatar', avatarPart: 'emote', avatarValue: 'emote_pacu_aura', label: 'Joget Pacu Jalur Aura' },
  av_emote_jedag_jedug: { price: 1050, slot: 'avatar', avatarPart: 'emote', avatarValue: 'emote_jedag_jedug', label: 'Joget Jedag-Jedug Eksklusif', exclusive: true },
  av_emote_viral_hop: { price: 1550, slot: 'avatar', avatarPart: 'emote', avatarValue: 'emote_viral_hop', label: 'Joget Bintang Super Langka', exclusive: true },
};

const FREE_AVATAR_VALUES: Record<AvatarPartSlot, Set<string>> = {
  skinTone: new Set(['tone_warm', 'tone_fair', 'tone_tan', 'tone_caramel', 'tone_mint_bot']),
  hairOrHat: new Set(['hair_spiky', 'hair_bob', 'hair_curly', 'hat_none']),
  glasses: new Set(['glasses_none']),
  face: new Set(['face_happy', 'face_wink', 'face_smile_blush']),
  shirt: new Set(['shirt_sky', 'shirt_emerald', 'shirt_amber', 'shirt_rose']),
  pants: new Set([
    'pants_navy',
    'pants_denim',
    'pants_charcoal',
    'pants_emerald',
    'pants_sukma_hijau',
    'pants_sukma_oranye',
    'pants_sukma_putih',
    'pants_sukma_magenta',
    'pants_sukma_coklat',
  ]),
  backItem: new Set(['back_none']),
  background: new Set(['bg_sky_arena', 'bg_mint_class', 'bg_sunset_warm', 'bg_night_stars']),
  pet: new Set(['pet_none']),
  emote: new Set(['idle', 'wave', 'dance', 'cheer']),
};

function getDefaultAvatarForName(name: string): Avatar3DRecord {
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

function resolveAvatar3d(name: string, partial?: Partial<Avatar3DRecord> | null): Avatar3DRecord {
  const fallback = getDefaultAvatarForName(name || 'Juara');
  if (!partial || typeof partial !== 'object') return fallback;
  return {
    skinTone: typeof partial.skinTone === 'string' ? partial.skinTone : fallback.skinTone,
    hairOrHat: typeof partial.hairOrHat === 'string' ? partial.hairOrHat : fallback.hairOrHat,
    glasses: typeof partial.glasses === 'string' ? partial.glasses : fallback.glasses,
    face: typeof partial.face === 'string' ? partial.face : fallback.face,
    shirt: typeof partial.shirt === 'string' ? partial.shirt : fallback.shirt,
    pants: typeof partial.pants === 'string' ? partial.pants : fallback.pants,
    backItem: typeof partial.backItem === 'string' ? partial.backItem : fallback.backItem,
    background: typeof partial.background === 'string' ? partial.background : fallback.background,
    pet: typeof partial.pet === 'string' ? partial.pet : fallback.pet,
    equippedEmote: typeof partial.equippedEmote === 'string' ? partial.equippedEmote : fallback.equippedEmote,
  };
}

function sanitizeStarterAvatar3d(name: string, raw?: Partial<Avatar3DRecord> | null): Avatar3DRecord {
  const base = getDefaultAvatarForName(name);
  if (!raw || typeof raw !== 'object') return base;
  return {
    skinTone: FREE_AVATAR_VALUES.skinTone.has(String(raw.skinTone)) ? String(raw.skinTone) : base.skinTone,
    hairOrHat: FREE_AVATAR_VALUES.hairOrHat.has(String(raw.hairOrHat)) ? String(raw.hairOrHat) : base.hairOrHat,
    glasses: FREE_AVATAR_VALUES.glasses.has(String(raw.glasses)) ? String(raw.glasses) : base.glasses,
    face: FREE_AVATAR_VALUES.face.has(String(raw.face)) ? String(raw.face) : base.face,
    shirt: FREE_AVATAR_VALUES.shirt.has(String(raw.shirt)) ? String(raw.shirt) : base.shirt,
    pants: FREE_AVATAR_VALUES.pants.has(String(raw.pants)) ? String(raw.pants) : base.pants,
    backItem: 'back_none',
    background: FREE_AVATAR_VALUES.background.has(String(raw.background))
      ? String(raw.background)
      : base.background,
    pet: 'pet_none',
    equippedEmote: FREE_AVATAR_VALUES.emote.has(String(raw.equippedEmote))
      ? String(raw.equippedEmote)
      : base.equippedEmote,
  };
}

function ensureDataFiles() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(RESULTS_FILE)) {
    fs.writeFileSync(RESULTS_FILE, JSON.stringify([], null, 2), 'utf8');
  }
  if (!fs.existsSync(CONFIG_FILE)) {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(DEFAULT_CONFIG, null, 2), 'utf8');
  }
  if (!fs.existsSync(STUDENTS_FILE)) {
    fs.writeFileSync(STUDENTS_FILE, JSON.stringify([], null, 2), 'utf8');
  }
}

function readConfig(): ParentMonitorConfig {
  ensureDataFiles();
  try {
    const raw = fs.readFileSync(CONFIG_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      parentName:
        typeof parsed?.parentName === 'string' && parsed.parentName.trim()
          ? parsed.parentName.trim()
          : DEFAULT_CONFIG.parentName,
      targetScore:
        typeof parsed?.targetScore === 'number' && parsed.targetScore >= 50 && parsed.targetScore <= 100
          ? Math.round(parsed.targetScore)
          : DEFAULT_CONFIG.targetScore,
      encouragementNote:
        typeof parsed?.encouragementNote === 'string' && parsed.encouragementNote.trim()
          ? parsed.encouragementNote.trim()
          : DEFAULT_CONFIG.encouragementNote,
      enforceSchedule:
        typeof parsed?.enforceSchedule === 'boolean'
          ? parsed.enforceSchedule
          : DEFAULT_CONFIG.enforceSchedule,
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

function writeConfig(nextConfig: ParentMonitorConfig) {
  ensureDataFiles();
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(nextConfig, null, 2), 'utf8');
}

function readResults(): QuizResultPayload[] {
  ensureDataFiles();
  try {
    const raw = fs.readFileSync(RESULTS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeResults(items: QuizResultPayload[]) {
  ensureDataFiles();
  fs.writeFileSync(RESULTS_FILE, JSON.stringify(items.slice(0, 2500), null, 2), 'utf8');
}

function normalizeStudentName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, 40);
}

function makeStudentSlug(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `stu-${cleaned || Date.now()}`;
}

function generateLockToken(): string {
  return randomBytes(16).toString('hex');
}

function stripSecretStudentFields(stu: StudentProfileRecord): Omit<StudentProfileRecord, 'lockToken'> {
  const { lockToken: _hidden, ...publicFields } = stu;
  return publicFields;
}

function isParentPortalRequest(req: express.Request): boolean {
  return req.headers['x-parent-portal'] === '1';
}

function isAuthorizedForStudent(req: express.Request, student: StudentProfileRecord): boolean {
  if (isParentPortalRequest(req)) return true;
  const tokenHeader = req.headers['x-student-token'];
  return typeof tokenHeader === 'string' && tokenHeader.length > 0 && tokenHeader === student.lockToken;
}

function readStudents(): StudentProfileRecord[] {
  ensureDataFiles();
  let students: StudentProfileRecord[] = [];
  try {
    const raw = fs.readFileSync(STUDENTS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    students = Array.isArray(parsed) ? parsed : [];
  } catch {
    students = [];
  }

  let changed = false;

  // Backfill avatar3d and lockToken for existing students if missing
  students = students.map((stu) => {
    let nextStu = stu;
    if (!nextStu.lockToken || typeof nextStu.lockToken !== 'string') {
      changed = true;
      nextStu = { ...nextStu, lockToken: generateLockToken() };
    }
    if (!nextStu.avatar3d) {
      changed = true;
      nextStu = {
        ...nextStu,
        avatar3d: getDefaultAvatarForName(nextStu.name || 'Juara'),
      };
    } else {
      const resolved = resolveAvatar3d(nextStu.name, nextStu.avatar3d);
      if (
        resolved.skinTone !== nextStu.avatar3d.skinTone ||
        resolved.hairOrHat !== nextStu.avatar3d.hairOrHat ||
        resolved.glasses !== nextStu.avatar3d.glasses ||
        resolved.face !== nextStu.avatar3d.face ||
        resolved.shirt !== nextStu.avatar3d.shirt ||
        resolved.pants !== nextStu.avatar3d.pants ||
        resolved.backItem !== nextStu.avatar3d.backItem ||
        resolved.background !== nextStu.avatar3d.background ||
        resolved.pet !== nextStu.avatar3d.pet ||
        resolved.equippedEmote !== nextStu.avatar3d.equippedEmote
      ) {
        changed = true;
        nextStu = { ...nextStu, avatar3d: resolved };
      }
    }
    return nextStu;
  });

  // Hydrate any historical student names from results.json if missing from students.json (skipping deleted tombstones)
  const deletedSet = new Set(readDeletedUsernames(__dirname));
  const beforeLen = students.length;
  students = students.filter((s) => !deletedSet.has(getUsernameKey(s.name || '')));
  if (students.length !== beforeLen) changed = true;

  const results = readResults();
  for (const res of results) {
    const cleanName = normalizeStudentName(res.studentName || '');
    if (!cleanName || deletedSet.has(getUsernameKey(cleanName))) continue;
    const exists = students.some(
      (s) => s.name.toLowerCase() === cleanName.toLowerCase(),
    );
    if (!exists) {
      students.push({
        id: makeStudentSlug(cleanName),
        name: cleanName,
        coins: 40, // starter coin appreciation for historical sessions
        totalCoinsEarned: 40,
        totalXp: res.xpEarned || 0,
        unlockedItems: [],
        equippedAccessory: 'none',
        equippedFrame: 'frame_default',
        avatar3d: getDefaultAvatarForName(cleanName),
        clearedLevels: {},
        lockToken: generateLockToken(),
        createdAt: res.completedAt || new Date().toISOString(),
      });
      changed = true;
    }
  }
  if (changed) {
    writeStudents(students);
  }
  return students;
}

function writeStudents(items: StudentProfileRecord[]) {
  ensureDataFiles();
  fs.writeFileSync(STUDENTS_FILE, JSON.stringify(items, null, 2), 'utf8');
}

function computeRankingPoints(
  score: number,
  maxStreak: number,
  _improvementDelta: number = 0,
): number {
  return computeFairRankingPoints(score, maxStreak);
}

function sortLeaderboardEntries(items: QuizResultPayload[]) {
  return [...items].sort((a, b) => {
    const ptsA =
      typeof a.rankingPoints === 'number'
        ? a.rankingPoints
        : computeRankingPoints(a.score, a.maxStreak, a.improvementDelta || 0);
    const ptsB =
      typeof b.rankingPoints === 'number'
        ? b.rankingPoints
        : computeRankingPoints(b.score, b.maxStreak, b.improvementDelta || 0);
    if (ptsB !== ptsA) return ptsB - ptsA;
    if (b.score !== a.score) return b.score - a.score;
    if (b.xpEarned !== a.xpEarned) return b.xpEarned - a.xpEarned;
    if (a.durationSeconds !== b.durationSeconds) return a.durationSeconds - b.durationSeconds;
    return new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime();
  });
}

function buildSubjectLeaderboard(
  subjectId: string,
  modeFilter: string = 'all',
  scope: string = 'best',
) {
  const allResults = readResults();
  const completedSubjectsByStudent = new Map<string, Set<string>>();
  for (const r of allResults) {
    if (r.subjectId === SUNDAY_EVENT_ID) continue;
    const key = (r.studentName || '').trim().toLowerCase();
    if (!key) continue;
    let set = completedSubjectsByStudent.get(key);
    if (!set) {
      set = new Set<string>();
      completedSubjectsByStudent.set(key, set);
    }
    set.add(r.subjectId);
  }

  const isCombined = subjectId === 'all' || subjectId === 'gabungan';
  const all = isCombined
    ? allResults.filter((r) => r.subjectId !== SUNDAY_EVENT_ID)
    : allResults.filter((r) => r.subjectId === subjectId);
  const filtered =
    modeFilter === 'inti' || modeFilter === 'lengkap'
      ? all.filter((r) => r.mode === modeFilter)
      : modeFilter === 'pos-1' ||
          modeFilter === 'pos-2' ||
          modeFilter === 'pos-3' ||
          modeFilter === 'pos-4' ||
          modeFilter === 'boss'
        ? all.filter((r) => r.levelId === modeFilter)
        : all;

  const students = readStudents();
  const studentMap = new Map(
    students.map((s) => [s.name.trim().toLowerCase(), s]),
  );

  // Combined ranking across all completed subjects (per-student sum of best rankingPoints per distinct subject)
  if (isCombined && scope === 'best') {
    const byStudent = new Map<string, QuizResultPayload[]>();
    for (const item of filtered) {
      const key = (item.studentName || '').trim().toLowerCase();
      if (!key) continue;
      const list = byStudent.get(key);
      if (list) list.push(item);
      else byStudent.set(key, [item]);
    }

    const aggregated = Array.from(byStudent.entries()).map(([nameKey, attempts]) => {
      const sortedAttempts = sortLeaderboardEntries(attempts);
      const bestPerSubject = new Map<string, QuizResultPayload>();
      for (const att of sortedAttempts) {
        if (!bestPerSubject.has(att.subjectId)) {
          bestPerSubject.set(att.subjectId, att);
        }
      }

      const bestList = Array.from(bestPerSubject.values());
      const profile = studentMap.get(nameKey);
      const completedSet = completedSubjectsByStudent.get(nameKey) || new Set<string>();

      let totalRankingPoints = 0;
      let scoreSum = 0;
      let correctSum = 0;
      let gradedSum = 0;
      let durationSum = 0;
      let coinsSum = 0;
      for (const b of bestList) {
        const pts =
          typeof b.rankingPoints === 'number'
            ? b.rankingPoints
            : computeRankingPoints(b.score, b.maxStreak, b.improvementDelta || 0);
        totalRankingPoints += pts;
        scoreSum += b.score;
        correctSum += b.correctCount || 0;
        gradedSum += b.totalGraded || 0;
        durationSum += b.durationSeconds || 0;
        coinsSum += b.coinsEarned || 0;
      }

      const stuFair = computeFairSubjectXpSummary(attempts);
      const totalXp = stuFair.totalFairXp;
      const lvlInfo = getLevelInfo(totalXp);
      const maxStreak = attempts.reduce((acc, r) => Math.max(acc, r.maxStreak || 0), 0);
      const totalImprovement = attempts.reduce((acc, r) => acc + (r.improvementDelta || 0), 0);
      const avgScore = bestList.length > 0 ? Math.round(scoreSum / bestList.length) : 0;
      const latestCompletedAt = attempts.reduce((latest, r) => {
        return new Date(r.completedAt).getTime() > new Date(latest).getTime()
          ? r.completedAt
          : latest;
      }, attempts[0]?.completedAt || new Date().toISOString());

      return {
        id: `combined-${profile?.id || nameKey}`,
        studentId: profile?.id,
        studentName: profile?.name || attempts[0].studentName,
        subjectId: 'all',
        subjectTitle: `Gabungan ${bestList.length} Mapel`,
        mode: (modeFilter === 'lengkap' ? 'lengkap' : 'inti') as 'inti' | 'lengkap',
        levelTitle: `Gabungan ${bestList.length} Mapel`,
        score: avgScore,
        rankingPoints: totalRankingPoints,
        improvementDelta: totalImprovement,
        coinsEarned: coinsSum,
        correctCount: correctSum,
        totalGraded: gradedSum || 1,
        xpEarned: totalXp,
        maxStreak,
        durationSeconds: durationSum,
        stars: avgScore >= 85 ? 3 : avgScore >= 70 ? 2 : 1,
        completedAt: latestCompletedAt,
        equippedFrame: profile?.equippedFrame || 'frame_default',
        avatar3d: resolveAvatar3d(profile?.name || attempts[0].studentName, profile?.avatar3d),
        completedSubjects: Array.from(completedSet),
        earnedBadgeCount: completedSet.size,
        completedSubjectCount: bestList.length,
        level: lvlInfo.level,
        levelRankTitle: lvlInfo.title,
        levelBadgeName: lvlInfo.badgeName,
      };
    });

    aggregated.sort((a, b) => {
      if (b.rankingPoints !== a.rankingPoints) return b.rankingPoints - a.rankingPoints;
      if (b.completedSubjectCount !== a.completedSubjectCount) {
        return b.completedSubjectCount - a.completedSubjectCount;
      }
      if (b.score !== a.score) return b.score - a.score;
      if (b.xpEarned !== a.xpEarned) return b.xpEarned - a.xpEarned;
      return a.durationSeconds - b.durationSeconds;
    });

    // Include registered/logged-in student accounts without quiz results so they appear in ranks 4–10
    const rankedCombinedKeys = new Set(
      aggregated.map((item) => item.studentName.trim().toLowerCase()),
    );
    const unplayedStudents = students
      .filter((s) => !rankedCombinedKeys.has(s.name.trim().toLowerCase()))
      .sort((a, b) => {
        if ((b.totalXp || 0) !== (a.totalXp || 0)) return (b.totalXp || 0) - (a.totalXp || 0);
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      })
      .map((profile) => {
        const nameKey = profile.name.trim().toLowerCase();
        const completedSet = completedSubjectsByStudent.get(nameKey) || new Set<string>();
        const lvlInfo = getLevelInfo(profile.totalXp || 0);
        return {
          id: `combined-${profile.id}`,
          studentId: profile.id,
          studentName: profile.name,
          subjectId: 'all',
          subjectTitle: 'Belum ikut kuis',
          mode: (modeFilter === 'lengkap' ? 'lengkap' : 'inti') as 'inti' | 'lengkap',
          levelTitle: 'Belum ikut kuis',
          score: 0,
          rankingPoints: 0,
          improvementDelta: 0,
          coinsEarned: 0,
          correctCount: 0,
          totalGraded: 0,
          xpEarned: profile.totalXp || 0,
          maxStreak: 0,
          durationSeconds: 0,
          stars: 0,
          completedAt: profile.createdAt,
          equippedFrame: profile.equippedFrame || 'frame_default',
          avatar3d: resolveAvatar3d(profile.name, profile.avatar3d),
          completedSubjects: Array.from(completedSet),
          earnedBadgeCount: completedSet.size,
          completedSubjectCount: 0,
          level: lvlInfo.level,
          levelRankTitle: lvlInfo.title,
          levelBadgeName: lvlInfo.badgeName,
        };
      });

    const fullCombined = [...aggregated, ...unplayedStudents];

    return {
      subjectId: 'all',
      totalAttempts: filtered.length,
      entries: fullCombined.slice(0, 250).map((entry, idx) => ({
        ...entry,
        rank: idx + 1,
      })),
    };
  }

  const sorted = sortLeaderboardEntries(filtered);

  let selected = sorted;
  if (scope === 'best') {
    const seenNames = new Set<string>();
    selected = [];
    for (const item of sorted) {
      const key = item.studentName.trim().toLowerCase();
      if (!seenNames.has(key)) {
        seenNames.add(key);
        selected.push(item);
      }
    }
  }

  const rankedEntries = selected.map((entry, idx) => {
    const nameKey = entry.studentName.trim().toLowerCase();
    const profile = studentMap.get(nameKey);
    const completedSet = completedSubjectsByStudent.get(nameKey) || new Set<string>();
    const imp = entry.improvementDelta || 0;
    const pts =
      typeof entry.rankingPoints === 'number'
        ? entry.rankingPoints
        : computeRankingPoints(entry.score, entry.maxStreak, imp);

    const lvlInfo = getLevelInfo(profile?.totalXp || 0);

    return {
      ...entry,
      rank: idx + 1,
      rankingPoints: pts,
      improvementDelta: imp,
      coinsEarned: entry.coinsEarned || 0,
      equippedFrame: profile?.equippedFrame || 'frame_default',
      avatar3d: resolveAvatar3d(entry.studentName, profile?.avatar3d),
      completedSubjects: Array.from(completedSet),
      earnedBadgeCount: completedSet.size,
      level: lvlInfo.level,
      levelRankTitle: lvlInfo.title,
      levelBadgeName: lvlInfo.badgeName,
    };
  });

  if (scope === 'best') {
    const seenKeys = new Set(rankedEntries.map((e) => e.studentName.trim().toLowerCase()));
    const unplayed = students
      .filter((s) => !seenKeys.has(s.name.trim().toLowerCase()))
      .sort((a, b) => {
        if ((b.totalXp || 0) !== (a.totalXp || 0)) return (b.totalXp || 0) - (a.totalXp || 0);
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      })
      .map((profile) => {
        const nameKey = profile.name.trim().toLowerCase();
        const completedSet = completedSubjectsByStudent.get(nameKey) || new Set<string>();
        const lvlInfo = getLevelInfo(profile.totalXp || 0);
        return {
          id: `unplayed-${subjectId}-${profile.id}`,
          studentId: profile.id,
          studentName: profile.name,
          subjectId: isCombined ? 'all' : subjectId,
          subjectTitle: 'Belum ikut kuis',
          mode: (modeFilter === 'lengkap' ? 'lengkap' : 'inti') as 'inti' | 'lengkap',
          levelTitle: 'Belum ikut kuis',
          score: 0,
          rankingPoints: 0,
          improvementDelta: 0,
          coinsEarned: 0,
          correctCount: 0,
          totalGraded: 0,
          xpEarned: profile.totalXp || 0,
          maxStreak: 0,
          durationSeconds: 0,
          stars: 0,
          weakTopics: [],
          strongTopics: [],
          uraianCount: 0,
          completedAt: profile.createdAt,
          equippedFrame: profile.equippedFrame || 'frame_default',
          avatar3d: resolveAvatar3d(profile.name, profile.avatar3d),
          completedSubjects: Array.from(completedSet),
          earnedBadgeCount: completedSet.size,
          level: lvlInfo.level,
          levelRankTitle: lvlInfo.title,
          levelBadgeName: lvlInfo.badgeName,
        };
      });

    const combined = [...rankedEntries, ...unplayed].slice(0, 250).map((entry, idx) => ({
      ...entry,
      rank: idx + 1,
    }));

    return {
      subjectId: isCombined ? 'all' : subjectId,
      totalAttempts: filtered.length,
      entries: combined,
    };
  }

  return {
    subjectId: isCombined ? 'all' : subjectId,
    totalAttempts: filtered.length,
    entries: rankedEntries.slice(0, 250),
  };
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function mapSubjectTitleToId(title: string): string {
  const lower = title.toLowerCase();
  if (lower.includes('matematika')) return 'matematika';
  if (lower.includes('bahasa indonesia')) return 'bahasa-indonesia';
  if (lower.includes('ipas')) return 'ipas';
  if (lower.includes('bahasa inggris')) return 'bahasa-inggris';
  if (lower.includes('pancasila')) return 'pendidikan-pancasila';
  if (lower.includes('pjok')) return 'pjok';
  if (lower.includes('seni musik')) return 'seni-musik';
  if (lower.includes('bahasa jawa')) return 'bahasa-jawa';
  if (lower.includes('akidah')) return 'akidah-akhlak';
  if (lower.includes('fikih')) return 'fikih';
  if (lower.includes('hadis') || lower.includes('qur')) return 'quran-hadis';
  if (lower.includes('arab')) return 'bahasa-arab';
  if (lower.includes('ski')) return 'ski';
  if (lower.includes('aswaja')) return 'aswaja';
  return 'matematika';
}

function syncCsvRosterAndResults() {
  const csvPath = path.join(__dirname, 'public', 'assets', 'aistudio', LATEST_CSV_FILENAME);
  if (!fs.existsSync(csvPath)) return;

  try {
    const rawCsv = fs.readFileSync(csvPath, 'utf8');
    const lines = rawCsv.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length <= 1) return;

    const students = readStudents();
    const results = readResults();
    let studentsChanged = false;
    let resultsChanged = false;

    const findStudentIdx = (name: string) =>
      students.findIndex((s) => s.name.trim().toLowerCase() === name.trim().toLowerCase());

    const existingKeys = new Set(
      results.map(
        (r) =>
          `${r.studentName.trim().toLowerCase()}|${r.subjectId}|${r.score}|${r.durationSeconds}|${r.levelTitle || ''}`,
      ),
    );

    const addedResults: QuizResultPayload[] = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      if (cols.length < 12) continue;
      const [dateStr, rawName, subjectTitle, levelTitle, scoreStr, rankPtsStr, coinsStr, correctStr, totalStr, xpStr, streakStr, durationStr, weakStr] = cols;
      const cleanName = normalizeStudentName(rawName || '');
      if (!cleanName) continue;

      const subjectId = mapSubjectTitleToId(subjectTitle);
      const score = Math.max(0, Math.min(100, Math.round(Number(scoreStr) || 0)));
      const rankingPoints = Math.round(Number(rankPtsStr) || score);
      const coinsEarned = Math.max(0, Math.round(Number(coinsStr) || 0));
      const correctCount = Math.max(0, Math.round(Number(correctStr) || 0));
      const totalGraded = Math.max(1, Math.round(Number(totalStr) || 1));
      const xpEarned = Math.max(0, Math.round(Number(xpStr) || 0));
      const maxStreak = Math.max(0, Math.round(Number(streakStr) || 0));
      const durationSeconds = Math.max(0, Math.round(Number(durationStr) || 0));
      const weakTopics = (weakStr || '')
        .split('|')
        .map((s) => s.trim())
        .filter(Boolean);

      const levelLower = levelTitle.toLowerCase();
      let mode: 'inti' | 'lengkap' = 'inti';
      let levelId: string = 'pos-1';
      if (levelLower.includes('paket komplit')) {
        mode = 'lengkap';
        levelId = 'komplit';
      } else if (levelLower.includes('pos bos')) {
        mode = 'lengkap';
        levelId = 'boss';
      } else if (levelLower.includes('pos 3')) {
        levelId = 'pos-3';
      } else if (levelLower.includes('pos 2')) {
        levelId = 'pos-2';
      }

      // Parse "26/11/2026, 21.50.12" WIB (+07:00)
      let completedAt = new Date().toISOString();
      const dtMatch = /^(\d{2})\/(\d{2})\/(\d{4}),\s*(\d{2})\.(\d{2})\.(\d{2})$/.exec((dateStr || '').trim());
      if (dtMatch) {
        const [, dd, mm, yyyy, hh, min, ss] = dtMatch;
        const parsed = new Date(`${yyyy}-${mm}-${dd}T${hh}:${min}:${ss}+07:00`);
        if (!Number.isNaN(parsed.getTime())) {
          completedAt = parsed.toISOString();
        }
      }

      const key = `${cleanName.toLowerCase()}|${subjectId}|${score}|${durationSeconds}|${levelTitle}`;
      if (existingKeys.has(key)) continue;
      existingKeys.add(key);

      let stuIdx = findStudentIdx(cleanName);
      if (stuIdx === -1) {
        students.push({
          id: makeStudentSlug(cleanName),
          name: cleanName,
          coins: 0,
          totalCoinsEarned: 0,
          totalXp: 0,
          unlockedItems: [],
          equippedAccessory: 'none',
          equippedFrame: 'frame_default',
          avatar3d: getDefaultAvatarForName(cleanName),
          clearedLevels: {},
          lockToken: generateLockToken(),
          createdAt: completedAt,
        });
        stuIdx = students.length - 1;
        studentsChanged = true;
      }

      const stu = students[stuIdx];
      stu.coins += coinsEarned;
      stu.totalCoinsEarned += coinsEarned;
      stu.totalXp += xpEarned;
      if (score >= 60) {
        const prev = stu.clearedLevels[subjectId] || [];
        if (!prev.includes(levelId)) {
          stu.clearedLevels = { ...stu.clearedLevels, [subjectId]: [...prev, levelId] };
        }
      }
      studentsChanged = true;

      addedResults.push({
        id: `res-csv-${Date.parse(completedAt)}-${i}`,
        studentId: stu.id,
        studentName: stu.name,
        subjectId,
        subjectTitle,
        mode,
        levelId,
        levelTitle,
        score,
        correctCount,
        totalGraded,
        stars: score >= 85 ? 3 : score >= 65 ? 2 : 1,
        xpEarned,
        coinsEarned,
        improvementDelta: Math.max(0, rankingPoints - score - Math.min(20, maxStreak * 2)),
        rankingPoints,
        maxStreak,
        durationSeconds,
        weakTopics,
        strongTopics: [],
        uraianCount: mode === 'lengkap' ? 1 : 0,
        completedAt,
      });
      resultsChanged = true;
    }

    if (resultsChanged) {
      const merged = [...addedResults, ...results].sort(
        (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
      );
      writeResults(merged);
    }
    if (studentsChanged) {
      writeStudents(students);
    }
  } catch (err) {
    console.warn('CSV backfill skipped:', err);
  }
}

async function createServer() {
  ensureDataFiles();
  syncStudentsAndResultsByUsername(__dirname);
  const app = express();
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      res.header('Access-Control-Allow-Origin', origin);
      res.header('Vary', 'Origin');
      res.header('Access-Control-Allow-Credentials', 'true');
    }
    res.header('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
    res.header(
      'Access-Control-Allow-Headers',
      'Content-Type,Authorization,x-student-token,x-parent-portal',
    );
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });
  app.use(express.json({ limit: '4mb' }));

  const httpServer = createHttpServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  const LIVE_EVENTS_MAX = 25;
  const LIVE_EVENTS: LiveActivityEvent[] = [];
  const quizStartCooldown = new Map<string, number>();

  // Seed initial live activity feed strictly from latest real saved quiz results (no simulated events)
  {
    const initialResults = readResults().slice(0, 6);
    const initialStudents = readStudents();
    const stuById = new Map(initialStudents.map((s) => [s.id, s]));
    const stuByName = new Map(initialStudents.map((s) => [s.name.trim().toLowerCase(), s]));

    for (const r of initialResults) {
      const stu =
        (r.studentId ? stuById.get(r.studentId) : undefined) ||
        stuByName.get((r.studentName || '').trim().toLowerCase());
      const score = typeof r.score === 'number' ? r.score : 0;
      const isBoss = r.levelId === 'boss' && score >= 60;
      const isPerfect = score === 100;
      const evType: LiveActivityEventType = isPerfect
        ? 'perfect_score'
        : isBoss
          ? 'milestone_boss'
          : (r.improvementDelta || 0) >= 5
            ? 'milestone_record'
            : 'quiz_complete';
      const msg = isPerfect
        ? `${r.studentName} meraih Nilai Sempurna 100 di ${r.subjectTitle}!`
        : isBoss
          ? `${r.studentName} menaklukkan Tantangan Boss ${r.subjectTitle} (Skor ${score})!`
          : (r.improvementDelta || 0) >= 5
            ? `${r.studentName} mencetak rekor baru +${r.improvementDelta} poin di ${r.subjectTitle}!`
            : `${r.studentName} menuntaskan ${r.subjectTitle}${r.levelTitle ? ` · ${r.levelTitle}` : ''} (Skor ${score})!`;

      LIVE_EVENTS.push({
        id: `live-seed-${r.id}`,
        type: evType,
        studentId: stu?.id || r.studentId || r.studentName,
        studentName: r.studentName,
        subjectId: r.subjectId,
        subjectTitle: r.subjectTitle,
        levelTitle: r.levelTitle,
        score,
        message: msg,
        styleMeta: buildLiveStyleMeta(stu),
        createdAt: r.completedAt || new Date().toISOString(),
      });
    }
  }

  function broadcastLiveEvent(event: LiveActivityEvent) {
    LIVE_EVENTS.unshift(event);
    if (LIVE_EVENTS.length > LIVE_EVENTS_MAX) {
      LIVE_EVENTS.length = LIVE_EVENTS_MAX;
    }
    const payload = JSON.stringify({ type: 'event', event });
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  }

  wss.on('connection', (ws) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'init', events: LIVE_EVENTS }));
    }
  });

  app.get('/api/config', (_req, res) => {
    res.json(readConfig());
  });

  app.post('/api/config', (req, res) => {
    const current = readConfig();
    const parentName =
      typeof req.body?.parentName === 'string' && req.body.parentName.trim()
        ? req.body.parentName.trim().slice(0, 60)
        : current.parentName;
    const rawTarget = Number(req.body?.targetScore);
    const targetScore =
      !Number.isNaN(rawTarget) && rawTarget >= 50 && rawTarget <= 100
        ? Math.round(rawTarget)
        : current.targetScore;
    const encouragementNote =
      typeof req.body?.encouragementNote === 'string'
        ? req.body.encouragementNote.trim().slice(0, 200)
        : current.encouragementNote;
    const enforceSchedule =
      typeof req.body?.enforceSchedule === 'boolean'
        ? req.body.enforceSchedule
        : current.enforceSchedule;

    const updated: ParentMonitorConfig = {
      parentName,
      targetScore,
      encouragementNote,
      enforceSchedule,
    };
    writeConfig(updated);
    res.json(updated);
  });

  // Student roster & profile endpoints (public responses strip lockToken)
  app.get('/api/students', (_req, res) => {
    res.json({
      students: readStudents().map(stripSecretStudentFields),
      deletedUsernames: readDeletedUsernames(__dirname),
    });
  });

  // Parent-only full student list including lockToken for device binding / restore links
  app.get('/api/parent/students', (_req, res) => {
    res.json({
      students: readStudents(),
      deletedUsernames: readDeletedUsernames(__dirname),
    });
  });

  // Parent-only full JSON backup & restore (preserves students, coins, 3D avatars, results, config, lockTokens)
  app.get('/api/parent/backup', (_req, res) => {
    res.json({
      exportedAt: new Date().toISOString(),
      version: 1,
      config: readConfig(),
      students: readStudents(),
      results: readResults(),
    });
  });

  app.post('/api/parent/restore', (req, res) => {
    if (!isParentPortalRequest(req)) {
      res.status(403).json({ error: 'Hanya Orang Tua di Portal Pantau yang dapat memulihkan data cadangan.' });
      return;
    }

    const payload = req.body || {};
    if (!Array.isArray(payload.students) || !Array.isArray(payload.results)) {
      res.status(400).json({ error: 'Format file backup JSON tidak valid (students/results tidak ditemukan).' });
      return;
    }

    if (payload.config && typeof payload.config === 'object') {
      const current = readConfig();
      const rawTarget = Number(payload.config.targetScore);
      writeConfig({
        parentName:
          typeof payload.config.parentName === 'string' && payload.config.parentName.trim()
            ? payload.config.parentName.trim().slice(0, 60)
            : current.parentName,
        targetScore:
          !Number.isNaN(rawTarget) && rawTarget >= 50 && rawTarget <= 100
            ? Math.round(rawTarget)
            : current.targetScore,
        encouragementNote:
          typeof payload.config.encouragementNote === 'string'
            ? payload.config.encouragementNote.trim().slice(0, 200)
            : current.encouragementNote,
        enforceSchedule:
          typeof payload.config.enforceSchedule === 'boolean'
            ? payload.config.enforceSchedule
            : current.enforceSchedule,
      });
    }

    const rawStudents: unknown[] = Array.isArray(payload.students) ? payload.students : [];
    const sanitizedStudents: StudentProfileRecord[] = rawStudents
      .filter((s: unknown): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
      .map((s: Record<string, unknown>) => {
        const cleanName = normalizeStudentName(String(s.name || 'Juara'));
        return {
          id: typeof s.id === 'string' && s.id.trim() ? s.id.trim() : makeStudentSlug(cleanName),
          name: cleanName,
          coins: typeof s.coins === 'number' && Number.isFinite(s.coins) ? Math.max(0, Math.round(s.coins)) : 0,
          totalCoinsEarned:
            typeof s.totalCoinsEarned === 'number' && Number.isFinite(s.totalCoinsEarned)
              ? Math.max(0, Math.round(s.totalCoinsEarned))
              : 0,
          totalXp: typeof s.totalXp === 'number' && Number.isFinite(s.totalXp) ? Math.max(0, Math.round(s.totalXp)) : 0,
          unlockedItems: Array.isArray(s.unlockedItems) ? s.unlockedItems.map(String) : [],
          equippedAccessory: typeof s.equippedAccessory === 'string' ? s.equippedAccessory : 'none',
          equippedFrame: typeof s.equippedFrame === 'string' ? s.equippedFrame : 'frame_default',
          avatar3d: resolveAvatar3d(cleanName, s.avatar3d as Partial<Avatar3DRecord> | undefined),
          clearedLevels:
            s.clearedLevels && typeof s.clearedLevels === 'object' && !Array.isArray(s.clearedLevels)
              ? (s.clearedLevels as Record<string, string[]>)
              : {},
          achievements: Array.isArray(s.achievements)
            ? Array.from(new Set(s.achievements.map(String).filter(Boolean)))
            : [],
          lockToken:
            typeof s.lockToken === 'string' && s.lockToken.trim()
              ? s.lockToken.trim()
              : generateLockToken(),
          createdAt: typeof s.createdAt === 'string' ? s.createdAt : new Date().toISOString(),
        };
      });

    writeResults(payload.results as QuizResultPayload[]);
    writeStudents(sanitizedStudents);

    const nextStudents = readStudents();
    res.json({
      ok: true,
      restoredStudents: nextStudents.length,
      restoredResults: readResults().length,
      config: readConfig(),
      students: nextStudents.map(stripSecretStudentFields),
      results: readResults(),
    });
  });

  app.get('/api/sunday-event/status', (req, res) => {
    const status = getSundayEventStatus();
    const eligibleSubjects = getEligiblePastSubjectsForSundayEvent(status.eventDateIso);
    const studentIdParam = typeof req.query.studentId === 'string' ? req.query.studentId.trim() : '';

    let studentProgress: {
      studentId: string;
      level: number;
      discountPct: number;
      earnedToday: number;
      remainingCoins: number;
      maxCoins: number;
    } | null = null;

    if (studentIdParam) {
      const students = readStudents();
      const found = students.find((s) => s.id === studentIdParam);
      if (found) {
        const stuResults = readResults().filter(
          (r) =>
            r.studentId === found.id ||
            getUsernameKey(r.studentName) === getUsernameKey(found.name),
        );
        const fairXp =
          stuResults.length > 0
            ? computeFairSubjectXpSummary(stuResults).totalFairXp
            : Math.max(0, found.totalXp || 0);
        const lvl = getLevelInfo(fairXp).level;
        const earnedToday = getStudentSundayEventEarnedCoins(
          stuResults as unknown as QuizResultRecord[],
          status.eventDateIso,
        );
        studentProgress = {
          studentId: found.id,
          level: lvl,
          discountPct: getLevelShopDiscountPct(lvl, status.isActive),
          earnedToday,
          remainingCoins: Math.max(0, SUNDAY_EVENT_MAX_COINS - earnedToday),
          maxCoins: SUNDAY_EVENT_MAX_COINS,
        };
      }
    }

    res.json({
      ...status,
      eligibleSubjectIds: eligibleSubjects.map((s) => s.id),
      eligibleSubjectNames: eligibleSubjects.map((s) => s.shortTitle),
      maxCoins: SUNDAY_EVENT_MAX_COINS,
      perLevelDiscountTiers: SHOP_DISCOUNT_TIERS,
      studentProgress,
    });
  });

  app.post('/api/students', (req, res) => {
    const cleanName = normalizeStudentName(String(req.body?.name || ''));
    if (cleanName.length < 2) {
      res.status(400).json({ error: 'Nama anak minimal 2 huruf.' });
      return;
    }

    const result = mergeStudentPassportByUsername(__dirname, {
      username: cleanName,
      starterAvatar: req.body?.avatar3d,
      confirmSync: isParentPortalRequest(req) || Boolean(req.body?.confirmSync),
      autoResume: isParentPortalRequest(req),
      passport: req.body?.passport,
    });

    if (result.status === 'deleted' || !result.student) {
      res.status(410).json({
        deleted: true,
        error: 'Profil anak ini telah dihapus oleh Orang Tua.',
        students: result.students.map(stripSecretStudentFields),
      });
      return;
    }

    if (result.status === 'needs_confirm' && result.preview) {
      res.json({
        needsConfirm: true,
        preview: result.preview,
        student: null,
        students: result.students.map(stripSecretStudentFields),
      });
      return;
    }

    res.json({
      student: stripSecretStudentFields(result.student),
      students: result.students.map(stripSecretStudentFields),
      results: result.results,
      lockToken: result.lockToken,
      existed: result.status !== 'created',
      status: result.status,
    });
  });

  // Portable cross-domain username sync & resume endpoint
  app.post('/api/students/sync-username', (req, res) => {
    const cleanName = normalizeStudentName(
      String(req.body?.username || req.body?.name || ''),
    );
    if (cleanName.length < 2) {
      res.status(400).json({ error: 'Username anak minimal 2 huruf.' });
      return;
    }

    const outcome = mergeStudentPassportByUsername(__dirname, {
      username: cleanName,
      passport: req.body?.passport,
      starterAvatar: req.body?.starterAvatar || req.body?.avatar3d,
      confirmSync: Boolean(req.body?.confirmSync) || isParentPortalRequest(req),
      autoResume: Boolean(req.body?.autoResume),
    });

    if (outcome.status === 'deleted' || !outcome.student) {
      res.status(410).json({
        deleted: true,
        status: 'deleted',
        error: 'Profil anak ini telah dihapus oleh Orang Tua.',
        students: outcome.students.map(stripSecretStudentFields),
      });
      return;
    }

    if (outcome.status === 'needs_confirm' && outcome.preview) {
      res.json({
        needsConfirm: true,
        preview: outcome.preview,
        student: null,
        students: outcome.students.map(stripSecretStudentFields),
      });
      return;
    }

    res.json({
      status: outcome.status,
      student: stripSecretStudentFields(outcome.student),
      students: outcome.students.map(stripSecretStudentFields),
      results: outcome.results,
      lockToken: outcome.lockToken,
    });
  });

  // Export portable student passport for cross-domain persistence
  app.get('/api/students/:id/passport', (req, res) => {
    const id = req.params.id;
    const students = readStudents();
    const student = students.find((s) => s.id === id);
    if (!student) {
      res.status(404).json({ error: 'Profil anak tidak ditemukan.' });
      return;
    }
    if (!isAuthorizedForStudent(req, student)) {
      res.status(403).json({ error: 'Tidak memiliki izin membaca paspor profil ini.' });
      return;
    }
    const stuKey = getUsernameKey(student.name);
    const stuResults = readResults().filter(
      (r) => r.studentId === student.id || getUsernameKey(r.studentName) === stuKey,
    );
    res.json({
      student: stripSecretStudentFields(student),
      results: stuResults,
      lockToken: student.lockToken,
      preview: buildStudentSyncPreview(student, stuResults),
    });
  });

  // Parent CSV re-sync trigger (idempotent against latest CSV)
  app.post('/api/parent/sync-csv', (req, res) => {
    if (!isParentPortalRequest(req)) {
      res.status(403).json({ error: 'Hanya Orang Tua di Portal Pantau yang dapat menjalankan sinkronisasi CSV.' });
      return;
    }
    const summary = syncStudentsAndResultsByUsername(__dirname);
    res.json({
      ok: true,
      summary,
      students: readStudents().map(stripSecretStudentFields),
      results: readResults(),
    });
  });

  // Parent cloud-merge endpoint (merges Firestore data back into centralized server store idempotently)
  app.post('/api/sync/cloud-merge', (req, res) => {
    if (!isParentPortalRequest(req)) {
      res.status(403).json({ error: 'Hanya Orang Tua di Portal Pantau yang dapat menggabungkan data Cloud.' });
      return;
    }

    const body = req.body || {};
    const incomingStudents: unknown[] = Array.isArray(body.students) ? body.students : [];
    const incomingResults: unknown[] = Array.isArray(body.results) ? body.results : [];
    const incomingDeleted: unknown[] = Array.isArray(body.deletedUsernames)
      ? body.deletedUsernames
      : [];

    for (const delName of incomingDeleted) {
      addDeletedUsernameTombstone(__dirname, String(delName || ''));
    }
    const deletedSet = new Set(readDeletedUsernames(__dirname));

    // 1. Merge students by canonical usernameKey (excluding deleted tombstones)
    const currentStudents = readStudents();
    const stuByKey = new Map<string, StudentProfileRecord>();
    for (const s of currentStudents) {
      const k = getUsernameKey(s.name);
      if (deletedSet.has(k)) continue;
      stuByKey.set(k, { ...s, id: makeCanonicalStudentId(s.name) });
    }

    for (const raw of incomingStudents) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Record<string, unknown>;
      const cleanName = normalizeStudentName(String(item.name || ''));
      if (cleanName.length < 2) continue;
      const key = getUsernameKey(cleanName);
      if (deletedSet.has(key)) continue;
      const canonicalId = makeCanonicalStudentId(cleanName);
      const existing = stuByKey.get(key);
      if (!existing) {
        const unlockedList = Array.isArray(item.unlockedItems)
          ? Array.from(new Set(item.unlockedItems.map(String)))
          : [];
        const totalCoinsEarnedVal = Math.max(
          0,
          Math.round(Number(item.totalCoinsEarned ?? item.coins) || 0),
        );
        const spent = computeUnlockedSpendCoins(unlockedList);
        const fairCoinsVal = Math.max(0, totalCoinsEarnedVal - spent);
        stuByKey.set(key, {
          id: canonicalId,
          name: cleanName,
          coins: Math.min(fairCoinsVal, Math.max(0, Math.round(Number(item.coins) || 0))) || fairCoinsVal,
          totalCoinsEarned: totalCoinsEarnedVal,
          totalXp: Math.max(0, Math.round(Number(item.totalXp) || 0)),
          unlockedItems: unlockedList,
          equippedAccessory: String(item.equippedAccessory || 'none'),
          equippedFrame: String(item.equippedFrame || 'frame_default'),
          avatar3d: resolveAvatar3d(cleanName, item.avatar3d as Partial<Avatar3DRecord> | undefined),
          clearedLevels:
            item.clearedLevels && typeof item.clearedLevels === 'object'
              ? (item.clearedLevels as Record<string, string[]>)
              : {},
          achievements: Array.isArray(item.achievements)
            ? Array.from(new Set(item.achievements.map(String).filter(Boolean)))
            : [],
          lockToken: generateLockToken(),
          createdAt: typeof item.createdAt === 'string' ? item.createdAt : new Date().toISOString(),
        });
      } else {
        const mergedCleared: Record<string, string[]> = { ...existing.clearedLevels };
        if (item.clearedLevels && typeof item.clearedLevels === 'object') {
          for (const [subId, arr] of Object.entries(item.clearedLevels as Record<string, unknown>)) {
            if (!Array.isArray(arr)) continue;
            mergedCleared[subId] = Array.from(
              new Set([...(mergedCleared[subId] || []), ...arr.map(String)]),
            );
          }
        }
        const mergedUnlocked = Array.from(
          new Set([
            ...existing.unlockedItems,
            ...(Array.isArray(item.unlockedItems) ? item.unlockedItems.map(String) : []),
          ]),
        );
        const mergedTotalCoinsEarned = Math.max(
          existing.totalCoinsEarned,
          Math.round(Number(item.totalCoinsEarned ?? item.coins) || 0),
        );
        const mergedDiscountSaved = Math.max(
          existing.shopDiscountSaved || 0,
          Math.max(0, Math.round(Number(item.shopDiscountSaved) || 0)),
        );
        const spentCoins = computeUnlockedSpendCoins(mergedUnlocked, mergedDiscountSaved);
        const fairCoins = Math.max(0, mergedTotalCoinsEarned - spentCoins);
        const incomingAvatar = resolveAvatar3d(
          cleanName,
          item.avatar3d as Partial<Avatar3DRecord> | undefined,
        );
        const preferIncomingAvatar =
          isCustomAvatar(incomingAvatar) && !isCustomAvatar(existing.avatar3d);
        const incomingFrame = String(item.equippedFrame || 'frame_default');
        const preferIncomingFrame =
          incomingFrame !== 'frame_default' && existing.equippedFrame === 'frame_default';

        stuByKey.set(key, {
          ...existing,
          coins: fairCoins,
          totalCoinsEarned: mergedTotalCoinsEarned,
          shopDiscountSaved: mergedDiscountSaved,
          unlockedItems: mergedUnlocked,
          equippedFrame: preferIncomingFrame ? incomingFrame : existing.equippedFrame,
          avatar3d: preferIncomingAvatar ? incomingAvatar : existing.avatar3d,
          clearedLevels: mergedCleared,
          achievements: Array.from(
            new Set([
              ...(existing.achievements || []),
              ...(Array.isArray(item.achievements) ? item.achievements.map(String) : []),
            ]),
          ),
        });
      }
    }

    // 2. Merge results with dedup signature (skipping deleted tombstones)
    const currentResults = readResults();
    const resMap = new Map<string, QuizResultPayload>();
    const sigSet = new Set<string>();
    const makeSig = (r: QuizResultPayload) => {
      const ts = r.completedAt ? Math.floor(Date.parse(r.completedAt) / 1000) : 0;
      return `${getUsernameKey(r.studentName)}|${r.subjectId}|${r.score}|${r.durationSeconds}|${String(r.levelTitle || '').trim()}|${ts}`;
    };

    for (const r of currentResults) {
      if (deletedSet.has(getUsernameKey(r.studentName || ''))) continue;
      resMap.set(r.id, r);
      sigSet.add(makeSig(r));
    }

    for (const raw of incomingResults) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Record<string, unknown>;
      const cleanName = normalizeStudentName(String(item.studentName || ''));
      if (!cleanName || !item.subjectId) continue;
      if (deletedSet.has(getUsernameKey(cleanName))) continue;
      const canonicalId = makeCanonicalStudentId(cleanName);
      const normalized: QuizResultPayload = {
        id: String(item.id || `res-cloud-${Date.now()}-${randomBytes(3).toString('hex')}`),
        studentId: canonicalId,
        studentName: stuByKey.get(getUsernameKey(cleanName))?.name || cleanName,
        subjectId: String(item.subjectId),
        subjectTitle: String(item.subjectTitle || item.subjectId),
        mode: item.mode === 'lengkap' ? 'lengkap' : 'inti',
        levelId: typeof item.levelId === 'string' ? item.levelId : undefined,
        levelTitle: typeof item.levelTitle === 'string' ? item.levelTitle : undefined,
        score: Math.max(0, Math.min(100, Math.round(Number(item.score) || 0))),
        correctCount: Math.max(0, Math.round(Number(item.correctCount) || 0)),
        totalGraded: Math.max(1, Math.round(Number(item.totalGraded) || 1)),
        stars: Math.max(1, Math.min(3, Math.round(Number(item.stars) || 1))),
        xpEarned: Math.max(0, Math.round(Number(item.xpEarned) || 0)),
        baseXpAttempted:
          typeof item.baseXpAttempted === 'number'
            ? Math.max(0, Math.round(item.baseXpAttempted))
            : undefined,
        xpCappedReason:
          item.xpCappedReason === 'stage_claimed' || item.xpCappedReason === 'subject_completed'
            ? item.xpCappedReason
            : undefined,
        xpStatus:
          item.xpStatus === 'completed_first_attempt' || item.xpStatus === 'repeat_no_xp'
            ? item.xpStatus
            : undefined,
        coinsEarned: Math.max(0, Math.round(Number(item.coinsEarned) || 0)),
        coinsCappedReason:
          item.coinsCappedReason === 'repeat_stage_no_farm' ||
          item.coinsCappedReason === 'event_cap_5000'
            ? item.coinsCappedReason
            : undefined,
        improvementDelta: Math.max(0, Math.round(Number(item.improvementDelta) || 0)),
        rankingPoints: computeFairRankingPoints(
          Math.max(0, Math.min(100, Math.round(Number(item.score) || 0))),
          Math.max(0, Math.round(Number(item.maxStreak) || 0)),
        ),
        maxStreak: Math.max(0, Math.round(Number(item.maxStreak) || 0)),
        durationSeconds: Math.max(0, Math.round(Number(item.durationSeconds) || 0)),
        weakTopics: Array.isArray(item.weakTopics) ? item.weakTopics.map(String) : [],
        strongTopics: Array.isArray(item.strongTopics) ? item.strongTopics.map(String) : [],
        uraianCount: Math.max(0, Math.round(Number(item.uraianCount) || 0)),
        completedAt:
          typeof item.completedAt === 'string' ? item.completedAt : new Date().toISOString(),
      };
      const sig = makeSig(normalized);
      if (resMap.has(normalized.id) || sigSet.has(sig)) continue;
      resMap.set(normalized.id, normalized);
      sigSet.add(sig);
    }

    const mergedResults = Array.from(resMap.values()).sort(
      (a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
    );

    const mergedStudents = Array.from(stuByKey.values());
    writeStudents(mergedStudents);
    writeResults(mergedResults);

    // Run full anti-cheat fair XP/Coin/Achievement normalization after cloud merge
    syncStudentsAndResultsByUsername(__dirname);

    res.json({
      ok: true,
      students: readStudents().map(stripSecretStudentFields),
      results: readResults(),
      config: readConfig(),
      deletedUsernames: readDeletedUsernames(__dirname),
    });
  });

  // Claim locked profile via parent-issued restore link (?masuk=<id>&token=<lockToken>)
  app.post('/api/students/claim', (req, res) => {
    const id = String(req.body?.id || '').trim();
    const token = String(req.body?.token || '').trim();
    if (!id || !token) {
      res.status(400).json({ error: 'Data klaim profil tidak lengkap.' });
      return;
    }
    const students = readStudents();
    const found = students.find((s) => s.id === id);
    if (!found) {
      res.status(404).json({ error: 'Profil anak tidak ditemukan.' });
      return;
    }
    if (found.lockToken !== token) {
      res.status(403).json({ error: 'Token kunci profil tidak cocok atau sudah direset Orang Tua.' });
      return;
    }
    res.json({
      student: stripSecretStudentFields(found),
      students: students.map(stripSecretStudentFields),
      lockToken: found.lockToken,
    });
  });

  // Parent-only username edit & optional lock reset
  app.patch('/api/parent/students/:id', (req, res) => {
    if (!isParentPortalRequest(req)) {
      res.status(403).json({ error: 'Hanya Orang Tua melalui Portal Pantau yang dapat mengubah username anak.' });
      return;
    }

    const id = req.params.id;
    const students = readStudents();
    const idx = students.findIndex((s) => s.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Profil anak tidak ditemukan.' });
      return;
    }

    const current = students[idx];
    const cleanName = normalizeStudentName(String(req.body?.name ?? current.name));
    if (cleanName.length < 2) {
      res.status(400).json({ error: 'Username anak minimal 2 huruf.' });
      return;
    }

    const collision = students.find(
      (s) => s.id !== id && s.name.toLowerCase() === cleanName.toLowerCase(),
    );
    if (collision) {
      res.status(409).json({ error: `Username "${cleanName}" sudah dipakai anak lain.` });
      return;
    }

    const oldName = current.name;
    const nextToken = req.body?.resetLockToken === true ? generateLockToken() : current.lockToken;
    const updatedStudent: StudentProfileRecord = {
      ...current,
      name: cleanName,
      lockToken: nextToken,
    };

    students[idx] = updatedStudent;
    writeStudents(students);

    // Sync historical quiz results so leaderboards, charts, and badges stay linked to the new username
    const results = readResults();
    let resultsChanged = false;
    const syncedResults = results.map((r) => {
      const matchById = r.studentId && r.studentId === id;
      const matchByOldName = r.studentName.trim().toLowerCase() === oldName.trim().toLowerCase();
      if (matchById || matchByOldName) {
        resultsChanged = true;
        return {
          ...r,
          studentId: id,
          studentName: cleanName,
        };
      }
      return r;
    });
    if (resultsChanged) {
      writeResults(syncedResults);
    }

    res.json({
      student: stripSecretStudentFields(updatedStudent),
      students: students.map(stripSecretStudentFields),
      parentStudents: students,
      results: syncedResults,
    });
  });

  app.delete('/api/students/:id', (req, res) => {
    if (!isParentPortalRequest(req)) {
      res.status(403).json({ error: 'Hanya Orang Tua yang dapat menghapus profil anak.' });
      return;
    }
    const id = req.params.id;
    const allStudents = readStudents();
    const target = allStudents.find((s) => s.id === id);
    let deletedUsernames = readDeletedUsernames(__dirname);
    if (target) {
      deletedUsernames = addDeletedUsernameTombstone(__dirname, target.name);
      const targetKey = getUsernameKey(target.name);
      const cleanedResults = readResults().filter(
        (r) =>
          r.studentId !== id &&
          getUsernameKey(r.studentName || '') !== targetKey,
      );
      writeResults(cleanedResults);
    }
    const next = allStudents.filter(
      (s) => s.id !== id && (!target || getUsernameKey(s.name) !== getUsernameKey(target.name)),
    );
    writeStudents(next);
    res.json({
      ok: true,
      deletedStudentName: target?.name || null,
      deletedUsernames,
      students: next.map(stripSecretStudentFields),
      results: readResults(),
    });
  });

  // Coin Shop purchase endpoint (locked to owning student token or Parent Portal)
  app.post('/api/students/:id/shop/buy', (req, res) => {
    const studentId = req.params.id;
    const itemId = String(req.body?.itemId || '');
    const meta = SHOP_ITEM_META[itemId];
    if (!meta) {
      res.status(404).json({ error: 'Item toko tidak ditemukan.' });
      return;
    }

    const students = readStudents();
    const idx = students.findIndex((s) => s.id === studentId);
    if (idx === -1) {
      res.status(404).json({ error: 'Profil anak tidak ditemukan.' });
      return;
    }

    if (!isAuthorizedForStudent(req, students[idx])) {
      res.status(403).json({ error: 'Profil ini terkunci! Tidak bisa membeli item di akun anak lain.' });
      return;
    }

    const student = {
      ...students[idx],
      avatar3d: resolveAvatar3d(students[idx].name, students[idx].avatar3d),
    };
    if (student.unlockedItems.includes(itemId)) {
      res.json({ student: stripSecretStudentFields(student), alreadyOwned: true });
      return;
    }

    const sundayStatus = getSundayEventStatus();
    const stuResultsForLevel = readResults().filter(
      (r) =>
        r.studentId === student.id ||
        getUsernameKey(r.studentName) === getUsernameKey(student.name),
    );
    const fairXpForLevel =
      stuResultsForLevel.length > 0
        ? computeFairSubjectXpSummary(stuResultsForLevel).totalFairXp
        : Math.max(0, student.totalXp || 0);
    const studentLevel = getLevelInfo(fairXpForLevel).level;
    const appliedDiscountPct = getLevelShopDiscountPct(studentLevel, sundayStatus.isActive);
    const effectivePrice = getDiscountedShopPrice(meta.price, appliedDiscountPct);
    const savedCoins = Math.max(0, meta.price - effectivePrice);

    if (student.coins < effectivePrice) {
      res.status(400).json({ error: 'Koin Belajar belum cukup!' });
      return;
    }

    student.coins -= effectivePrice;
    if (savedCoins > 0) {
      student.shopDiscountSaved = (student.shopDiscountSaved || 0) + savedCoins;
    }
    const nextUnlocked = new Set<string>([...student.unlockedItems, itemId]);
    if (Array.isArray(meta.autoUnlockItems)) {
      for (const bonusId of meta.autoUnlockItems) {
        nextUnlocked.add(bonusId);
      }
    }
    student.unlockedItems = Array.from(nextUnlocked);

    if (meta.slot === 'frame') {
      student.equippedFrame = itemId;
    } else if (meta.slot === 'avatar' && meta.avatarPart && meta.avatarValue) {
      student.avatar3d = {
        ...student.avatar3d,
        [meta.avatarPart]: meta.avatarValue,
        ...(meta.autoEquipAvatar || {}),
      };
    }

    students[idx] = student;
    writeStudents(students);

    // Broadcast meaningful live ticker notifications for Pet unlocks or Exclusive shop items
    if (meta.avatarPart === 'pet') {
      const isDragon = meta.avatarValue === 'pet_dragon_fire';
      broadcastLiveEvent({
        id: `live-pet-${Date.now()}-${randomBytes(3).toString('hex')}`,
        type: 'pet_unlock',
        studentId: student.id,
        studentName: student.name,
        itemName: meta.label || itemId,
        message: isDragon
          ? `${student.name} resmi memiliki Pet Eksklusif Naga Api & Latar Sarang Naga Vulkanik!`
          : `${student.name} mengajak Pet baru: ${meta.label || itemId}!`,
        styleMeta: buildLiveStyleMeta(student),
        createdAt: new Date().toISOString(),
      });
    } else if (meta.exclusive) {
      broadcastLiveEvent({
        id: `live-item-${Date.now()}-${randomBytes(3).toString('hex')}`,
        type: 'item_unlock',
        studentId: student.id,
        studentName: student.name,
        itemName: meta.label || itemId,
        message: `${student.name} membuka item eksklusif ${meta.label || itemId}!`,
        styleMeta: buildLiveStyleMeta(student),
        createdAt: new Date().toISOString(),
      });
    }

    res.json({
      student: stripSecretStudentFields(student),
      appliedDiscountPct,
      paidPrice: effectivePrice,
      savedCoins,
    });
  });

  // Coin Shop & 3D Avatar equip endpoint (locked to owning student token or Parent Portal)
  app.post('/api/students/:id/shop/equip', (req, res) => {
    const studentId = req.params.id;
    const itemId = String(req.body?.itemId || '');
    const rawSlot = String(req.body?.slot || 'accessory');

    const students = readStudents();
    const idx = students.findIndex((s) => s.id === studentId);
    if (idx === -1) {
      res.status(404).json({ error: 'Profil anak tidak ditemukan.' });
      return;
    }

    if (!isAuthorizedForStudent(req, students[idx])) {
      res.status(403).json({ error: 'Profil ini terkunci! Tidak bisa mengubah Avatar 3D anak lain.' });
      return;
    }

    const student = {
      ...students[idx],
      avatar3d: resolveAvatar3d(students[idx].name, students[idx].avatar3d),
    };

    if (rawSlot === 'avatar') {
      const avatarPart = String(req.body?.avatarPart || '') as AvatarPartSlot;
      const avatarValue = String(req.body?.avatarValue || '');

      if (!Object.prototype.hasOwnProperty.call(FREE_AVATAR_VALUES, avatarPart)) {
        res.status(400).json({ error: 'Bagian Avatar 3D tidak dikenali.' });
        return;
      }

      const isFreeOption = FREE_AVATAR_VALUES[avatarPart].has(avatarValue);
      if (!isFreeOption) {
        const matchingShopEntry = Object.entries(SHOP_ITEM_META).find(
          ([, m]) => m.slot === 'avatar' && m.avatarPart === avatarPart && m.avatarValue === avatarValue,
        );
        if (!matchingShopEntry) {
          res.status(400).json({ error: 'Pilihan Avatar 3D tidak valid.' });
          return;
        }
        const [shopItemId] = matchingShopEntry;
        if (!student.unlockedItems.includes(shopItemId)) {
          res.status(400).json({ error: 'Item Avatar 3D belum dibuka di Toko Koin.' });
          return;
        }
      }

      student.avatar3d = {
        ...student.avatar3d,
        [avatarPart]: avatarValue,
      };
      students[idx] = student;
      writeStudents(students);
      res.json({ student: stripSecretStudentFields(student) });
      return;
    }

    const isDefault = itemId === 'frame_default';
    if (!isDefault && !student.unlockedItems.includes(itemId)) {
      res.status(400).json({ error: 'Bingkai belum dibuka di Toko Koin.' });
      return;
    }

    student.equippedFrame = itemId;
    students[idx] = student;
    writeStudents(students);
    res.json({ student: stripSecretStudentFields(student) });
  });

  // Persist earned achievement badges & medals onto student profile
  app.post('/api/students/:id/achievements', (req, res) => {
    const studentId = req.params.id;
    const students = readStudents();
    const idx = students.findIndex((s) => s.id === studentId);
    if (idx === -1) {
      res.status(404).json({ error: 'Profil anak tidak ditemukan.' });
      return;
    }
    if (!isAuthorizedForStudent(req, students[idx])) {
      res.status(403).json({ error: 'Profil terkunci! Tidak bisa menyimpan pencapaian anak lain.' });
      return;
    }

    const incomingRaw: unknown[] = Array.isArray(req.body?.achievements) ? req.body.achievements : [];
    const incomingIds = incomingRaw
      .map((val) => String(val || '').trim().slice(0, 64))
      .filter((val) => /^[a-z0-9-]+$/i.test(val));

    const stu = students[idx];
    const cfg = readConfig();
    const stuKey = getUsernameKey(stu.name);
    const stuResults = readResults().filter(
      (r) => r.studentId === stu.id || getUsernameKey(r.studentName) === stuKey,
    );
    const evaluatedIds = detectEarnedAchievementIds(
      stuResults as unknown as QuizResultRecord[],
      cfg.targetScore,
      stu as unknown as StudentProfile,
    );

    const merged = Array.from(
      new Set([...(stu.achievements || []), ...evaluatedIds, ...incomingIds]),
    ).slice(0, 60);

    const updated: StudentProfileRecord = {
      ...stu,
      achievements: merged,
    };
    students[idx] = updated;
    writeStudents(students);

    res.json({
      student: stripSecretStudentFields(updated),
      achievements: merged,
    });
  });

  app.get('/api/results', (_req, res) => {
    const items = readResults();
    res.json({ results: items });
  });

  app.get('/api/live-activity', (_req, res) => {
    res.json({ events: LIVE_EVENTS });
  });

  app.post('/api/live-activity/quiz-start', (req, res) => {
    const body = req.body || {};
    const studentId = String(body.studentId || '').trim();
    const subjectId = String(body.subjectId || '').trim();
    const subjectTitle = String(body.subjectTitle || '').trim().slice(0, 60);
    const levelTitle = typeof body.levelTitle === 'string' ? body.levelTitle.trim().slice(0, 50) : '';

    if (!studentId || !subjectId || !subjectTitle) {
      res.status(400).json({ error: 'Data aktivitas live tidak lengkap.' });
      return;
    }

    const students = readStudents();
    const student = students.find((s) => s.id === studentId);
    if (!student) {
      res.status(404).json({ error: 'Profil anak tidak ditemukan.' });
      return;
    }

    if (!isAuthorizedForStudent(req, student)) {
      res.status(403).json({ error: 'Profil terkunci.' });
      return;
    }

    const cooldownKey = `${student.id}:${subjectId}:${levelTitle}`;
    const now = Date.now();
    const lastSent = quizStartCooldown.get(cooldownKey) || 0;
    if (now - lastSent < 25_000) {
      res.json({ ok: true, deduped: true });
      return;
    }
    quizStartCooldown.set(cooldownKey, now);

    const ev: LiveActivityEvent = {
      id: `live-start-${now}-${randomBytes(3).toString('hex')}`,
      type: 'quiz_start',
      studentId: student.id,
      studentName: student.name,
      subjectId,
      subjectTitle,
      levelTitle: levelTitle || undefined,
      message: `${student.name} sedang mengerjakan Mapel ${subjectTitle}${levelTitle ? ` (${levelTitle})` : ''}!`,
      styleMeta: buildLiveStyleMeta(student),
      createdAt: new Date(now).toISOString(),
    };
    broadcastLiveEvent(ev);
    res.json({ ok: true, event: ev });
  });

  app.get('/api/leaderboard/:subjectId', (req, res) => {
    const subjectId = String(req.params.subjectId || '').toLowerCase().trim();
    const mode = typeof req.query.mode === 'string' ? req.query.mode : 'all';
    const scope = typeof req.query.scope === 'string' ? req.query.scope : 'best';
    res.json(buildSubjectLeaderboard(subjectId, mode, scope));
  });

  app.post('/api/results', (req, res) => {
    const body = req.body || {};
    if (!body.studentName || !body.subjectId || typeof body.score !== 'number') {
      res.status(400).json({ error: 'Data hasil quiz tidak lengkap.' });
      return;
    }

    const cleanName = normalizeStudentName(String(body.studentName));
    const usernameKey = getUsernameKey(cleanName);
    const subjectId = String(body.subjectId);
    const isSundayEvent = subjectId === SUNDAY_EVENT_ID;
    const sundayStatus = isSundayEvent ? getSundayEventStatus() : null;

    if (isSundayEvent && !sundayStatus?.isActive) {
      res.status(403).json({
        error:
          'Event Spesial Minggu hanya berlangsung hari Minggu pukul 06:00 – 17:00 WIB. Saat ini event sedang ditutup.',
        sundayStatus,
      });
      return;
    }

    const score = Math.max(0, Math.min(100, Math.round(body.score)));
    const maxStreak = Number(body.maxStreak) || 0;
    const correctCount = Number(body.correctCount) || 0;
    const totalGraded = Math.max(1, Number(body.totalGraded) || 1);
    const rawXp = isSundayEvent ? 0 : Math.max(0, Math.round(Number(body.xpEarned) || 0));
    const levelId = typeof body.levelId === 'string' ? body.levelId : undefined;
    const levelTitle = typeof body.levelTitle === 'string' ? body.levelTitle : undefined;
    const mode: 'inti' | 'lengkap' = body.mode === 'lengkap' ? 'lengkap' : 'inti';

    // Look up prior attempts for this child to calculate improvement bonus + 1x fair XP eligibility
    const existingResults = readResults();
    const priorAllForStudent = existingResults.filter(
      (r) =>
        (body.studentId && r.studentId === body.studentId) ||
        getUsernameKey(r.studentName) === usernameKey,
    );
    const priorForSubject = priorAllForStudent.filter((r) => r.subjectId === subjectId);
    const priorBestScore =
      priorForSubject.length > 0
        ? Math.max(...priorForSubject.map((r) => r.score))
        : null;
    const improvementDelta =
      priorBestScore !== null && score > priorBestScore
        ? score - priorBestScore
        : 0;

    const resolvedStageId = inferStageIdFromResult({ subjectId, levelId, levelTitle, mode });
    const xpEligibility = checkXpEligibilityForAttempt(
      priorAllForStudent,
      subjectId,
      resolvedStageId,
    );
    const finalXp = isSundayEvent ? 0 : xpEligibility.eligible ? rawXp : 0;
    const xpStatus: 'completed_first_attempt' | 'repeat_no_xp' =
      !isSundayEvent && xpEligibility.eligible ? 'completed_first_attempt' : 'repeat_no_xp';
    const xpCappedReason: 'stage_claimed' | 'subject_completed' | undefined = isSundayEvent
      ? 'subject_completed'
      : xpEligibility.eligible || xpEligibility.reason === 'ok'
        ? undefined
        : xpEligibility.reason;

    let coinsEarned = 0;
    let coinsCappedReason: 'repeat_stage_no_farm' | 'event_cap_5000' | undefined;

    if (isSundayEvent && sundayStatus) {
      const earnedTodaySoFar = getStudentSundayEventEarnedCoins(
        priorAllForStudent as unknown as QuizResultRecord[],
        sundayStatus.eventDateIso,
      );
      const sundayCoinResult = computeSundayEventAttemptCoins({
        correctCount,
        maxStreak,
        score,
        stageId: resolvedStageId,
        earnedTodaySoFar,
      });
      coinsEarned = sundayCoinResult.coinsEarned;
      if (sundayCoinResult.cappedByLimit || sundayCoinResult.remainingAfter === 0) {
        coinsCappedReason = 'event_cap_5000';
      }
    } else {
      // Anti-cheat Coin calculation: full coin reward only on first completion of each (subjectId:stageId);
      // links komplit <-> (pos-1..boss) so students cannot farm 2x coins on the same subject;
      // repeat runs only grant +30 coins when beating personal best score.
      const priorStages = new Set(priorForSubject.map((r) => inferStageIdFromResult(r)));
      const allPosClaimed = (['pos-1', 'pos-2', 'pos-3', 'boss'] as const).every((st) =>
        priorStages.has(st),
      );
      const hasPriorStageAttempt =
        priorStages.has(resolvedStageId) ||
        (resolvedStageId === 'komplit' && allPosClaimed) ||
        (resolvedStageId !== 'komplit' && priorStages.has('komplit'));
      coinsEarned = computeLegitimateAttemptCoins({
        correctCount,
        maxStreak,
        score,
        stageId: resolvedStageId,
        improvementDelta,
        isRepeatStageAttempt: hasPriorStageAttempt,
      });
      coinsCappedReason = hasPriorStageAttempt ? 'repeat_stage_no_farm' : undefined;
    }

    const rankingPoints = computeRankingPoints(score, maxStreak, 0);

    // Ensure & verify StudentProfile ownership
    const students = readStudents();
    let stuIdx = students.findIndex(
      (s) =>
        (body.studentId && s.id === body.studentId) ||
        getUsernameKey(s.name) === usernameKey,
    );
    let newStudentLockToken: string | undefined;
    if (stuIdx === -1) {
      const createdToken = generateLockToken();
      newStudentLockToken = createdToken;
      students.push({
        id: makeCanonicalStudentId(cleanName),
        name: cleanName,
        coins: 0,
        totalCoinsEarned: 0,
        totalXp: 0,
        unlockedItems: [],
        equippedAccessory: 'none',
        equippedFrame: 'frame_default',
        avatar3d: getDefaultAvatarForName(cleanName),
        clearedLevels: {},
        achievements: [],
        lockToken: createdToken,
        createdAt: new Date().toISOString(),
      });
      stuIdx = students.length - 1;
    } else if (!isAuthorizedForStudent(req, students[stuIdx])) {
      res.status(403).json({
        error: 'Username ini terkunci oleh anak lain. Tidak bisa mengirim nilai ke akun anak tersebut.',
      });
      return;
    }

    const student = { ...students[stuIdx] };
    const levelBefore = getLevelInfo(student.totalXp || 0);
    student.coins += coinsEarned;
    student.totalCoinsEarned += coinsEarned;

    if (levelId && score >= 60) {
      const prevLevels = student.clearedLevels[subjectId] || [];
      if (!prevLevels.includes(levelId)) {
        student.clearedLevels = {
          ...student.clearedLevels,
          [subjectId]: [...prevLevels, levelId],
        };
      }
    }

    const result: QuizResultPayload = {
      id: String(body.id || `res-${Date.now()}`),
      studentId: student.id,
      studentName: student.name,
      subjectId,
      subjectTitle: String(body.subjectTitle || subjectId),
      mode,
      levelId,
      levelTitle,
      score,
      correctCount,
      totalGraded,
      stars: Math.max(1, Math.min(3, Number(body.stars) || 1)),
      xpEarned: finalXp,
      baseXpAttempted: rawXp,
      xpStatus,
      ...(xpCappedReason ? { xpCappedReason } : {}),
      coinsEarned,
      ...(coinsCappedReason ? { coinsCappedReason } : {}),
      improvementDelta,
      rankingPoints,
      maxStreak,
      durationSeconds: Number(body.durationSeconds) || 0,
      weakTopics: Array.isArray(body.weakTopics) ? body.weakTopics.map(String) : [],
      strongTopics: Array.isArray(body.strongTopics) ? body.strongTopics.map(String) : [],
      uraianCount: Number(body.uraianCount) || 0,
      completedAt: body.completedAt || new Date().toISOString(),
    };

    const cfg = readConfig();
    const nextResults = [result, ...existingResults];
    const nextStuResults = [result, ...priorAllForStudent];
    const fairSummary = computeFairSubjectXpSummary(nextStuResults);
    student.totalXp = fairSummary.totalFairXp;
    student.achievements = detectEarnedAchievementIds(
      nextStuResults as unknown as QuizResultRecord[],
      cfg.targetScore,
      student as unknown as StudentProfile,
      result as unknown as QuizResultRecord,
    );
    const levelAfter = getLevelInfo(student.totalXp);

    students[stuIdx] = student;
    writeStudents(students);
    writeResults(nextResults);
    const board = buildSubjectLeaderboard(result.subjectId, 'all', 'attempts');
    const myRank = board.entries.find((e) => e.id === result.id)?.rank ?? null;

    // Broadcast meaningful live ticker notifications for level ups, badges, milestones, boss clears, & quiz completions
    const styleMeta = buildLiveStyleMeta(student);
    const newlyUnlockedBadgeTitles: string[] = Array.isArray(body.newlyUnlockedBadgeTitles)
      ? body.newlyUnlockedBadgeTitles
          .map((v: unknown) => String(v || '').trim())
          .filter(Boolean)
          .slice(0, 3)
      : [];

    if (levelAfter.level > levelBefore.level) {
      broadcastLiveEvent({
        id: `live-lvl-${Date.now()}-${randomBytes(3).toString('hex')}`,
        type: 'badge_unlock',
        studentId: student.id,
        studentName: student.name,
        subjectId: result.subjectId,
        subjectTitle: result.subjectTitle,
        badgeTitle: levelAfter.badgeName,
        score: result.score,
        message: `${student.name} naik ke Lv. ${levelAfter.level} (${levelAfter.title}) & meraih lencana ${levelAfter.badgeName}!`,
        styleMeta,
        createdAt: new Date().toISOString(),
      });
    } else if (newlyUnlockedBadgeTitles.length > 0) {
      broadcastLiveEvent({
        id: `live-badge-${Date.now()}-${randomBytes(3).toString('hex')}`,
        type: 'badge_unlock',
        studentId: student.id,
        studentName: student.name,
        subjectId: result.subjectId,
        subjectTitle: result.subjectTitle,
        badgeTitle: newlyUnlockedBadgeTitles[0],
        score: result.score,
        message: `${student.name} meraih lencana baru: ${newlyUnlockedBadgeTitles.join(' & ')}!`,
        styleMeta,
        createdAt: new Date().toISOString(),
      });
    }

    if (result.score === 100) {
      broadcastLiveEvent({
        id: `live-perf-${Date.now()}-${randomBytes(3).toString('hex')}`,
        type: 'perfect_score',
        studentId: student.id,
        studentName: student.name,
        subjectId: result.subjectId,
        subjectTitle: result.subjectTitle,
        levelTitle: result.levelTitle,
        score: result.score,
        message: `${student.name} mencetak NILAI SEMPURNA 100 di ${result.subjectTitle}${result.levelTitle ? ` (${result.levelTitle})` : ''}!`,
        styleMeta,
        createdAt: new Date().toISOString(),
      });
    } else if (levelId === 'boss' && result.score >= 60) {
      broadcastLiveEvent({
        id: `live-boss-${Date.now()}-${randomBytes(3).toString('hex')}`,
        type: 'milestone_boss',
        studentId: student.id,
        studentName: student.name,
        subjectId: result.subjectId,
        subjectTitle: result.subjectTitle,
        levelTitle: result.levelTitle,
        score: result.score,
        message: `${student.name} menaklukkan Tantangan Boss ${result.subjectTitle} dengan skor ${result.score}!`,
        styleMeta,
        createdAt: new Date().toISOString(),
      });
    } else if (improvementDelta >= 5) {
      broadcastLiveEvent({
        id: `live-rec-${Date.now()}-${randomBytes(3).toString('hex')}`,
        type: 'milestone_record',
        studentId: student.id,
        studentName: student.name,
        subjectId: result.subjectId,
        subjectTitle: result.subjectTitle,
        score: result.score,
        message: `${student.name} memecahkan rekor pribadi +${improvementDelta} poin di ${result.subjectTitle}!`,
        styleMeta,
        createdAt: new Date().toISOString(),
      });
    } else if (result.score >= 60 && newlyUnlockedBadgeTitles.length === 0) {
      broadcastLiveEvent({
        id: `live-done-${Date.now()}-${randomBytes(3).toString('hex')}`,
        type: 'quiz_complete',
        studentId: student.id,
        studentName: student.name,
        subjectId: result.subjectId,
        subjectTitle: result.subjectTitle,
        levelTitle: result.levelTitle,
        score: result.score,
        message: `${student.name} menuntaskan ${result.subjectTitle}${result.levelTitle ? ` · ${result.levelTitle}` : ''} (Skor ${result.score})!`,
        styleMeta,
        createdAt: new Date().toISOString(),
      });
    }

    res.json({
      savedResult: result,
      student: stripSecretStudentFields(student),
      students: students.map(stripSecretStudentFields),
      lockToken: newStudentLockToken,
      parentConfig: cfg,
      subjectRank: myRank,
      totalSubjectAttempts: board.totalAttempts,
      levelInfo: levelAfter,
      levelBefore,
      xpEligibility,
    });
  });

  app.delete('/api/results/:id', (req, res) => {
    if (!isParentPortalRequest(req)) {
      res.status(403).json({ error: 'Hanya Orang Tua yang dapat menghapus riwayat pengerjaan.' });
      return;
    }
    const id = req.params.id;
    const items = readResults().filter((item) => item.id !== id);
    writeResults(items);
    res.json({ ok: true });
  });

  // Server-side Gemini AI personalized motivation message after quiz completion
  app.post('/api/ai/motivation', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Layanan pesan semangat AI belum aktif (GEMINI_API_KEY belum tersedia di Settings > Secrets).',
      });
      return;
    }

    const body = req.body || {};
    const studentName = normalizeStudentName(String(body.studentName || 'Juara')) || 'Juara';
    const subjectTitle = String(body.subjectTitle || 'Kisi-Kisi').slice(0, 80);
    const levelTitle = String(body.levelTitle || 'Latihan').slice(0, 80);
    const score = Math.max(0, Math.min(100, Math.round(Number(body.score) || 0)));
    const correctCount = Number(body.correctCount) || 0;
    const totalGraded = Math.max(1, Number(body.totalGraded) || 1);
    const maxStreak = Math.max(0, Number(body.maxStreak) || 0);
    const improvementDelta = Number(body.improvementDelta) || 0;
    const coinsEarned = Math.max(0, Number(body.coinsEarned) || 0);
    const weakTopics = Array.isArray(body.weakTopics) ? body.weakTopics.slice(0, 3).map(String) : [];
    const strongTopics = Array.isArray(body.strongTopics) ? body.strongTopics.slice(0, 3).map(String) : [];

    const prompt = [
      `Data hasil kuis siswa kelas 4 SD:`,
      `- Nama anak: ${studentName}`,
      `- Mata pelajaran: ${subjectTitle}`,
      `- Tahap: ${levelTitle}`,
      `- Skor akhir: ${score}/100 (benar ${correctCount} dari ${totalGraded})`,
      `- Combo streak terbaik: ${maxStreak}x`,
      `- Koin didapat: +${coinsEarned}`,
      improvementDelta > 0 ? `- Peningkatan skor dari rekor sebelumnya: +${improvementDelta} poin` : '',
      strongTopics.length > 0 ? `- Topik yang sudah dikuasai: ${strongTopics.join(', ')}` : '',
      weakTopics.length > 0 ? `- Topik yang perlu diulang: ${weakTopics.join(', ')}` : '',
      `Tulis pesan motivasi personal yang hangat dalam 2-3 kalimat saja.`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'Kamu adalah Kak Kiko, burung hantu pemandu belajar yang ramah, hangat, ceria, dan suportif untuk siswa kelas 4 SD/MI di Indonesia. Berikan pesan motivasi personal singkat (2 sampai 3 kalimat penuh semangat, polos dan mudah dipahami anak SD). Sebut nama anak dan mata pelajarannya. Jika skor >= 85 puji kecermatannya dan beri apresiasi tinggi; jika 60-84 puji usahanya dan beri dorongan ringan pada topik yang perlu diulang; jika < 60 hibur dengan lembut dan semangati bahwa salah itu bagian dari belajar. Gunakan bahasa Indonesia alami, maksimal 1-2 emoji ramah, tanpa markdown, tanpa daftar/bullet, dan jangan menyebut dirimu sebagai AI.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
      const text = (response.text ?? '').trim();
      if (!text) {
        res.status(502).json({ error: 'Respons AI kosong. Silakan coba lagi.' });
        return;
      }
      res.json({ message: text });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungi layanan AI.';
      res.status(502).json({ error: msg });
    }
  });

  // Ensure PWA Service Worker & Web App Manifest headers stay valid across dev and production
  app.use((req, res, next) => {
    if (req.path === '/sw.js') {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Service-Worker-Allowed', '/');
    } else if (req.path === '/manifest.webmanifest') {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=3600');
    }
    next();
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
