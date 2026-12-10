import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { SHOP_CATALOG, resolveStudentAvatar3d } from '../data/shopCatalog';
import {
  SUNDAY_EVEN_WEEK_REWARD_IDS,
  SUNDAY_EVENT_ACHIEVEMENT_ID,
  SUNDAY_EVENT_ID,
  getEarnedSundayRewardBundles,
} from '../data/sundayEvent';
import type { LearningProgressStore, StudentLearningProgress } from '../types/platform';
import type {
  Avatar3DConfig,
  FrameId,
  LevelId,
  ParentConfig,
  QuizResultRecord,
  StudentProfile,
  SubjectId,
} from '../types/quiz';
import {
  computeFairSubjectXpSummary,
  normalizeStudentAttemptsFairXpAndCoins,
} from '../utils/leveling';
import { computeClaimedQuestCoins } from '../utils/quests';
import { isDeveloperStudent } from '../utils/developer';

const app = initializeApp(firebaseConfig);
const appCheckSiteKey = (
  (import.meta.env.VITE_FIREBASE_APPCHECK_SITE_KEY as string | undefined) ||
  ((firebaseConfig as Record<string, unknown>).recaptchaSiteKey as string | undefined) ||
  ''
).trim();
if (typeof window !== 'undefined' && appCheckSiteKey) {
  try {
    initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(appCheckSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch (err) {
    console.warn('[Firebase App Check] Gagal inisialisasi:', err);
  }
}

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const ADMIN_EMAIL = (
  (import.meta.env.VITE_ADMIN_EMAIL as string | undefined) || 'fsurya.windy@gmail.com'
)
  .trim()
  .toLowerCase();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration (the client is offline).');
      return false;
    }
    return true;
  }
}

void testConnection();

export function isAdminEmail(email?: string | null): boolean {
  if (!ADMIN_EMAIL || !email) return false;
  return email.trim().toLowerCase() === ADMIN_EMAIL;
}

export async function isAdminUser(user?: User | null): Promise<boolean> {
  if (!user) return false;
  if (isAdminEmail(user.email)) return true;
  try {
    const tokenResult = await user.getIdTokenResult();
    if (tokenResult.claims?.admin === true) return true;
  } catch {
    // ignore claim check error
  }
  return false;
}

export async function signInWithGoogleParent(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutFirebaseParent(): Promise<void> {
  await signOut(auth);
}

export function subscribeToFirebaseAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const num = typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : fallback;
  return Math.max(min, Math.min(max, num));
}

function clampStr(val: unknown, maxLen: number, fallback: string): string {
  const str = typeof val === 'string' ? val.trim() : '';
  return (str || fallback).slice(0, maxLen);
}

function sanitizeSafeId(raw: string, prefix: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  if (cleaned.length >= 2) return cleaned;
  return `${prefix}-${Date.now()}`;
}

function sanitizeAvatarMap(name: string, av?: Partial<Avatar3DConfig> | null) {
  const resolved = resolveStudentAvatar3d({
    name,
    avatar3d: (av || undefined) as Avatar3DConfig | undefined,
  });
  return {
    skinTone: clampStr(resolved.skinTone, 64, 'tone_warm'),
    hairOrHat: clampStr(resolved.hairOrHat, 64, 'hair_spiky'),
    glasses: clampStr(resolved.glasses, 64, 'glasses_none'),
    face: clampStr(resolved.face, 64, 'face_happy'),
    shirt: clampStr(resolved.shirt, 64, 'shirt_sky'),
    pants: clampStr(resolved.pants, 64, 'pants_navy'),
    backItem: clampStr(resolved.backItem, 64, 'back_none'),
    background: clampStr(resolved.background, 64, 'bg_sky_arena'),
    pet: clampStr(resolved.pet, 64, 'pet_none'),
    equippedEmote: clampStr(resolved.equippedEmote, 64, 'idle'),
  };
}

function sanitizeClearedLevels(raw?: Record<string, string[]> | null): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [subId, arr] of Object.entries(raw).slice(0, 30)) {
    if (!Array.isArray(arr)) continue;
    out[subId.slice(0, 40)] = Array.from(new Set(arr.map((x) => clampStr(x, 32, 'pos-1'))));
  }
  return out;
}

const VALID_LEVEL_IDS: readonly LevelId[] = ['pos-1', 'pos-2', 'pos-3', 'pos-4', 'boss', 'komplit'];

function normalizeLevelId(val: unknown): LevelId {
  return VALID_LEVEL_IDS.includes(val as LevelId) ? (val as LevelId) : 'komplit';
}

const SHOP_PRICE_MAP: Record<string, number> = Object.fromEntries(
  SHOP_CATALOG.map((item) => [item.id, item.price]),
);

function computeUnlockedSpendCoins(
  unlockedItems: string[],
  shopDiscountSaved: number = 0,
): number {
  const set = new Set(unlockedItems);
  let total = 0;
  for (const id of set) {
    if (id === 'av_bg_dragon_lair' && set.has('av_pet_dragon_fire')) {
      continue;
    }
    total += SHOP_PRICE_MAP[id] || 0;
  }
  return Math.max(0, total - Math.max(0, Math.round(Number(shopDiscountSaved) || 0)));
}

function isCustomizedAvatarClient(av?: Partial<Avatar3DConfig> | null): boolean {
  if (!av) return false;
  return Boolean(
    (av.pet && av.pet !== 'pet_none') ||
      (av.background && av.background !== 'bg_sky_arena') ||
      (av.backItem && av.backItem !== 'back_none') ||
      (av.glasses && av.glasses !== 'glasses_none') ||
      (av.equippedEmote && av.equippedEmote !== 'idle'),
  );
}

