import { initializeApp } from 'firebase/app';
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
  query,
  serverTimestamp,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { SHOP_CATALOG, resolveStudentAvatar3d } from '../data/shopCatalog';
import type {
  Avatar3DConfig,
  FrameId,
  LevelId,
  ParentConfig,
  QuizResultRecord,
  StudentProfile,
  SubjectId,
} from '../types/quiz';
import { computeFairSubjectXpSummary } from '../utils/leveling';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const ADMIN_EMAIL = 'fsurya.windy@gmail.com';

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
  return Boolean(email && email.trim().toLowerCase() === ADMIN_EMAIL);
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
  for (const [subId, arr] of Object.entries(raw).slice(0, 20)) {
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
  const docsToDelete: Array<{ col: 'students' | 'results'; id: string }> = [];

  try {
    const stuRef = collection(db, 'students');
    const stuQuery = adminMode ? stuRef : query(stuRef, where('ownerUid', '==', user.uid));
    const stuSnap = await getDocs(stuQuery);
    stuSnap.forEach((docSnap) => {
      const raw = docSnap.data();
      const rawId = String(raw?.id || docSnap.id);
      const rawKey = String(raw?.name || raw?.usernameKey || '').trim().toLowerCase();
      if (rawId === safeId || docSnap.id === safeId || (targetKey && rawKey === targetKey)) {
        docsToDelete.push({ col: 'students', id: docSnap.id });
      }
    });

    const resRef = collection(db, 'results');
    const resQuery = adminMode ? resRef : query(resRef, where('ownerUid', '==', user.uid));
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
    }
  } catch {
    // non-fatal best-effort Firestore delete
  }
}

export interface CloudSyncPayload {
  localStudents: StudentProfile[];
  localResults: QuizResultRecord[];
  localConfig: ParentConfig;
  deletedUsernames?: string[];
}

export interface CloudSyncResult {
  pulledStudents: StudentProfile[];
  pulledResults: QuizResultRecord[];
  pulledConfig: ParentConfig | null;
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

interface ExistingCloudConfigMeta {
  ownerUid: string;
  serverCreatedAt: Timestamp;
  data: ParentConfig;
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
  const deletedSet = new Set(
    (payload.deletedUsernames || [])
      .map((u) => String(u || '').trim().toLowerCase())
      .filter(Boolean),
  );
  const existingStudentsMap = new Map<string, ExistingCloudStudentMeta>();
  const existingResultsMap = new Map<string, ExistingCloudResultMeta>();
  const cloudDeletes: Array<{ collectionName: 'students' | 'results'; docId: string }> = [];
  let existingConfigMeta: ExistingCloudConfigMeta | null = null;

