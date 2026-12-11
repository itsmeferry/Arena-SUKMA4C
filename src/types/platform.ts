import type { QuizQuestion, SubjectId } from './quiz';

export type EducationLevelId = 'sd' | 'smp' | 'sma';

export interface AcademicGrade {
  id: string; // e.g., 'sd-4', 'sd-5', 'smp-7', 'sma-10'
  educationLevel: EducationLevelId;
  gradeNumber: number;
  label: string; // e.g., 'Kelas 4 SD'
  shortLabel: string; // e.g., '4 SD'
  academicYear: string; // e.g., '2026/2027'
  isLiveFull: boolean;
  description: string;
}

export type WorldZoneId =
  | 'math-kingdom'
  | 'literacy-forest'
  | 'science-galaxy'
  | 'culture-kingdom'
  | 'skill-arena'
  | 'exam-citadel'
  | 'smp-bio-sel'
  | 'smp-biotech-lab'
  | 'smp-mechanics-tower'
  | 'smp-optics-cosmos';

export interface WorldZoneConfig {
  id: WorldZoneId;
  title: string;
  subtitle: string;
  description: string;
  accentHex: string;
  secondaryHex: string;
  badgeClass: string;
  position: [number, number, number];
  subjectIds: SubjectId[];
  iconName: 'calculator' | 'book' | 'atom' | 'landmark' | 'trophy' | 'castle';
}

export interface AcademyTopic {
  id: string;
  subjectId: SubjectId;
  gradeId: string;
  chapterCode: string;
  title: string;
  summary: string;
  keyPoints: string[];
  workedExample: {
    question: string;
    solutionSteps: string[];
    answer: string;
  };
  visualAid?: QuizQuestion['visualAid'];
  mediaUrl?: string;
  mediaCaption?: string;
  linkedPackageId?: string;
  estimatedMinutes: number;
}

export interface AcademyChapter {
  id: string;
  subjectId: SubjectId;
  gradeId: string;
  code: string;
  title: string;
  description: string;
  topics: AcademyTopic[];
}

export type ExamMode = 'practice' | 'challenge' | 'exam' | 'boss';

export type QuestStatus =
  | 'not_started'
  | 'in_progress'
  | 'completed'
  | 'expired'
  | 'claimed';

export interface QuestItem {
  id: string;
  cycle: 'daily' | 'weekly';
  cycleKey: string;
  title: string;
  description: string;
  target: number;
  progress: number;
  rewardCoins: number;
  completed: boolean;
  claimed: boolean;
  startsAt?: string;
  endsAt?: string;
  windowLabel?: string;
  status?: QuestStatus;
  bonusMultiplier?: number;
}

export interface QuestHistoryEntry {
  id: string;
  cycleKey: string;
  questId: string;
  title: string;
  cycle: 'daily' | 'weekly' | 'compensation';
  rewardCoins: number;
  cycleLabel: string;
}

export type CmsContentStatus = 'published' | 'draft' | 'archived';

export type CmsQuestionType =
  | 'pilihan_ganda'
  | 'pilihan_ganda_kompleks'
  | 'benar_salah'
  | 'menjodohkan'
  | 'isian'
  | 'uraian_panduan';

export type CmsQuestionDifficulty = 'mudah' | 'sedang' | 'sulit';

export interface CmsEducationLevelRecord {
  id: string;
  code: string;
  name: string;
  description: string;
  order: number;
  status: CmsContentStatus;
}

export interface CmsAcademicYearRecord {
  id: string;
  label: string; // e.g. '2026/2027'
  isActive: boolean;
  startsAt?: string;
  endsAt?: string;
}

export interface CmsCurriculumRecord {
  id: string;
  code: string;
  name: string;
  description: string;
  status: CmsContentStatus;
}

export interface CmsSemesterRecord {
  id: string;
  academicYearId: string;
  number: 1 | 2;
  label: string;
  status: CmsContentStatus;
}

export interface CmsSubChapterRecord {
  id: string;
  chapterId: string;
  subjectId: string;
  gradeId: string;
  title: string;
  order: number;
  status: CmsContentStatus;
}

export interface CmsTopicRecord {
  id: string;
  chapterId: string;
  subChapterId?: string;
  subjectId: string;
  gradeId: string;
  title: string;
  order: number;
  practicePackageId?: string;
  status: CmsContentStatus;
}