export async function deleteStudentFromFirestore(
  studentId: string,
  studentName?: string,
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;

  const adminMode = isAdminEmail(user.email);
  const safeId = sanitizeSafeId(studentId, 'stu');
  const targetKey = studentName ? studentName.trim().toLowerCase() : '';
  const docsToDelete: Array<{ col: 'students' | 'results' | 'learning'; id: string }> = [];

  try {
    const stuRef = collection(db, 'students');
    const stuQuery = adminMode
      ? query(stuRef, limit(250))
      : query(stuRef, where('ownerUid', '==', user.uid), limit(250));
    const stuSnap = await getDocs(stuQuery);
    stuSnap.forEach((docSnap) => {
      const raw = docSnap.data();
      const rawId = String(raw?.id || docSnap.id);
      const rawKey = String(raw?.name || raw?.usernameKey || '').trim().toLowerCase();
      if (rawId === safeId || docSnap.id === safeId || (targetKey && rawKey === targetKey)) {
        docsToDelete.push({ col: 'students', id: docSnap.id });
        docsToDelete.push({ col: 'learning', id: docSnap.id });
      }
    });

    const resRef = collection(db, 'results');
    const resQuery = adminMode
      ? query(resRef, orderBy('completedAt', 'desc'), limit(1000))
      : query(resRef, where('ownerUid', '==', user.uid), limit(600));
    const resSnap = await getDocs(resQuery);
    resSnap.forEach((docSnap) => {
      const raw = docSnap.data();
      const rawStuId = String(raw?.studentId || '');
      const rawStuKey = String(raw?.studentName || '').trim().toLowerCase();
      if (rawStuId === safeId || (targetKey && rawStuKey === targetKey)) {
        docsToDelete.push({ col: 'results', id: docSnap.id });
      }
    });

    const CHUNK = 400;
    for (let i = 0; i < docsToDelete.length; i += CHUNK) {
      const batch = writeBatch(db);
      for (const item of docsToDelete.slice(i, i + CHUNK)) {
        batch.delete(doc(db, item.col, item.id));
      }
      await batch.commit();
    }
    if (docsToDelete.length === 0) {
      await deleteDoc(doc(db, 'students', safeId)).catch(() => {});
      await deleteDoc(doc(db, 'learning', safeId)).catch(() => {});
    }
  } catch {
    // non-fatal best-effort Firestore delete
  }
}

export interface CloudSyncPayload {
  localStudents: StudentProfile[];
  localResults: QuizResultRecord[];
  localConfig: ParentConfig;
  localLearning?: LearningProgressStore;
  deletedUsernames?: string[];
}

export interface CloudSyncResult {
  pulledStudents: StudentProfile[];
  pulledResults: QuizResultRecord[];
  pulledConfig: ParentConfig | null;
  pulledLearning: Record<string, StudentLearningProgress>;
  pushedStudentsCount: number;
  pushedResultsCount: number;
  syncedAt: string;
}

interface ExistingCloudStudentMeta {
  ownerUid: string;
  createdAt: string;
  serverCreatedAt: Timestamp;
  data: StudentProfile;
}

interface ExistingCloudResultMeta {
  ownerUid: string;
  completedAt: string;
  serverCreatedAt: Timestamp;
  data: QuizResultRecord;
}

interface ExistingCloudLearningMeta {
  ownerUid: string;
  serverCreatedAt: Timestamp;
  data: StudentLearningProgress;
}

interface ExistingCloudConfigMeta {
  ownerUid: string;
  serverCreatedAt: Timestamp;
  data: ParentConfig;
}

function mergeClientLearningProgress(
  base?: StudentLearningProgress | null,
  extra?: StudentLearningProgress | null,
  fallbackGrade: string = 'sd-4',
): StudentLearningProgress {
  const completedTopics = Array.from(
    new Set([
      ...(Array.isArray(base?.completedTopics) ? base!.completedTopics.map(String) : []),
      ...(Array.isArray(extra?.completedTopics) ? extra!.completedTopics.map(String) : []),
    ]),
  ).slice(0, 300);

  const claimedQuests: Record<string, string[]> = {};
  for (const src of [base?.claimedQuests, extra?.claimedQuests]) {
    if (!src || typeof src !== 'object') continue;
    for (const [cycle, list] of Object.entries(src)) {
      if (!Array.isArray(list)) continue;
      claimedQuests[cycle.slice(0, 40)] = Array.from(
        new Set([...(claimedQuests[cycle.slice(0, 40)] || []), ...list.map(String)]),
      ).slice(0, 30);
    }
  }

  const claimedQuestRewards: Record<string, number> = {
    ...(base?.claimedQuestRewards && typeof base.claimedQuestRewards === 'object'
      ? base.claimedQuestRewards
      : {}),
  };
  if (extra?.claimedQuestRewards && typeof extra.claimedQuestRewards === 'object') {
    for (const [k, v] of Object.entries(extra.claimedQuestRewards)) {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        claimedQuestRewards[k.slice(0, 64)] = Math.max(
          claimedQuestRewards[k.slice(0, 64)] || 0,
          Math.round(v),
        );
      }
    }
  }

  const baseTs = base?.updatedAt ? Date.parse(base.updatedAt) : 0;
  const extraTs = extra?.updatedAt ? Date.parse(extra.updatedAt) : 0;
  const updatedAt =
    extraTs > baseTs && extra?.updatedAt
      ? extra.updatedAt
      : base?.updatedAt || extra?.updatedAt || new Date().toISOString();

  const rawGrade =
    (typeof base?.gradeLevel === 'string' && /^(sd|smp|sma)-\d{1,2}$/.test(base.gradeLevel) && base.gradeLevel) ||
    (typeof extra?.gradeLevel === 'string' && /^(sd|smp|sma)-\d{1,2}$/.test(extra.gradeLevel) && extra.gradeLevel) ||
    fallbackGrade;

  return {
    gradeLevel: rawGrade,
    completedTopics,
    claimedQuests,
    ...(Object.keys(claimedQuestRewards).length > 0 ? { claimedQuestRewards } : {}),
    updatedAt: clampStr(updatedAt, 40, new Date().toISOString()),
  };
}

