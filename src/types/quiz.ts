export type SubjectId =
  | 'matematika'
  | 'bahasa-indonesia'
  | 'ipas'
  | 'bahasa-inggris'
  | 'pendidikan-pancasila'
  | 'pjok'
  | 'seni-musik'
  | 'bahasa-jawa'
  | 'akidah-akhlak'
  | 'fikih'
  | 'quran-hadis'
  | 'bahasa-arab'
  | 'ski'
  | 'aswaja';

export type EventSubjectId = 'event-minggu';
export type QuizSubjectId = SubjectId | EventSubjectId;

export type QuestionType =
  | 'pilihan_ganda'
  | 'pilihan_ganda_kompleks'
  | 'benar_salah'
  | 'menjodohkan'
  | 'isian'
  | 'uraian_panduan';

export type VisualAidType =
  | 'none'
  | 'ruler_2_11'
  | 'ruler_3_15'
  | 'fraction_3_8'
  | 'fraction_4_10'
  | 'l_shape_8x4_4x4'
  | 'compass_rose'
  | 'kebun_pots'
  | 'plant_parts';

export interface MatchingPair {
  id: string;
  left: string;
  right: string;
}

export interface QuizQuestion {
  id: string;
  number: number;
  type: QuestionType;
  topic: string;
  storyPassage?: {
    title: string;
    text: string;
  };
  prompt: string;
  hint: string;
  explanation: string;
  steps?: string[];
  funReactionCorrect: string;
  funReactionWrong: string;
  visualAid?: VisualAidType;
  // Pilihan ganda & PG kompleks
  options?: { id: string; text: string }[];
  correctOptionId?: string;
  correctOptionIds?: string[];
  // Benar / Salah
  correctBoolean?: boolean;
  // Menjodohkan
  pairs?: MatchingPair[];
  // Isian
  acceptedAnswers?: string[];
  inputMode?: 'text' | 'decimal';
  placeholder?: string;
  quickChips?: string[];
  // Uraian panduan
  sampleAnswer?: string;
  keyChecklist?: string[];
}

export interface KisiKisiItem {
  code: string;
  topic: string;
  summary: string;
  questionRange: string;
}

export interface SubjectConfig {
  id: SubjectId;
  slug: string;
  category?: 'umum' | 'pai-mulok';
  title: string;
  shortTitle: string;
  subtitle: string;
  sourceLabel: string;
  accentHex: string;
  accentBgClass: string;
  accentTextClass: string;
  accentBorderClass: string;
  softBgClass: string;
  bannerImage: string;
  kisiKisi: KisiKisiItem[];
  questions: QuizQuestion[];
}

export interface AnySubjectConfig extends Omit<SubjectConfig, 'id'> {
  id: QuizSubjectId;
}

export type LevelId = 'pos-1' | 'pos-2' | 'pos-3' | 'pos-4' | 'boss' | 'komplit';

export interface LevelStage {
  id: LevelId;
  order: number;
  title: string;
  subtitle: string;
  isBoss: boolean;
  hasHearts: boolean;
  maxHearts: number;
  rewardCoins: number;
  questions: QuizQuestion[];
}

export type FrameId =
  | 'frame_default'
  | 'frame_rocket'
  | 'frame_owl'
  | 'frame_lion'
  | 'frame_galaxy'
  | 'frame_neon_cyber'
  | 'frame_royal_batik'
  | 'frame_champion'
  | 'frame_dragon_fire'
  | 'frame_sukma_hijau'
  | 'frame_sukma_oranye'
  | 'frame_sukma_batik'
  | 'frame_sukma_pink'
  | 'frame_sukma_pramuka';

export type AvatarEmote =
  | 'idle'
  | 'wave'
  | 'dance'
  | 'cheer'
  | 'emote_kicau_mania'
  | 'emote_pacu_aura'
  | 'emote_jedag_jedug'
  | 'emote_viral_hop';

export type AvatarPartSlot =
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

export interface Avatar3DConfig {
  skinTone: string;
  hairOrHat: string;
  glasses: string;
  face: string;
  shirt: string;
  pants: string;
  backItem: string;
  background?: string;
  pet?: string;
  equippedEmote?: AvatarEmote;
}

export type ShopSlot = 'avatar' | 'frame';

export type ShopItemRarity = 'common' | 'special' | 'exclusive' | 'rare';