export interface CmsSubjectOverride {
  id: string;
  gradeId: string;
  title: string;
  shortTitle: string;
  worldZoneId: WorldZoneId;
  semester: 1 | 2;
  description: string;
  accentHex: string;
  academicYear?: string;
  curriculumId?: string;
  order?: number;
  status: CmsContentStatus;
}

export interface CmsCustomChapter {
  id: string;
  gradeId: string;
  subjectId: string;
  semester?: 1 | 2;
  academicYear?: string;
  curriculumId?: string;
  subChapterTitle?: string;
  topicTitle?: string;
  order?: number;
  title: string;
  summary: string;
  keyPoints: string[];
  exampleQuestion: string;
  exampleSteps: string[];
  exampleAnswer: string;
  mediaUrl?: string;
  mediaCaption?: string;
  linkedPackageId?: string;
  updatedAt?: string;
  updatedBy?: string;
  status: CmsContentStatus;
}

export interface CmsCustomQuestion {
  id: string;
  gradeId: string;
  subjectId: string;
  chapterId?: string;
  subChapterId?: string;
  topic: string;
  difficulty?: CmsQuestionDifficulty;
  type: CmsQuestionType;
  prompt: string;
  imageUrl?: string;
  options?: { id: string; text: string }[];
  correctOptionId?: string;
  correctOptionIds?: string[];
  correctBoolean?: boolean;
  matchingPairs?: { id: string; left: string; right: string }[];
  acceptedAnswers?: string[];
  rubricKeywords?: string[];
  modelAnswer?: string;
  hint: string;
  explanation: string;
  updatedAt?: string;
  status: CmsContentStatus;
}

export interface CmsExamScheduleItem {
  id: string;
  title: string;
  gradeId: string;
  subjectId: string;
  examDate: string; // YYYY-MM-DD WIB
  startsAtWib?: string; // optional ISO or YYYY-MM-DDTHH:mm
  endsAtWib?: string;
  mode: ExamMode;
  durationMinutes: number;
  questionCount?: number;
  questionIds?: string[];
  maxAttempts?: number;
  showExplanationAfter?: boolean;
  targetClassIds?: string[];
  targetGradeIds?: string[];
  curriculumId?: string;
  semester?: 1 | 2;
  notes?: string;
  createdByRole?: 'admin' | 'teacher';
  createdByAccountId?: string;
  status: CmsContentStatus;
}

export interface CmsGameSettings {
  academicYear: string;
  sundayEventEnabled: boolean;
  sundayMinBadges: number;
  sundayMaxCoins: number;
  dailyQuestBonusMultiplier: number;
}

export interface CmsStore {
  version: number;
  updatedAt: string;
  educationLevels?: CmsEducationLevelRecord[];
  academicYears?: CmsAcademicYearRecord[];
  curricula?: CmsCurriculumRecord[];
  semesters?: CmsSemesterRecord[];
  subChapters?: CmsSubChapterRecord[];
  topics?: CmsTopicRecord[];
  subjects: CmsSubjectOverride[];
  chapters: CmsCustomChapter[];
  questions: CmsCustomQuestion[];
  examSchedules: CmsExamScheduleItem[];
  gameSettings: CmsGameSettings;
}

export interface StudentLearningProgress {
  gradeLevel: string; // e.g., 'sd-4'
  completedTopics: string[];
  claimedQuests: Record<string, string[]>; // cycleKey -> questIds
  claimedQuestRewards?: Record<string, number>; // `${cycleKey}:${questId}` -> rewardCoins
  updatedAt: string;
}

export interface LearningProgressStore {
  byStudentId: Record<string, StudentLearningProgress>;
}

// ==================== PHASE 5 PORTAL & RBAC TYPES ====================

export type PortalRole = 'parent' | 'teacher' | 'admin';