export async function syncWorkspaceWithFirestore(
  payload: CloudSyncPayload,
): Promise<CloudSyncResult> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Silakan masuk dengan akun Google Orang Tua terlebih dahulu.');
  }
  if (!user.emailVerified) {
    throw new Error('Email akun Google belum terverifikasi.');
  }

  const adminMode = isAdminEmail(user.email);
  if (!adminMode) {
    throw new Error('Sinkronisasi penuh Firestore hanya tersedia untuk akun Admin Sekolah terverifikasi.');
  }
  const deletedSet = new Set(
    (payload.deletedUsernames || [])
      .map((u) => String(u || '').trim().toLowerCase())
      .filter(Boolean),
  );
  const existingStudentsMap = new Map<string, ExistingCloudStudentMeta>();
  const existingResultsMap = new Map<string, ExistingCloudResultMeta>();
  const existingLearningMap = new Map<string, ExistingCloudLearningMeta>();
  const cloudDeletes: Array<{ collectionName: 'students' | 'results' | 'learning'; docId: string }> = [];
  let existingConfigMeta: ExistingCloudConfigMeta | null = null;
  let pulledConfigMeta: ExistingCloudConfigMeta | null = null;

  // 1. Read existing students (and collect tombstoned deletions)
  try {
    const stuRef = collection(db, 'students');
    const stuQuery = adminMode
      ? query(stuRef, limit(250))
      : query(stuRef, where('ownerUid', '==', user.uid), limit(250));
    const snap = await getDocs(stuQuery);
    snap.forEach((docSnap) => {
      const raw = docSnap.data();
      if (!raw || typeof raw.name !== 'string') return;
      if (isDeveloperStudent({ id: String(raw.id || docSnap.id), name: String(raw.name) })) {
        return;
      }
      const nameKey = String(raw.name).trim().toLowerCase();
      if (deletedSet.has(nameKey)) {
        if (adminMode || raw.ownerUid === user.uid) {
          cloudDeletes.push({ collectionName: 'students', docId: docSnap.id });
          cloudDeletes.push({ collectionName: 'learning', docId: docSnap.id });
        }
        return;
      }
      const stu: StudentProfile = {
        id: String(raw.id || docSnap.id),
        name: String(raw.name),
        coins: Number(raw.coins || 0),
        totalCoinsEarned: Number(raw.totalCoinsEarned || raw.coins || 0),
        shopDiscountSaved: Number(raw.shopDiscountSaved || 0),
        totalXp: Number(raw.totalXp || 0),
        unlockedItems: Array.isArray(raw.unlockedItems) ? raw.unlockedItems.map(String) : [],
        equippedAccessory: String(raw.equippedAccessory || 'none'),
        equippedFrame: (raw.equippedFrame || 'frame_default') as FrameId,
        avatar3d: resolveStudentAvatar3d({ name: String(raw.name), avatar3d: raw.avatar3d }),
        clearedLevels:
          raw.clearedLevels && typeof raw.clearedLevels === 'object' ? raw.clearedLevels : {},
        achievements: Array.isArray(raw.achievements) ? raw.achievements.map(String) : [],
        gradeId:
          typeof raw.gradeId === 'string' && /^(sd|smp|sma)-\d{1,2}$/.test(raw.gradeId)
            ? raw.gradeId
            : 'sd-4',
        gradeLocked: typeof raw.gradeLocked === 'boolean' ? raw.gradeLocked : true,
        ...(typeof raw.schoolId === 'string' && raw.schoolId.trim().length >= 2
          ? { schoolId: raw.schoolId.trim().slice(0, 48) }
          : {}),
        ...(typeof raw.schoolName === 'string' && raw.schoolName.trim().length >= 2
          ? { schoolName: raw.schoolName.trim().slice(0, 100) }
          : {}),
        createdAt: String(raw.createdAt || new Date().toISOString()),
      };
      if (raw.serverCreatedAt) {
        existingStudentsMap.set(stu.id, {
          ownerUid: String(raw.ownerUid || user.uid),
          createdAt: stu.createdAt,
          serverCreatedAt: raw.serverCreatedAt as Timestamp,
          data: stu,
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'students');
  }

  // 2. Read existing results (and collect tombstoned deletions)
  try {
    const resRef = collection(db, 'results');
    const resQuery = query(resRef, orderBy('completedAt', 'desc'), limit(2000));
    const snap = await getDocs(resQuery);
    snap.forEach((docSnap) => {
      const raw = docSnap.data();
      if (!raw || typeof raw.studentName !== 'string') return;
      if (
        isDeveloperStudent({
          id: String(raw.studentId || ''),
          studentName: String(raw.studentName),
        })
      ) {
        return;
      }
      const nameKey = String(raw.studentName).trim().toLowerCase();
      if (deletedSet.has(nameKey)) {
        if (adminMode || raw.ownerUid === user.uid) {
          cloudDeletes.push({ collectionName: 'results', docId: docSnap.id });
        }
        return;
      }
      const rec: QuizResultRecord = {
        id: String(raw.id || docSnap.id),
        studentId: String(raw.studentId || ''),
        studentName: String(raw.studentName),
        subjectId: String(raw.subjectId) as SubjectId,
        subjectTitle: String(raw.subjectTitle || 'Kuis'),
        mode: raw.mode === 'lengkap' ? 'lengkap' : 'inti',
        levelId: normalizeLevelId(raw.levelId),
        levelTitle: String(raw.levelTitle || ''),
        score: Number(raw.score || 0),
        correctCount: Number(raw.correctCount || 0),
        totalGraded: Number(raw.totalGraded || 1),
        stars: Number(raw.stars || 1),
        xpEarned: Number(raw.xpEarned || 0),
        baseXpAttempted:
          typeof raw.baseXpAttempted === 'number' ? raw.baseXpAttempted : Number(raw.xpEarned || 0),
        xpStatus:
          raw.xpStatus === 'completed_first_attempt' || raw.xpStatus === 'repeat_no_xp'
            ? raw.xpStatus
            : undefined,
        xpCappedReason:
          raw.xpCappedReason === 'stage_claimed' || raw.xpCappedReason === 'subject_completed'
            ? raw.xpCappedReason
            : undefined,
        coinsEarned: Number(raw.coinsEarned || 0),
        coinsCappedReason:
          raw.coinsCappedReason === 'repeat_stage_no_farm' ||
          raw.coinsCappedReason === 'event_cap_5000'
            ? raw.coinsCappedReason
            : undefined,
        improvementDelta: Number(raw.improvementDelta || 0),
        rankingPoints: Number(raw.rankingPoints || 0),
        maxStreak: Number(raw.maxStreak || 0),
        durationSeconds: Number(raw.durationSeconds || 0),
        weakTopics: Array.isArray(raw.weakTopics) ? raw.weakTopics.map(String) : [],
        strongTopics: Array.isArray(raw.strongTopics) ? raw.strongTopics.map(String) : [],
        uraianCount: Number(raw.uraianCount || 0),
        completedAt: String(raw.completedAt || new Date().toISOString()),
      };
      if (raw.serverCreatedAt) {
        existingResultsMap.set(rec.id, {
          ownerUid: String(raw.ownerUid || user.uid),
          completedAt: rec.completedAt,
          serverCreatedAt: raw.serverCreatedAt as Timestamp,
          data: rec,
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'results');
  }

  // 2b. Read existing learning progress (Academy + claimed mission quests)
  try {
    const learnRef = collection(db, 'learning');
    const learnQuery = adminMode
      ? query(learnRef, limit(250))
      : query(learnRef, where('ownerUid', '==', user.uid), limit(250));
    const snap = await getDocs(learnQuery);
    snap.forEach((docSnap) => {
      const raw = docSnap.data();
      if (!raw) return;
      const stuId = String(raw.studentId || docSnap.id);
      if (isDeveloperStudent({ id: stuId })) return;
      const bareNameKey = stuId.replace(/^stu-/, '').replace(/-/g, ' ').trim().toLowerCase();
      if (deletedSet.has(bareNameKey) || deletedSet.has(stuId.toLowerCase())) {
        if (adminMode || raw.ownerUid === user.uid) {
          cloudDeletes.push({ collectionName: 'learning', docId: docSnap.id });
        }
        return;
      }
      if (!raw.serverCreatedAt) return;
      const prog: StudentLearningProgress = {
        gradeLevel:
          typeof raw.gradeLevel === 'string' && /^(sd|smp|sma)-\d{1,2}$/.test(raw.gradeLevel)
            ? raw.gradeLevel
            : 'sd-4',
        completedTopics: Array.isArray(raw.completedTopics) ? raw.completedTopics.map(String) : [],
        claimedQuests:
          raw.claimedQuests && typeof raw.claimedQuests === 'object'
            ? (raw.claimedQuests as Record<string, string[]>)
            : {},
        ...(raw.claimedQuestRewards && typeof raw.claimedQuestRewards === 'object'
          ? { claimedQuestRewards: raw.claimedQuestRewards as Record<string, number> }
          : {}),
        updatedAt: String(raw.updatedAt || new Date().toISOString()),
      };
      existingLearningMap.set(stuId, {
        ownerUid: String(raw.ownerUid || user.uid),
        serverCreatedAt: raw.serverCreatedAt as Timestamp,
        data: prog,
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'learning');
  }

  // 3. Read existing config (only match docSnap.id === configDocId for update target)
  const configDocId = adminMode ? 'global-parent-config' : sanitizeSafeId(`cfg-${user.uid}`, 'cfg');
  try {
    const cfgRef = collection(db, 'configs');
    const cfgQuery = adminMode
      ? query(cfgRef, limit(25))
      : query(cfgRef, where('ownerUid', '==', user.uid), limit(25));
    const snap = await getDocs(cfgQuery);
    for (const docSnap of snap.docs) {
      const raw = docSnap.data();
      if (!raw || !raw.serverCreatedAt) continue;
      const meta: ExistingCloudConfigMeta = {
        ownerUid: String(raw.ownerUid || user.uid),
        serverCreatedAt: raw.serverCreatedAt as Timestamp,
        data: {
          parentName: String(raw.parentName || payload.localConfig.parentName),
          targetScore: Number(raw.targetScore || payload.localConfig.targetScore),
          encouragementNote: String(raw.encouragementNote || ''),
          enforceSchedule:
            typeof raw.enforceSchedule === 'boolean' ? raw.enforceSchedule : true,
        },
      };
      if (docSnap.id === configDocId) {
        existingConfigMeta = meta;
        pulledConfigMeta = meta;
      } else if (!pulledConfigMeta) {
        pulledConfigMeta = meta;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'configs');
  }

  // 4. Prepare batched mutations (max 400 writes per batch so Firestore 500-op limit is respected)
  type PendingWrite = {
    collectionName: 'students' | 'results' | 'learning' | 'configs';
    docId: string;
    data: Record<string, unknown>;
    opType: OperationType.CREATE | OperationType.UPDATE;
  };
  const pendingWrites: PendingWrite[] = [];

  // Map results by studentId/usernameKey for fair XP & coin check (excluding Developer)
  const publicLocalStudents = payload.localStudents.filter((s) => !isDeveloperStudent(s));
  const publicLocalResults = payload.localResults.filter((r) => !isDeveloperStudent(r));

  const allCombinedResultsMap = new Map<string, QuizResultRecord>();
  existingResultsMap.forEach((meta) => allCombinedResultsMap.set(meta.data.id, meta.data));
  for (const r of publicLocalResults) {
    if (!allCombinedResultsMap.has(r.id)) {
      allCombinedResultsMap.set(r.id, r);
    }
  }
  const combinedResults = Array.from(allCombinedResultsMap.values());
  const validStudentIdsForResults = new Set<string>(existingStudentsMap.keys());

  // Students & learning writes (no lockToken, strictly sanitized, excluding tombstones & Developer)
  for (const stu of publicLocalStudents) {
    const cleanName = clampStr(stu.name, 40, '');
    if (cleanName.length < 2) continue;
    if (deletedSet.has(cleanName.toLowerCase())) continue;
    const safeId = sanitizeSafeId(stu.id, 'stu');
    validStudentIdsForResults.add(safeId);
    const existingMeta = existingStudentsMap.get(safeId);
    const resolvedGradeId =
      typeof stu.gradeId === 'string' && /^(sd|smp|sma)-\d{1,2}$/.test(stu.gradeId)
        ? stu.gradeId
        : existingMeta?.data.gradeId || 'sd-4';
    const resolvedGradeLocked =
      typeof stu.gradeLocked === 'boolean'
        ? stu.gradeLocked
        : existingMeta?.data.gradeLocked ?? true;

    const mergedLearn = mergeClientLearningProgress(
      payload.localLearning?.byStudentId?.[safeId],
      existingLearningMap.get(safeId)?.data,
      resolvedGradeId,
    );
    const claimedQuestCoins = computeClaimedQuestCoins(mergedLearn);

    const stuResults = combinedResults.filter(
      (r) =>
        r.studentId === safeId ||
        r.studentName.trim().toLowerCase() === cleanName.toLowerCase(),
    );
    const audit = normalizeStudentAttemptsFairXpAndCoins(stuResults);
    const rawFairXp =
      stuResults.length > 0
        ? computeFairSubjectXpSummary(audit.normalizedAttempts).totalFairXp
        : Math.max(stu.totalXp || 0, existingMeta?.data.totalXp || 0);
    const fairXp = Math.max(rawFairXp, stuResults.length === 0 ? existingMeta?.data.totalXp || 0 : 0);

    const mergedCleared = sanitizeClearedLevels({
      ...(existingMeta?.data.clearedLevels || {}),
      ...(stu.clearedLevels || {}),
    });
    const sundayRewardInfo = getEarnedSundayRewardBundles(
      audit.normalizedAttempts,
      mergedCleared[SUNDAY_EVENT_ID],
    );

    const rawMergedUnlocked = Array.from(
      new Set([
        ...(existingMeta?.data.unlockedItems || []),
        ...(stu.unlockedItems || []),
      ]),
    );
    const cleanedUnlocked = rawMergedUnlocked.filter(
      (id) => sundayRewardInfo.hasEvenWeekClear || !SUNDAY_EVEN_WEEK_REWARD_IDS.includes(id),
    );
    const finalUnlocked = (
      sundayRewardInfo.clearedAll
        ? Array.from(new Set([...cleanedUnlocked, ...sundayRewardInfo.earnedItemIds]))
        : cleanedUnlocked
    )
      .map((x) => clampStr(x, 64, 'item'))
      .slice(0, 120);

    const quizFairCoins =
      audit.normalizedAttempts.length > 0 ? audit.totalFairCoinsEarned : 0;
    const mergedTotalCoinsEarned = clampInt(
      audit.normalizedAttempts.length > 0 || claimedQuestCoins > 0
        ? quizFairCoins + claimedQuestCoins
        : Math.max(stu.totalCoinsEarned || 0, existingMeta?.data.totalCoinsEarned || 0, stu.coins || 0),
      0,
      1000000,
      0,
    );
    const mergedDiscountSaved = clampInt(
      Math.max(stu.shopDiscountSaved || 0, existingMeta?.data.shopDiscountSaved || 0),
      0,
      1000000,
      0,
    );
    const spentCoins = computeUnlockedSpendCoins(finalUnlocked, mergedDiscountSaved);
    const fairCoins =
      stuResults.length > 0 || claimedQuestCoins > 0 || spentCoins > 0
        ? Math.max(0, mergedTotalCoinsEarned - spentCoins)
        : Math.max(stu.coins || 0, existingMeta?.data.coins || 0);

    const chosenAvatar =
      isCustomizedAvatarClient(stu.avatar3d) || !existingMeta?.data.avatar3d
        ? stu.avatar3d
        : isCustomizedAvatarClient(existingMeta.data.avatar3d)
          ? existingMeta.data.avatar3d
          : stu.avatar3d;
    const chosenFrame =
      stu.equippedFrame && stu.equippedFrame !== 'frame_default'
        ? stu.equippedFrame
        : existingMeta?.data.equippedFrame || stu.equippedFrame || 'frame_default';
    const chosenAccessory =
      stu.equippedAccessory && stu.equippedAccessory !== 'none'
        ? stu.equippedAccessory
        : existingMeta?.data.equippedAccessory || stu.equippedAccessory || 'none';

    const mergedAchievements = Array.from(
      new Set([
        ...(existingMeta?.data.achievements || []),
        ...(stu.achievements || []),
        ...(sundayRewardInfo.clearedAll ? [SUNDAY_EVENT_ACHIEVEMENT_ID] : []),
      ]),
    )
      .map((x) => clampStr(x, 64, 'first-step'))
      .slice(0, 60);

    const nextCoins = clampInt(fairCoins, 0, 1000000, 0);
    const nextXp = clampInt(fairXp, 0, 100000, 0);
    const nextAvatar = sanitizeAvatarMap(cleanName, chosenAvatar);
    const nextAccessory = clampStr(chosenAccessory, 64, 'none');
    const nextFrame = clampStr(chosenFrame, 64, 'frame_default');
    const nextUsernameKey = clampStr(cleanName.toLowerCase(), 40, safeId);

    const resolvedSchoolId = clampStr(
      stu.schoolId || existingMeta?.data.schoolId || '',
      48,
      '',
    );
    const resolvedSchoolName = clampStr(
      stu.schoolName || existingMeta?.data.schoolName || '',
      100,
      '',
    );

    const studentMutableFields: Record<string, unknown> = {
      name: cleanName,
      usernameKey: nextUsernameKey,
      coins: nextCoins,
      totalCoinsEarned: mergedTotalCoinsEarned,
      shopDiscountSaved: mergedDiscountSaved,
      totalXp: nextXp,
      unlockedItems: finalUnlocked,
      equippedAccessory: nextAccessory,
      equippedFrame: nextFrame,
      avatar3d: nextAvatar,
      clearedLevels: mergedCleared,
      achievements: mergedAchievements,
      gradeId: resolvedGradeId,
      gradeLocked: resolvedGradeLocked,
      ...(resolvedSchoolId.length >= 2 ? { schoolId: resolvedSchoolId } : {}),
      ...(resolvedSchoolName.length >= 2 ? { schoolName: resolvedSchoolName } : {}),
      serverUpdatedAt: serverTimestamp(),
    };

    if (existingMeta) {
      const ex = existingMeta.data;
      const isStudentSame =
        ex.name === cleanName &&
        ex.coins === nextCoins &&
        ex.totalCoinsEarned === mergedTotalCoinsEarned &&
        (ex.shopDiscountSaved || 0) === mergedDiscountSaved &&
        ex.totalXp === nextXp &&
        ex.equippedAccessory === nextAccessory &&
        ex.equippedFrame === nextFrame &&
        (ex.gradeId || 'sd-4') === resolvedGradeId &&
        (ex.gradeLocked ?? true) === resolvedGradeLocked &&
        JSON.stringify(ex.unlockedItems || []) === JSON.stringify(finalUnlocked) &&
        JSON.stringify(ex.achievements || []) === JSON.stringify(mergedAchievements) &&
        JSON.stringify(ex.clearedLevels || {}) === JSON.stringify(mergedCleared) &&
        JSON.stringify(ex.avatar3d || {}) === JSON.stringify(nextAvatar);

      if (!isStudentSame) {
        pendingWrites.push({
          collectionName: 'students',
          docId: safeId,
          data: studentMutableFields,
          opType: OperationType.UPDATE,
        });
      }
    } else {
      pendingWrites.push({
        collectionName: 'students',
        docId: safeId,
        data: {
          id: safeId,
          ownerUid: user.uid,
          ...studentMutableFields,
          createdAt: clampStr(stu.createdAt, 40, new Date().toISOString()),
          serverCreatedAt: serverTimestamp(),
        },
        opType: OperationType.CREATE,
      });
    }

    const existingLearnMeta = existingLearningMap.get(safeId);
    const hasLearningData =
      mergedLearn.completedTopics.length > 0 ||
      Object.keys(mergedLearn.claimedQuests).length > 0 ||
      Boolean(existingLearnMeta) ||
      Boolean(payload.localLearning?.byStudentId?.[safeId]);

    if (hasLearningData) {
      const validGradeLevel = /^(sd|smp|sma)-\d{1,2}$/.test(mergedLearn.gradeLevel || '')
        ? mergedLearn.gradeLevel
        : resolvedGradeId;
      const nextCompletedTopics = mergedLearn.completedTopics.slice(0, 300);
      const learningMutableFields: Record<string, unknown> = {
        gradeLevel: validGradeLevel,
        completedTopics: nextCompletedTopics,
        claimedQuests: mergedLearn.claimedQuests,
        ...(mergedLearn.claimedQuestRewards &&
        Object.keys(mergedLearn.claimedQuestRewards).length > 0
          ? { claimedQuestRewards: mergedLearn.claimedQuestRewards }
          : {}),
        updatedAt: clampStr(mergedLearn.updatedAt, 40, new Date().toISOString()),
        serverUpdatedAt: serverTimestamp(),
      };
      if (existingLearnMeta) {
        const exL = existingLearnMeta.data;
        const isLearningSame =
          exL.gradeLevel === validGradeLevel &&
          JSON.stringify(exL.completedTopics || []) === JSON.stringify(nextCompletedTopics) &&
          JSON.stringify(exL.claimedQuests || {}) === JSON.stringify(mergedLearn.claimedQuests) &&
          JSON.stringify(exL.claimedQuestRewards || {}) ===
            JSON.stringify(mergedLearn.claimedQuestRewards || {});
        if (!isLearningSame) {
          pendingWrites.push({
            collectionName: 'learning',
            docId: safeId,
            data: learningMutableFields,
            opType: OperationType.UPDATE,
          });
        }
      } else {
        pendingWrites.push({
          collectionName: 'learning',
          docId: safeId,
          data: {
            studentId: safeId,
            ownerUid: user.uid,
            ...learningMutableFields,
            serverCreatedAt: serverTimestamp(),
          },
          opType: OperationType.CREATE,
        });
      }
    }
  }

  // Results writes
  let pushedResultsCount = 0;

  for (const r of publicLocalResults) {
    const cleanResStuName = clampStr(r.studentName, 40, 'Siswa');
    if (cleanResStuName.length < 2) continue;
    if (deletedSet.has(cleanResStuName.toLowerCase())) continue;

    const safeResId = sanitizeSafeId(r.id, 'res');
    const safeStudentId = sanitizeSafeId(
      r.studentId || `stu-${cleanResStuName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      'stu',
    );
    if (!validStudentIdsForResults.has(safeStudentId)) {
      continue;
    }

    const nextXpEarned = clampInt(r.xpEarned, 0, 5000, 0);
    const nextBaseXpAttempted = clampInt(r.baseXpAttempted ?? r.xpEarned, 0, 5000, 0);
    const nextXpStatus: 'completed_first_attempt' | 'repeat_no_xp' =
      r.xpStatus === 'repeat_no_xp'
        ? 'repeat_no_xp'
        : r.xpStatus === 'completed_first_attempt'
          ? 'completed_first_attempt'
          : nextXpEarned > 0
            ? 'completed_first_attempt'
            : 'repeat_no_xp';
    const nextXpCappedReason: 'none' | 'stage_claimed' | 'subject_completed' =
      r.xpCappedReason === 'stage_claimed' || r.xpCappedReason === 'subject_completed'
        ? r.xpCappedReason
        : 'none';
    const nextCoinsEarned = clampInt(r.coinsEarned ?? 0, 0, 2000, 0);
    const nextCoinsCappedReason: 'none' | 'repeat_stage_no_farm' | 'event_cap_5000' =
      r.coinsCappedReason === 'repeat_stage_no_farm' ||
      r.coinsCappedReason === 'event_cap_5000'
        ? r.coinsCappedReason
        : 'none';

    const existingMeta = existingResultsMap.get(safeResId);
    if (existingMeta) {
      const normalizedDiffers =
        existingMeta.data.studentName !== cleanResStuName ||
        existingMeta.data.xpEarned !== nextXpEarned ||
        existingMeta.data.baseXpAttempted !== nextBaseXpAttempted ||
        (existingMeta.data.xpStatus || (existingMeta.data.xpEarned > 0 ? 'completed_first_attempt' : 'repeat_no_xp')) !== nextXpStatus ||
        (existingMeta.data.xpCappedReason || 'none') !== nextXpCappedReason ||
        (existingMeta.data.coinsEarned || 0) !== nextCoinsEarned ||
        (existingMeta.data.coinsCappedReason || 'none') !== nextCoinsCappedReason;
      if (!normalizedDiffers || !adminMode) {
        continue;
      }

      // Partial update matching firestore.rules admin allowlist (never mutates immutable keys)
      pendingWrites.push({
        collectionName: 'results',
        docId: safeResId,
        data: {
          studentName: cleanResStuName,
          xpEarned: nextXpEarned,
          baseXpAttempted: nextBaseXpAttempted,
          xpStatus: nextXpStatus,
          xpCappedReason: nextXpCappedReason,
          coinsEarned: nextCoinsEarned,
          coinsCappedReason: nextCoinsCappedReason,
          serverUpdatedAt: serverTimestamp(),
        },
        opType: OperationType.UPDATE,
      });
      pushedResultsCount += 1;
      continue;
    }

    const resultDocPayload: Record<string, unknown> = {
      id: safeResId,
      studentId: safeStudentId,
      studentName: cleanResStuName,
      ownerUid: user.uid,
      subjectId: clampStr(r.subjectId, 40, 'matematika'),
      subjectTitle: clampStr(r.subjectTitle, 80, 'Kuis ASAS'),
      mode: r.mode === 'lengkap' ? 'lengkap' : 'inti',
      levelId: normalizeLevelId(r.levelId),
      levelTitle: String(r.levelTitle || '').trim().slice(0, 80),
      score: clampInt(r.score, 0, 100, 0),
      correctCount: clampInt(r.correctCount, 0, 200, 0),
      totalGraded: clampInt(r.totalGraded, 1, 200, 1),
      stars: clampInt(r.stars, 1, 3, 1),
      xpEarned: nextXpEarned,
      baseXpAttempted: nextBaseXpAttempted,
      xpStatus: nextXpStatus,
      xpCappedReason: nextXpCappedReason,
      coinsEarned: nextCoinsEarned,
      coinsCappedReason: nextCoinsCappedReason,
      improvementDelta: clampInt(r.improvementDelta ?? 0, 0, 100, 0),
      rankingPoints: clampInt(r.rankingPoints ?? r.score ?? 0, 0, 300, 0),
      maxStreak: clampInt(r.maxStreak, 0, 200, 0),
      durationSeconds: clampInt(r.durationSeconds, 0, 36000, 0),
      weakTopics: (Array.isArray(r.weakTopics) ? r.weakTopics : [])
        .map((t) => clampStr(t, 80, 'Materi'))
        .slice(0, 30),
      strongTopics: (Array.isArray(r.strongTopics) ? r.strongTopics : [])
        .map((t) => clampStr(t, 80, 'Materi'))
        .slice(0, 30),
      uraianCount: clampInt(r.uraianCount, 0, 50, 0),
      completedAt: clampStr(r.completedAt, 40, new Date().toISOString()),
      serverCreatedAt: serverTimestamp(),
      serverUpdatedAt: serverTimestamp(),
    };

    pendingWrites.push({
      collectionName: 'results',
      docId: safeResId,
      data: resultDocPayload,
      opType: OperationType.CREATE,
    });
    pushedResultsCount += 1;
  }

  // Config write (UPDATE mutable keys only when changed and exact configDocId exists, else CREATE)
  const nextCfgParent = clampStr(payload.localConfig.parentName, 60, 'Ayah & Bunda');
  const nextCfgTarget = clampInt(payload.localConfig.targetScore, 50, 100, 80);
  const nextCfgNote = String(payload.localConfig.encouragementNote || '').trim().slice(0, 200);
  const nextCfgEnforce = Boolean(payload.localConfig.enforceSchedule ?? true);
  const configMutableFields: Record<string, unknown> = {
    parentName: nextCfgParent,
    targetScore: nextCfgTarget,
    encouragementNote: nextCfgNote,
    enforceSchedule: nextCfgEnforce,
    serverUpdatedAt: serverTimestamp(),
  };

  const isConfigSame = Boolean(
    existingConfigMeta &&
      existingConfigMeta.data.parentName === nextCfgParent &&
      existingConfigMeta.data.targetScore === nextCfgTarget &&
      existingConfigMeta.data.encouragementNote === nextCfgNote &&
      existingConfigMeta.data.enforceSchedule === nextCfgEnforce,
  );

  if (!isConfigSame) {
    pendingWrites.push({
      collectionName: 'configs',
      docId: configDocId,
      data: existingConfigMeta
        ? configMutableFields
        : {
            ownerUid: user.uid,
            ...configMutableFields,
            serverCreatedAt: serverTimestamp(),
          },
      opType: existingConfigMeta ? OperationType.UPDATE : OperationType.CREATE,
    });
  }

  // 5. Execute tombstoned cloud deletes (if any) & commit phased batched writes (400 ops max per commit)
  const CHUNK_SIZE = 400;
  for (let i = 0; i < cloudDeletes.length; i += CHUNK_SIZE) {
    const delChunk = cloudDeletes.slice(i, i + CHUNK_SIZE);
    const delBatch = writeBatch(db);
    for (const delItem of delChunk) {
      delBatch.delete(doc(db, delItem.collectionName, delItem.docId));
    }
    try {
      await delBatch.commit();
    } catch {
      // ignore non-fatal tombstone cleanup errors
    }
  }

  // Commit students/configs/learning first so exists(/students/...) succeeds before any /results chunk
  const phases: Array<Array<PendingWrite>> = [
    pendingWrites.filter((w) => w.collectionName === 'students' || w.collectionName === 'configs'),
    pendingWrites.filter((w) => w.collectionName === 'learning'),
    pendingWrites.filter((w) => w.collectionName === 'results'),
  ];

  for (const phaseWrites of phases) {
    for (let i = 0; i < phaseWrites.length; i += CHUNK_SIZE) {
      const chunk = phaseWrites.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      for (const op of chunk) {
        const ref = doc(db, op.collectionName, op.docId);
        if (op.opType === OperationType.UPDATE) {
          batch.update(ref, op.data);
        } else {
          batch.set(ref, op.data);
        }
      }
      try {
        await batch.commit();
      } catch (batchErr) {
        let firstFailure: { op: PendingWrite; err: unknown } | null = null;
        for (const op of chunk) {
          const ref = doc(db, op.collectionName, op.docId);
          try {
            if (op.opType === OperationType.UPDATE) {
              await updateDoc(ref, op.data);
            } else {
              await setDoc(ref, op.data);
            }
          } catch (singleErr) {
            if (!firstFailure) {
              firstFailure = { op, err: singleErr };
            }
          }
        }
        if (firstFailure) {
          handleFirestoreError(
            firstFailure.err,
            firstFailure.op.opType,
            `${firstFailure.op.collectionName}/${firstFailure.op.docId}`,
          );
        } else {
          const sample = chunk[0];
          handleFirestoreError(
            batchErr,
            sample ? sample.opType : OperationType.WRITE,
            sample ? `${sample.collectionName}/${sample.docId}` : 'batch',
          );
        }
      }
    }
  }

  const pulledLearning: Record<string, StudentLearningProgress> = {};
  existingLearningMap.forEach((meta, sid) => {
    pulledLearning[sid] = meta.data;
  });

  return {
    pulledStudents: Array.from(existingStudentsMap.values()).map((m) => m.data),
    pulledResults: Array.from(existingResultsMap.values()).map((m) => m.data),
    pulledConfig: pulledConfigMeta ? pulledConfigMeta.data : null,
    pulledLearning,
    pushedStudentsCount: publicLocalStudents.length,
    pushedResultsCount,
    syncedAt: new Date().toISOString(),
  };
}