  // 1. Read existing students (and collect tombstoned deletions)
  try {
    const stuRef = collection(db, 'students');
    const stuQuery = adminMode ? stuRef : query(stuRef, where('ownerUid', '==', user.uid));
    const snap = await getDocs(stuQuery);
    snap.forEach((docSnap) => {
      const raw = docSnap.data();
      if (!raw || typeof raw.name !== 'string') return;
      const nameKey = String(raw.name).trim().toLowerCase();
      if (deletedSet.has(nameKey)) {
        if (adminMode || raw.ownerUid === user.uid) {
          cloudDeletes.push({ collectionName: 'students', docId: docSnap.id });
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
    const resQuery = adminMode ? resRef : query(resRef, where('ownerUid', '==', user.uid));
    const snap = await getDocs(resQuery);
    snap.forEach((docSnap) => {
      const raw = docSnap.data();
      if (!raw || typeof raw.studentName !== 'string') return;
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

  // 3. Read existing config
  const configDocId = adminMode ? 'global-parent-config' : sanitizeSafeId(`cfg-${user.uid}`, 'cfg');
  let resolvedConfigMeta: ExistingCloudConfigMeta | null = null;
  try {
    const cfgRef = collection(db, 'configs');
    const cfgQuery = adminMode ? cfgRef : query(cfgRef, where('ownerUid', '==', user.uid));
    const snap = await getDocs(cfgQuery);
    for (const docSnap of snap.docs) {
      if (docSnap.id !== configDocId && resolvedConfigMeta) continue;
      const raw = docSnap.data();
      if (!raw || !raw.serverCreatedAt) continue;
      resolvedConfigMeta = {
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
    }
    existingConfigMeta = resolvedConfigMeta;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'configs');
  }

  // 4. Prepare batched mutations (max 400 writes per batch so Firestore 500-op limit is respected)
  type PendingWrite = {
    collectionName: 'students' | 'results' | 'configs';
    docId: string;
    data: Record<string, unknown>;
    opType: OperationType;
  };
  const pendingWrites: PendingWrite[] = [];

  // Map results by studentId/usernameKey for fair XP check
  const allCombinedResultsMap = new Map<string, QuizResultRecord>();
  existingResultsMap.forEach((meta) => allCombinedResultsMap.set(meta.data.id, meta.data));
  for (const r of payload.localResults) {
    if (!allCombinedResultsMap.has(r.id)) {
      allCombinedResultsMap.set(r.id, r);
    }
  }
  const combinedResults = Array.from(allCombinedResultsMap.values());

  // Students writes (no lockToken, strictly sanitized, excluding tombstones)
  for (const stu of payload.localStudents) {
    const cleanName = clampStr(stu.name, 40, '');
    if (cleanName.length < 2) continue;
    if (deletedSet.has(cleanName.toLowerCase())) continue;
    const safeId = sanitizeSafeId(stu.id, 'stu');
    const existingMeta = existingStudentsMap.get(safeId);

    const stuResults = combinedResults.filter(
      (r) =>
        r.studentId === safeId ||
        r.studentName.trim().toLowerCase() === cleanName.toLowerCase(),
    );
    const fairXp =
      stuResults.length > 0
        ? computeFairSubjectXpSummary(stuResults).totalFairXp
        : stu.totalXp || 0;

    const mergedUnlocked = Array.from(
      new Set([
        ...(existingMeta?.data.unlockedItems || []),
        ...(stu.unlockedItems || []),
      ]),
    )
      .map((x) => clampStr(x, 64, 'item'))
      .slice(0, 120);

    const mergedTotalCoinsEarned = clampInt(
      Math.max(stu.totalCoinsEarned || 0, existingMeta?.data.totalCoinsEarned || 0, stu.coins || 0),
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
    const spentCoins = computeUnlockedSpendCoins(mergedUnlocked, mergedDiscountSaved);
    const fairCoins =
      stuResults.length > 0 || spentCoins > 0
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

    const mergedAchievements = Array.from(
      new Set([
        ...(existingMeta?.data.achievements || []),
        ...(stu.achievements || []),
      ]),
    )
      .map((x) => clampStr(x, 64, 'first-step'))
      .slice(0, 60);

    const studentDocPayload: Record<string, unknown> = {
      id: safeId,
      name: cleanName,
      usernameKey: clampStr(cleanName.toLowerCase(), 40, safeId),
      ownerUid: existingMeta ? existingMeta.ownerUid : user.uid,
      coins: clampInt(fairCoins, 0, 1000000, 0),
      totalCoinsEarned: mergedTotalCoinsEarned,
      shopDiscountSaved: mergedDiscountSaved,
      totalXp: clampInt(fairXp, 0, 100000, 0),
      unlockedItems: mergedUnlocked,
      equippedAccessory: clampStr(stu.equippedAccessory || 'none', 64, 'none'),
      equippedFrame: clampStr(chosenFrame, 64, 'frame_default'),
      avatar3d: sanitizeAvatarMap(cleanName, chosenAvatar),
      clearedLevels: sanitizeClearedLevels({
        ...(existingMeta?.data.clearedLevels || {}),
        ...(stu.clearedLevels || {}),
      }),
      achievements: mergedAchievements,
      createdAt: existingMeta
        ? clampStr(existingMeta.createdAt, 40, new Date().toISOString())
        : clampStr(stu.createdAt, 40, new Date().toISOString()),
      serverCreatedAt: existingMeta ? existingMeta.serverCreatedAt : serverTimestamp(),
      serverUpdatedAt: serverTimestamp(),
    };

    pendingWrites.push({
      collectionName: 'students',
      docId: safeId,
      data: studentDocPayload,
      opType: existingMeta ? OperationType.UPDATE : OperationType.CREATE,
    });
  }

  // Results writes
  const localStudentIds = new Set(
    payload.localStudents.map((s) => sanitizeSafeId(s.id, 'stu')),
  );
  let pushedResultsCount = 0;

  for (const r of payload.localResults) {
    const safeResId = sanitizeSafeId(r.id, 'res');
    const safeStudentId = sanitizeSafeId(
      r.studentId || `stu-${r.studentName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      'stu',
    );
    if (!localStudentIds.has(safeStudentId) && !existingStudentsMap.has(safeStudentId)) {
      continue;
    }

    const existingMeta = existingResultsMap.get(safeResId);
    // Avoid redundant re-writes on immutable attempts unless admin needs XP cap update
    if (existingMeta) {
      const normalizedDiffers =
        existingMeta.data.xpEarned !== r.xpEarned ||
        existingMeta.data.xpStatus !== r.xpStatus ||
        existingMeta.data.xpCappedReason !== r.xpCappedReason ||
        existingMeta.data.coinsEarned !== r.coinsEarned ||
        existingMeta.data.coinsCappedReason !== r.coinsCappedReason;
      if (!normalizedDiffers || (!adminMode && existingMeta.ownerUid !== user.uid)) {
        continue;
      }
      if (!adminMode) {
        // Non-admin cannot change xpEarned/coinsEarned on existing result doc per rules
        continue;
      }
    }

    const resultDocPayload: Record<string, unknown> = {
      id: safeResId,
      studentId: safeStudentId,
      studentName: clampStr(r.studentName, 40, 'Siswa'),
      ownerUid: existingMeta ? existingMeta.ownerUid : user.uid,
      subjectId: clampStr(r.subjectId, 40, 'matematika'),
      subjectTitle: clampStr(r.subjectTitle, 80, 'Kuis ASAS'),
      mode: r.mode === 'lengkap' ? 'lengkap' : 'inti',
      levelId: normalizeLevelId(r.levelId),
      levelTitle: String(r.levelTitle || '').trim().slice(0, 80),
      score: clampInt(r.score, 0, 100, 0),
      correctCount: clampInt(r.correctCount, 0, 200, 0),
      totalGraded: clampInt(r.totalGraded, 1, 200, 1),
      stars: clampInt(r.stars, 1, 3, 1),
      xpEarned: clampInt(r.xpEarned, 0, 5000, 0),
      baseXpAttempted: clampInt(r.baseXpAttempted ?? r.xpEarned, 0, 5000, 0),
      xpStatus:
        r.xpStatus === 'repeat_no_xp'
          ? 'repeat_no_xp'
          : r.xpStatus === 'completed_first_attempt'
            ? 'completed_first_attempt'
            : (r.xpEarned || 0) > 0
              ? 'completed_first_attempt'
              : 'repeat_no_xp',
      xpCappedReason:
        r.xpCappedReason === 'stage_claimed' || r.xpCappedReason === 'subject_completed'
          ? r.xpCappedReason
          : 'none',
      coinsEarned: clampInt(r.coinsEarned ?? 0, 0, 2000, 0),
      coinsCappedReason:
        r.coinsCappedReason === 'repeat_stage_no_farm' ||
        r.coinsCappedReason === 'event_cap_5000'
          ? r.coinsCappedReason
          : 'none',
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
      completedAt: existingMeta
        ? clampStr(existingMeta.completedAt, 40, new Date().toISOString())
        : clampStr(r.completedAt, 40, new Date().toISOString()),
      serverCreatedAt: existingMeta ? existingMeta.serverCreatedAt : serverTimestamp(),
      serverUpdatedAt: serverTimestamp(),
    };

    pendingWrites.push({
      collectionName: 'results',
      docId: safeResId,
      data: resultDocPayload,
      opType: existingMeta ? OperationType.UPDATE : OperationType.CREATE,
    });
    pushedResultsCount += 1;
  }

  // Config write
  const configPayload: Record<string, unknown> = {
    ownerUid: existingConfigMeta ? existingConfigMeta.ownerUid : user.uid,
    parentName: clampStr(payload.localConfig.parentName, 60, 'Ayah & Bunda'),
    targetScore: clampInt(payload.localConfig.targetScore, 50, 100, 80),
    encouragementNote: String(payload.localConfig.encouragementNote || '').trim().slice(0, 200),
    enforceSchedule: Boolean(payload.localConfig.enforceSchedule ?? true),
    serverCreatedAt: existingConfigMeta ? existingConfigMeta.serverCreatedAt : serverTimestamp(),
    serverUpdatedAt: serverTimestamp(),
  };

  pendingWrites.push({
    collectionName: 'configs',
    docId: configDocId,
    data: configPayload,
    opType: existingConfigMeta ? OperationType.UPDATE : OperationType.CREATE,
  });

  // 5. Execute tombstoned cloud deletes (if any) & commit chunked writes (400 ops max per commit)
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

  for (let i = 0; i < pendingWrites.length; i += CHUNK_SIZE) {
    const chunk = pendingWrites.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const op of chunk) {
      batch.set(doc(db, op.collectionName, op.docId), op.data);
    }
    try {
      await batch.commit();
    } catch (error) {
      const sample = chunk[0];
      handleFirestoreError(
        error,
        sample ? sample.opType : OperationType.WRITE,
        sample ? `${sample.collectionName}/${sample.docId}` : 'batch',
      );
    }
  }

  return {
    pulledStudents: Array.from(existingStudentsMap.values()).map((m) => m.data),
    pulledResults: Array.from(existingResultsMap.values()).map((m) => m.data),
    pulledConfig: existingConfigMeta ? existingConfigMeta.data : null,
    pushedStudentsCount: payload.localStudents.length,
    pushedResultsCount,
    syncedAt: new Date().toISOString(),
  };
}