export interface PortalAccountPublic {
  id: string;
  username: string;
  displayName: string;
  role: PortalRole;
  email?: string;
  linkedStudentIds: string[];
  assignedClassIds: string[];
  assignedSubjectIds: string[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicClassRecord {
  id: string;
  name: string;
  gradeId: string;
  academicYear: string;
  curriculum: string;
  joinCode?: string;
  schoolName?: string;
  studentIds: string[];
  teacherIds: string[];
  active: boolean;
}

export interface ParentInviteRecord {
  code: string;
  studentId: string;
  studentName: string;
  createdAt: string;
  expiresAt: string;
  usedAt?: string;
  usedByAccountId?: string;
}

export interface PortalAuditLogEntry {
  id: string;
  actorId: string;
  actorRole: PortalRole | 'system';
  actorName: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface PortalSessionState {
  token: string;
  expiresAt: string;
  account: PortalAccountPublic;
  authProvider?: 'google' | 'local';
}

export interface PortalImportRowError {
  rowNumber: number;
  field: string;
  message: string;
  rawPreview?: string;
}

export interface PortalImportDuplicateInfo {
  kind: 'student' | 'result' | 'cms_item';
  key: string;
  label: string;
}

export interface PortalImportPreviewResponse {
  ok: boolean;
  format: 'csv' | 'json';
  detectedKind: 'csv_results' | 'backup_json' | 'cms_json';
  totalRows: number;
  validCount: number;
  newCount: number;
  duplicateCount: number;
  errorCount: number;
  requiresOverwriteConfirmation: boolean;
  rowErrors: PortalImportRowError[];
  duplicates: PortalImportDuplicateInfo[];
  summaryLines: string[];
}

// ==================== PUBLIC READINESS & ENGAGEMENT TYPES ====================

export interface PetCareRecord {
  petId: string;
  level: 1 | 2 | 3 | 4 | 5;
  xp: number;
  fullness: number; // 0..100
  happiness: number; // 0..100
  feedCount: number;
  dailyFeedDate?: string; // 07:00 WIB cycle key
  dailyFeedCount?: number; // feeds performed in dailyFeedDate (max PET_MAX_FEEDS_PER_DAY)
  lastPatCycle?: string; // 07:00 WIB cycle key for free daily pat
  lastFedAt?: string;
}

export interface StudentEngagementState {
  studentId: string;
  streakDays: number;
  lastCheckinDate: string | null; // YYYY-MM-DD WIB (07:00 WIB cycle key)
  claimedStreakCycleDays: number[]; // e.g., [1, 2, 3]
  totalCheckins?: number;
  petCareByPetId: Record<string, PetCareRecord>;
  seasonKey: string; // e.g., '2026-12'
  seasonPoints: number;
  claimedSeasonTiers: number[]; // 1..8
  unlockedTitles: string[];
  equippedTitle: string;
  miniGameDailyDate?: string;
  miniGameDailyCoins?: number;
  miniGameBestScores: Record<string, number>;
  miniGamesPlayed?: number;
  duelMatches: number;
  duelWins: number;
  raidClears?: number;
  highestRaidBossLevel?: number;
  lastRaidDate?: string | null;
  raidDailyDate?: string;
  raidDailyCoins?: number;
  updatedAt: string;
}

export interface DuelQuestionPayload {
  id: string;
  prompt: string;
  topic: string;
  options: { id: string; text: string }[];
  correctOptionId?: string;
}

export interface DuelPlayerState {
  playerId: string;
  name: string;
  gradeId: string;
  score: number;
  correctCount: number;
  answeredCount: number;
  isHost: boolean;
  connected: boolean;
}

export interface DuelRoomSummary {
  roomCode: string;
  hostName: string;
  gradeId: string;
  subjectId: string;
  subjectTitle: string;
  status: 'waiting' | 'playing' | 'finished';
  playerCount: number;
  maxPlayers: number;
}

export interface DuelRoomSnapshot {
  roomCode: string;
  status: 'waiting' | 'playing' | 'finished';
  gradeId: string;
  subjectId: string;
  subjectTitle: string;
  currentIndex: number;
  totalQuestions: number;
  questionStartedAt?: number;
  players: DuelPlayerState[];
  currentQuestion?: DuelQuestionPayload;
  winnerNames?: string[];
  rewardedCoinsByPlayerId?: Record<string, number>;
}

export interface KakKikoWarmupQuestion {
  prompt: string;
  options: { id: string; text: string }[];
  correctOptionId: string;
  explanation: string;
}

export interface KakKikoTutorResponse {
  encouragement: string;
  steps: string[];
  tip: string;
  warmupQuestion: KakKikoWarmupQuestion;
}

export interface AiGeneratedQuestionDraft {
  id: string;
  gradeId: string;
  subjectId: string;
  topic: string;
  difficulty: CmsQuestionDifficulty;
  type: 'pilihan_ganda' | 'benar_salah';
  prompt: string;
  options?: { id: string; text: string }[];
  correctOptionId?: string;
  correctBoolean?: boolean;
  hint: string;
  explanation: string;
}

