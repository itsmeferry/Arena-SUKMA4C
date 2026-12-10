export type SmpSubjectId =
  | 'smp8-biologi-sel'
  | 'smp8-ekologi-biotek'
  | 'smp8-mekanika-fluida'
  | 'smp8-listrik-optik-antariksa';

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
  | 'aswaja'
  | SmpSubjectId;

export type EventSubjectId = 'event-minggu' | 'misi-jumat';
export type QuizSubjectId = SubjectId | EventSubjectId;
export type GradeTierId = 'sd-4' | 'smp-8' | (string & {});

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
  | 'plant_parts'
  | 'smp_leaf'
  | 'smp_skin'
  | 'smp_vt_graph'
  | 'smp_pascal'
  | 'smp_mirror'
  | 'smp_circuit'
  | 'smp_incline'
  | 'smp_induction'
  | 'smp_parabola';

export type VideoSceneType =
  | 'leaf_photosynthesis'
  | 'skin_thermoregulation'
  | 'plant_etiolation'
  | 'mendel_dihybrid'
  | 'osmosis_cell'
  | 'auxin_phototropism'
  | 'nephron_reabsorption'
  | 'sachs_starch_test'
  | 'jar_gas_cycle'
  | 'milk_hormones'
  | 'pteridophyta_spores'
  | 'asexual_vs_sexual'
  | 'gmo_transgenic'
  | 'diploblastic_cnidaria'
  | 'atp_organelles'
  | 'dna_leukocyte_pcr'
  | 'forensic_odontology'
  | 'biotech_modern'
  | 'pineal_melatonin'
  | 'fermentation_tempe'
  | 'density_significant_figs'
  | 'calorimetry_ice_above0'
  | 'vt_graph_distance'
  | 'pascal_hydraulic'
  | 'pendulum_period'
  | 'concave_mirror_mag'
  | 'parallel_resistors'
  | 'gravity_work_energy'
  | 'hydrostatic_pressure'
  | 'inclined_plane_force'
  | 'thermal_expansion'
  | 'thunder_sound_speed'
  | 'centripetal_accel'
  | 'earth_rotation_sunrise'
  | 'lup_magnification'
  | 'faraday_induction'
  | 'calorimetry_partial_ice'
  | 'concave_mirror_zones'
  | 'friction_heat_work'
  | 'parabola_motion';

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
  videoScene?: VideoSceneType;
  imageUrl?: string;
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
  gradeId?: string;
  isSequentialOnly?: boolean;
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
  | 'frame_sunday_champion'
  | 'frame_quantum_prism'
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
  | 'emote_viral_hop'
  | 'emote_samba_juara';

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
  rewardOnly?: boolean;
  fridayDrop?: boolean;
  tierOnly?: 'sd' | 'smp';
  effectLabel?: string;
  themeTag?: string;
  subjectId?: SubjectId;
  autoUnlockBackgroundItemId?: string;
  autoEquipBackgroundValue?: string;
}

export interface ShopTransactionRecord {
  id: string;
  clientTxId?: string;
  studentId: string;
  itemId: string;
  itemName: string;
  slot: ShopSlot;
  avatarPart?: AvatarPartSlot;
  rarity: ShopItemRarity;
  originalPrice: number;
  discountPct: number;
  paidPrice: number;
  savedCoins: number;
  balanceBefore: number;
  balanceAfter: number;
  status: 'completed' | 'already_owned';
  createdAt: string;
}

export interface StudentProfile {
  id: string;
  name: string;
  gradeId?: string;
  gradeLocked?: boolean;
  schoolId?: string;
  schoolName?: string;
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
  hasRecoveryPin?: boolean;
  isDeveloper?: boolean;
  createdAt: string;
}

export interface AddStudentResult {
  student: StudentProfile | null;
  error?: string;
  needsConfirm?: boolean;
  pinRequired?: boolean;
  pinInvalid?: boolean;
  recoveryRequired?: boolean;
  notFound?: boolean;
  existingPreview?: {
    id: string;
    name: string;
    gradeId?: string;
    level: number;
    levelTitle: string;
    totalXp: number;
    coins: number;
    sessionsCount: number;
    equippedFrame?: FrameId;
    avatar3d?: Avatar3DConfig;
    hasRecoveryPin?: boolean;
  };
}

export interface QuizResultRecord {
  id: string;
  studentId?: string;
  studentName: string;
  schoolId?: string;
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