export interface ShopItem {
  id: string;
  slot: ShopSlot;
  avatarPart?: AvatarPartSlot;
  avatarValue?: string;
  name: string;
  description: string;
  price: number;
  rarity?: ShopItemRarity;
  exclusive?: boolean;
  effectLabel?: string;
  themeTag?: string;
  subjectId?: SubjectId;
  autoUnlockBackgroundItemId?: string;
  autoEquipBackgroundValue?: string;
}

export interface StudentProfile {
  id: string;
  name: string;
  coins: number;
  totalCoinsEarned: number;
  shopDiscountSaved?: number;
  totalXp: number;
  unlockedItems: string[];
  equippedAccessory?: string;
  equippedFrame: FrameId;
  avatar3d?: Avatar3DConfig;
  clearedLevels: Record<string, string[]>;
  achievements?: string[];
  lockToken?: string;
  createdAt: string;
}

export interface AddStudentResult {
  student: StudentProfile | null;
  error?: string;
  needsConfirm?: boolean;
  existingPreview?: {
    id: string;
    name: string;
    level: number;
    levelTitle: string;
    totalXp: number;
    coins: number;
    sessionsCount: number;
    equippedFrame?: FrameId;
    avatar3d?: Avatar3DConfig;
  };
}

export interface QuizResultRecord {
  id: string;
  studentId?: string;
  studentName: string;
  subjectId: QuizSubjectId;
  subjectTitle: string;
  mode: 'inti' | 'lengkap';
  levelId?: LevelId;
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

export interface ParentConfig {
  parentName: string;
  targetScore: number;
  encouragementNote: string;
  enforceSchedule?: boolean;
}

export interface ExamScheduleDay {
  dayIndex: number;
  examDate: string; // YYYY-MM-DD
  unlockDate: string; // YYYY-MM-DD (H-1)
  dayLabel: string; // e.g., "Kamis, 26 Nov 2026"
  shortDateLabel: string; // e.g., "26 Nov"
  subjects: SubjectId[];
  note?: string;
}

export interface SubjectScheduleStatus {
  subjectId: SubjectId;
  scheduleDay: ExamScheduleDay;
  isDateUnlocked: boolean;
  missingPrereqs: SubjectId[];
  isUnlocked: boolean;
  isCompleted: boolean;
  statusKind: 'completed' | 'ready' | 'prereq_locked' | 'date_locked';
}

export interface LeaderboardEntry {
  rank: number;
  id: string;
  studentId?: string;
  studentName: string;
  subjectId: QuizSubjectId | 'all';
  subjectTitle?: string;
  mode: 'inti' | 'lengkap';
  levelId?: LevelId;
  levelTitle?: string;
  score: number;
  rankingPoints: number;
  improvementDelta: number;
  coinsEarned: number;
  correctCount: number;
  totalGraded: number;
  xpEarned: number;
  maxStreak: number;
  durationSeconds: number;
  stars: number;
  equippedFrame?: FrameId;
  avatar3d?: Avatar3DConfig;
  completedSubjects?: SubjectId[];
  earnedBadgeCount?: number;
  completedSubjectCount?: number;
  level?: number;
  levelRankTitle?: string;
  levelBadgeName?: string;
  completedAt: string;
}

export type LiveActivityEventType =
  | 'quiz_start'
  | 'quiz_complete'
  | 'badge_unlock'
  | 'pet_unlock'
  | 'item_unlock'
  | 'milestone_boss'
  | 'milestone_record'
  | 'perfect_score';

export interface LiveActivityStyleMeta {
  ringHex: string;
  equippedFrame?: FrameId;
  avatar3d?: Avatar3DConfig;
  level?: number;
  petId?: string;
  shirtId?: string;
  hatId?: string;
  backItem?: string;
  badgeText?: string;
  rarityTier?: ShopItemRarity;
  isExclusive?: boolean;
  isDragon?: boolean;
}

export interface LiveActivityEvent {
  id: string;
  type: LiveActivityEventType;
  studentId: string;
  studentName: string;
  subjectId?: QuizSubjectId;
  subjectTitle?: string;
  levelTitle?: string;
  itemName?: string;
  badgeTitle?: string;
  score?: number;
  message: string;
  styleMeta: LiveActivityStyleMeta;
  createdAt: string;
}
