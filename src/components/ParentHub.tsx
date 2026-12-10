import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Cloud,
  Copy,
  Download,
  GraduationCap,
  KeyRound,
  Layers,
  LogOut,
  Menu,
  RefreshCw,
  ShieldCheck,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { signInWithGoogleParent, signOutFirebaseParent } from '../services/firebaseClient';
import type {
  CmsStore,
  PortalRole,
  PortalSessionState,
} from '../types/platform';
import type {
  AddStudentResult,
  Avatar3DConfig,
  ParentConfig,
  QuizResultRecord,
  StudentProfile,
  SubjectId,
} from '../types/quiz';
import { apiFetch } from '../utils/apiBase';
import { isDeveloperStudent } from '../utils/developer';
import {
  portalApiFetch,
  readStoredPortalSession,
  triggerTextDownload,
  writeStoredPortalSession,
} from '../utils/portalAuth';
import { AdminContentStudioView } from './portal/AdminContentStudioView';
import { ParentPortalView } from './portal/ParentPortalView';
import { PortalAuthGate } from './portal/PortalAuthGate';
import { TeacherPortalView } from './portal/TeacherPortalView';

export type PortalSectionTab = 'parent' | 'teacher' | 'admin' | 'sync';

export interface CloudSyncStatusInfo {
  state: 'idle' | 'syncing' | 'synced' | 'error';
  lastSyncedAt?: string;
  pulledCount?: number;
  message?: string;
}

interface ParentHubProps {
  parentConfig: ParentConfig;
  results: QuizResultRecord[];
  students: StudentProfile[];
  selectedStudent: StudentProfile | null;
  lockedStudent: StudentProfile | null;
  firebaseUser?: User | null;
  cloudSyncing?: boolean;
  cloudSyncNotice?: { text: string; isError?: boolean } | null;
  cloudSyncStatus?: CloudSyncStatusInfo;
  cmsStore?: CmsStore | null;
  initialPortalSection?: 'parent' | 'teacher' | 'admin';
  onCmsUpdated?: (next: CmsStore) => void;
  onManualSync?: () => Promise<void>;
  onSelectStudent: (student: StudentProfile) => void;
  onAddStudent: (name: string, avatar3d?: Avatar3DConfig) => Promise<AddStudentResult>;
  onRenameStudent: (id: string, newName: string) => Promise<{ ok: boolean; error?: string }>;
  onBindStudentOnDevice: (
    student: StudentProfile,
    lockToken: string,
    extraResults?: QuizResultRecord[],
  ) => void;
  onResetDeviceLock: () => void;
  onDeleteStudent: (id: string) => Promise<void>;
  onStudentUpdated: (updated: StudentProfile) => void;
  onSaveConfig: (next: ParentConfig) => Promise<void>;
  onDeleteResult: (id: string) => Promise<void>;
  onReloadData: () => Promise<void>;
  onStartSubject: (id: SubjectId) => void;
  onGoToArena: () => void;
}

const ROLE_LABELS: Record<PortalRole, string> = {
  parent: 'Orang Tua',
  teacher: 'Guru Pengampu',
  admin: 'Admin Studio',
};

export function ParentHub({
  students,
  lockedStudent,
  firebaseUser = null,
  cloudSyncing = false,
  cloudSyncNotice = null,
  cloudSyncStatus,
  cmsStore = null,
  initialPortalSection,
  onCmsUpdated,
  onManualSync,
  onBindStudentOnDevice,
  onResetDeviceLock,
  onSaveConfig,
  onReloadData,
  onGoToArena,
}: ParentHubProps) {
  const [portalSession, setPortalSession] = useState<PortalSessionState | null>(() =>
    readStoredPortalSession(),
  );
  const [verifyingSession, setVerifyingSession] = useState(true);
  const [activeSection, setActiveSection] = useState<PortalSectionTab>('parent');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Admin utility states (links, snapshot export & stealth dev unlock)
  const [copiedPathKey, setCopiedPathKey] = useState<string | null>(null);
  const [downloadingSnapshot, setDownloadingSnapshot] = useState(false);
  const [includeTokensInExport, setIncludeTokensInExport] = useState(false);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);
  const [portalAuthError, setPortalAuthError] = useState<string | null>(null);
  const [devAccessCode, setDevAccessCode] = useState('');
  const [devUnlockBusy, setDevUnlockBusy] = useState(false);
  const [devUnlockError, setDevUnlockError] = useState<string | null>(null);

  const autoFirebaseTriedRef = useRef<string | null>(null);

  const isDeveloperActiveOnDevice = Boolean(lockedStudent && isDeveloperStudent(lockedStudent));
  const publicStudentCount = useMemo(
    () => students.filter((s) => !isDeveloperStudent(s)).length,
    [students],
  );

  // Choose default landing tab based on role + requested URL (/pantau, /guru, /admin)
  const resolveDefaultTabForRole = useCallback(
    (role: PortalRole): PortalSectionTab => {
      if (role === 'parent') return 'parent';
      if (role === 'teacher') return 'teacher';
      if (initialPortalSection === 'parent' || initialPortalSection === 'teacher' || initialPortalSection === 'admin') {
        return initialPortalSection;
      }
      return 'admin';
    },
    [initialPortalSection],
  );

  // Verify stored token on mount, or auto-exchange verified Google session if registered in RBAC
  useEffect(() => {
    let cancelled = false;

    async function validateOrExchange() {
      setVerifyingSession(true);
      const stored = readStoredPortalSession();

      // 1. Live Google Firebase session always refreshes cleanly without needing local HMAC secrets
      if (firebaseUser?.emailVerified && firebaseUser.email) {
        const shouldUseGoogle =
          !stored ||
          stored.authProvider === 'google' ||
          autoFirebaseTriedRef.current !== firebaseUser.email;
        if (shouldUseGoogle) {
          autoFirebaseTriedRef.current = firebaseUser.email;
          try {
            const idToken = await firebaseUser.getIdToken();
            const fbRes = await apiFetch('/api/portal/auth/firebase', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${idToken}`,
              },
              body: JSON.stringify({ idToken }),
            });
            if (fbRes.ok) {
              const fbJson = await fbRes.json().catch(() => null);
              if (!cancelled && fbJson?.account) {
                const session: PortalSessionState = {
                  token: '__google__',
                  expiresAt:
                    fbJson.expiresAt || new Date(Date.now() + 55 * 60 * 1000).toISOString(),
                  account: fbJson.account,
                  authProvider: 'google',
                };
                writeStoredPortalSession(session);
                setPortalAuthError(null);
                setPortalSession(session);
                setActiveSection(resolveDefaultTabForRole(session.account.role));
                setVerifyingSession(false);
                return;
              }
            } else {
              const fbErr = await fbRes.json().catch(() => ({}));
              if (!cancelled && fbErr?.error) {
                setPortalAuthError(String(fbErr.error));
              }
            }
          } catch {
            // fall through to stored local check
          }
        }
      }

      // 2. Fallback check for local username/passcode portal session
      if (stored?.token && stored.authProvider !== 'google') {
        try {
          const meRes = await apiFetch('/api/portal/auth/me', {
            headers: { Authorization: `Bearer ${stored.token}` },
          });
          if (meRes.ok) {
            const meJson = await meRes.json().catch(() => null);
            if (!cancelled && meJson?.account) {
              const refreshed: PortalSessionState = {
                token: stored.token,
                expiresAt: stored.expiresAt,
                account: meJson.account,
                authProvider: 'local',
              };
              writeStoredPortalSession(refreshed);
              setPortalSession(refreshed);
              setActiveSection(resolveDefaultTabForRole(refreshed.account.role));
              setVerifyingSession(false);
              return;
            }
          }
        } catch {
          // fall through to clear & re-auth
        }
      }

      writeStoredPortalSession(null);
      if (!cancelled) {
        setPortalSession(null);
        setVerifyingSession(false);
      }
    }

    void validateOrExchange();
    return () => {
      cancelled = true;
    };
  }, [firebaseUser, resolveDefaultTabForRole]);

  const handleAuthenticated = (session: PortalSessionState) => {
    setPortalSession(session);
    setActiveSection(resolveDefaultTabForRole(session.account.role));
  };

  const handleLogoutPortal = async () => {
    try {
      if (portalSession?.token) {
        await portalApiFetch('/api/portal/auth/logout', portalSession.token, {
          method: 'POST',
        });
      }
    } catch {
      // ignore network errors during signout
    }
    writeStoredPortalSession(null);
    setPortalSession(null);
  };

  const handleCopyUrl = (key: string, path: string) => {
    const full = typeof window !== 'undefined' ? `${window.location.origin}${path}` : path;
    navigator.clipboard?.writeText(full);
    setCopiedPathKey(key);
    window.setTimeout(() => setCopiedPathKey(null), 2000);
  };

  if (verifyingSession) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center px-4">
        <div className="rounded-xl border border-[#E2E8F0] bg-white px-6 py-5 text-sm font-medium text-[#475569]">
          Memverifikasi sesi Portal Terautentikasi...
        </div>
      </div>
    );
  }

  if (!portalSession) {
    return (
      <PortalAuthGate
        firebaseUserEmail={firebaseUser?.email}
        firebaseEmailVerified={firebaseUser?.emailVerified}
        initialError={portalAuthError}
        onGetFirebaseIdToken={
          firebaseUser ? () => firebaseUser.getIdToken() : undefined
        }
        onGoogleLoginClick={async () => {
          await signInWithGoogleParent();
        }}
        onAuthenticated={handleAuthenticated}
        onBackToArena={onGoToArena}
      />
    );
  }

  const account = portalSession.account;
  const navItems: Array<{
    id: PortalSectionTab;
    label: string;
    icon: typeof Users;
  }> =
    account.role === 'parent'
      ? [{ id: 'parent', label: 'Portal Orang Tua', icon: Users }]
      : account.role === 'teacher'
        ? [{ id: 'teacher', label: 'Portal Guru & Kelas', icon: GraduationCap }]
        : [
            { id: 'admin', label: 'Studio Konten & RBAC', icon: Layers },
            { id: 'teacher', label: 'Portal Guru & Kelas', icon: GraduationCap },
            { id: 'parent', label: 'Portal Orang Tua', icon: Users },
            { id: 'sync', label: 'Cloud Sync & Developer', icon: Cloud },
          ];

  const effectiveSection: PortalSectionTab = navItems.some((n) => n.id === activeSection)
    ? activeSection
    : navItems[0].id;

  const activeNavLabel =
    navItems.find((n) => n.id === effectiveSection)?.label || 'Portal PintarVerse';

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-6">
        <div className="px-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#0284C7]">
            PINTARVERSE · PORTAL
          </div>
          <div className="mt-0.5 text-base font-bold text-[#0F172A] tracking-tight">
            Ruang Kendali &amp; Studi
          </div>
        </div>

        <nav className="space-y-1" aria-label="Navigasi Portal">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = effectiveSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveSection(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-sky-50 text-[#0284C7] font-semibold'
                    : 'text-[#475569] hover:bg-slate-50 hover:text-[#0F172A]'
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#0284C7]' : 'text-[#64748B]'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
        <div className="px-2 space-y-0.5">
          <div className="text-xs font-semibold text-[#0F172A] truncate">
            {account.displayName}
          </div>
          <div className="text-[11px] text-[#64748B] truncate">
            {ROLE_LABELS[account.role]} · @{account.username}
          </div>
        </div>

        <div className="space-y-1.5">
          <button
            type="button"
            onClick={onGoToArena}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Buka Arena Siswa
          </button>
          <button
            type="button"
            onClick={() => void handleLogoutPortal()}
            className="w-full flex items-center justify-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#64748B] hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar Portal
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex">
      {/* Desktop Fixed Sidebar (248px) */}
      <aside className="hidden lg:block w-[248px] shrink-0 border-r border-[#E2E8F0] bg-white p-4 sticky top-0 h-screen overflow-y-auto print:hidden">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex print:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-[264px] max-w-[85vw] bg-white h-full border-r border-[#E2E8F0] p-4 shadow-xl">
            <button
              type="button"
              aria-label="Tutup menu"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-3 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Utility Bar (56px) */}
        <header className="sticky top-0 z-30 h-14 border-b border-[#E2E8F0] bg-white px-4 sm:px-6 flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Buka navigasi portal"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-lg border border-[#E2E8F0] p-2 text-[#334155] hover:bg-slate-50"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#64748B] hidden sm:inline">Portal PintarVerse</span>
              <span className="text-[#CBD5E1] hidden sm:inline">/</span>
              <span className="font-semibold text-[#0F172A] truncate">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 text-xs">
            <span className="hidden sm:inline text-[#64748B]">
              {ROLE_LABELS[account.role]}
            </span>
            <span className="hidden sm:inline text-[#CBD5E1]" aria-hidden="true">·</span>
            <span className="font-semibold text-[#0F172A] truncate max-w-[160px]">
              {account.displayName}
            </span>
            <button
              type="button"
              onClick={onGoToArena}
              className="rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1E293B]"
            >
              Arena Siswa
            </button>
          </div>
        </header>

        <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 space-y-6">
          {effectiveSection === 'parent' && (
            <ParentPortalView
              portalToken={portalSession.token}
              cmsStore={cmsStore}
              onConfigSaved={async (nextCfg) => {
                await onSaveConfig(nextCfg);
              }}
            />
          )}

          {effectiveSection === 'teacher' && (
            <TeacherPortalView portalToken={portalSession.token} />
          )}

          {effectiveSection === 'admin' && account.role === 'admin' && (
            <AdminContentStudioView
              portalToken={portalSession.token}
              onCmsUpdated={(publishedCms) => {
                onCmsUpdated?.(publishedCms);
                void onReloadData();
              }}
            />
          )}

          {effectiveSection === 'sync' && account.role === 'admin' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">
                  Sinkronisasi Cloud, Tautan Portal &amp; Mode Uji Developer
                </h1>
                <p className="text-xs text-[#64748B] mt-1">
                  Panel khusus Admin untuk sinkronisasi Google Firestore, penyelarasan data server, serta akses uji Developer terisolasi.
                </p>
              </div>

              {/* Quick Portal & Arena Routes */}
              <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#0F172A]">
                    Tautan Langsung Portal &amp; Arena ({publicStudentCount} Profil Siswa Aktif)
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {[
                    { key: 'arena', label: 'Arena Siswa', path: '/' },
                    { key: 'pantau', label: 'Portal Orang Tua', path: '/pantau' },
                    { key: 'guru', label: 'Portal Guru', path: '/guru' },
                    { key: 'admin', label: 'Studio Admin', path: '/admin' },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#0F172A]">{item.label}</div>
                        <div className="text-[11px] font-mono text-[#64748B] truncate">{item.path}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyUrl(item.key, item.path)}
                        className="rounded-md border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#334155] hover:bg-slate-50 inline-flex items-center gap-1 shrink-0"
                      >
                        {copiedPathKey === item.key ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-600" />
                            Tersalin
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Salin
                          </>
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              {/* Firebase Cloud Sync & Server Re-sync (Opsi B Starter Tier Auto-Pull) */}
              <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#0284C7]">
                      <ShieldCheck className="h-4 w-4" />
                      <span>Sinkronisasi Web → Server &amp; Google Firestore</span>
                      {cloudSyncStatus?.state === 'synced' && (
                        <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          Tersinkron Otomatis
                        </span>
                      )}
                      {cloudSyncStatus?.state === 'syncing' && (
                        <span className="rounded-md bg-sky-50 border border-sky-200 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
                          Menyelaraskan Cloud...
                        </span>
                      )}
                      {cloudSyncStatus?.state === 'error' && (
                        <span className="rounded-md bg-rose-50 border border-rose-200 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                          Perlu Sinkron Ulang
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                      {firebaseUser?.emailVerified
                        ? `Terhubung sebagai Google Admin (${firebaseUser.email}). Saat Anda membuka web setelah republish, sistem otomatis menarik & menggabungkan data terbaru dari Cloud Firestore ke server.`
                        : 'Masuk dengan Google Admin untuk mengaktifkan auto-pull & backup otomatis lintas perangkat.'}
                    </p>
                    {cloudSyncStatus?.lastSyncedAt && (
                      <p className="text-[11px] text-[#475569] mt-1">
                        Sinkronisasi terakhir:{' '}
                        <span className="font-semibold tabular-nums">
                          {new Date(cloudSyncStatus.lastSyncedAt).toLocaleString('id-ID', {
                            timeZone: 'Asia/Jakarta',
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}{' '}
                          WIB
                        </span>
                        {typeof cloudSyncStatus.pulledCount === 'number'
                          ? ` · ${cloudSyncStatus.pulledCount} catatan cloud diselaraskan`
                          : ''}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {firebaseUser ? (
                      <button
                        type="button"
                        onClick={() => void signOutFirebaseParent()}
                        className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-slate-50"
                      >
                        Putuskan Google
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void signInWithGoogleParent()}
                        className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
                      >
                        Login Google Admin
                      </button>
                    )}

                    {onManualSync && (
                      <button
                        type="button"
                        disabled={cloudSyncing}
                        onClick={() => void onManualSync()}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#0284C7] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0369A1] disabled:opacity-50"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${cloudSyncing ? 'animate-spin' : ''}`} />
                        {cloudSyncing ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={downloadingSnapshot}
                      onClick={async () => {
                        setDownloadingSnapshot(true);
                        setSnapshotError(null);
                        try {
                          const exportUrl = includeTokensInExport
                            ? '/api/portal/admin/export?scope=all&format=json&includeTokens=1'
                            : '/api/portal/admin/export?scope=all&format=json';
                          const res = await portalApiFetch(exportUrl, portalSession.token);
                          if (!res.ok) {
                            const errJson = await res.json().catch(() => ({}));
                            setSnapshotError(errJson.error || 'Gagal mengunduh snapshot data.');
                            return;
                          }
                          const text = await res.text();
                          const dateStr = new Date().toISOString().slice(0, 10);
                          triggerTextDownload(
                            `backup-kisi4-${dateStr}.json`,
                            text,
                            'application/json;charset=utf-8',
                          );
                        } catch {
                          setSnapshotError('Koneksi gagal saat mengunduh snapshot.');
                        } finally {
                          setDownloadingSnapshot(false);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-slate-50 disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {downloadingSnapshot ? 'Mengunduh...' : 'Unduh Snapshot (.json)'}
                    </button>

                    <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#475569] cursor-pointer px-1">
                      <input
                        type="checkbox"
                        checked={includeTokensInExport}
                        onChange={(e) => setIncludeTokensInExport(e.target.checked)}
                        className="h-3.5 w-3.5 accent-[#0284C7]"
                      />
                      <span>Sertakan token perangkat di snapshot</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => void onReloadData()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-slate-50"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Muat Ulang Data
                    </button>
                  </div>
                </div>

                {snapshotError && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                    {snapshotError}
                  </div>
                )}

                {(cloudSyncNotice || (cloudSyncStatus?.state === 'error' && cloudSyncStatus.message)) && (
                  <div
                    className={`rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
                      cloudSyncNotice?.isError || cloudSyncStatus?.state === 'error'
                        ? 'border-rose-200 bg-rose-50 text-rose-800'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    }`}
                  >
                    {cloudSyncNotice?.text || cloudSyncStatus?.message}
                  </div>
                )}
              </section>

              {/* Discreet Developer Stealth Access Panel (Admin-only) */}
              <section className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-indigo-700">
                      <KeyRound className="h-4 w-4" />
                      Akses Uji Developer (Stealth Mode)
                    </div>
                    <h2 className="mt-0.5 text-base font-bold text-[#0F172A]">
                      Mode Uji Coba Terisolasi
                    </h2>
                    <p className="text-xs text-[#64748B] max-w-2xl mt-0.5">
                      Membuka pratinjau penuh jenjang SD Kelas 4 &amp; SMP Kelas 8, semua pos &amp; Misi Jum&apos;at, serta toko avatar 0 koin tanpa tampil di peringkat publik.
                    </p>
                  </div>
                  {isDeveloperActiveOnDevice && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={onGoToArena}
                        className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500 inline-flex items-center gap-1.5"
                      >
                        Buka Arena Developer
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={onResetDeviceLock}
                        className="rounded-lg border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#334155] hover:bg-slate-50"
                      >
                        Keluar Mode Dev
                      </button>
                    </div>
                  )}
                </div>

                {!isDeveloperActiveOnDevice && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setDevUnlockBusy(true);
                      setDevUnlockError(null);
                      try {
                        const headers: Record<string, string> = {
                          'Content-Type': 'application/json',
                        };
                        let idToken: string | undefined;
                        if (firebaseUser) {
                          idToken = await firebaseUser.getIdToken().catch(() => undefined);
                          if (idToken) headers.Authorization = `Bearer ${idToken}`;
                        } else if (portalSession.token) {
                          headers.Authorization = `Bearer ${portalSession.token}`;
                        }
                        const res = await apiFetch('/api/developer/unlock', {
                          method: 'POST',
                          headers,
                          body: JSON.stringify({
                            accessCode: devAccessCode.trim() || undefined,
                            idToken,
                          }),
                        });
                        const json = await res.json().catch(() => ({}));
                        if (!res.ok || !json.student || !json.lockToken) {
                          setDevUnlockError(
                            json?.error ||
                              'Akses Developer ditolak. Login Google Admin atau masukkan kode akses Developer.',
                          );
                          return;
                        }
                        onBindStudentOnDevice(
                          json.student as StudentProfile,
                          String(json.lockToken),
                          Array.isArray(json.results)
                            ? (json.results as QuizResultRecord[])
                            : undefined,
                        );
                        setDevAccessCode('');
                        await onReloadData();
                        onGoToArena();
                      } catch {
                        setDevUnlockError('Gagal menghubungi server Developer Unlock.');
                      } finally {
                        setDevUnlockBusy(false);
                      }
                    }}
                    className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
                  >
                    <input
                      type="password"
                      value={devAccessCode}
                      onChange={(e) => setDevAccessCode(e.target.value)}
                      placeholder={
                        firebaseUser?.emailVerified
                          ? 'Google Admin aktif — klik Masuk Mode Developer (atau isi kode)'
                          : 'Masukkan Kode Akses Developer'
                      }
                      className="flex-1 rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] placeholder:text-[#94A3B8] focus:border-indigo-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={devUnlockBusy}
                      className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <Unlock className="h-3.5 w-3.5" />
                      {devUnlockBusy ? 'Memverifikasi...' : 'Masuk Mode Developer'}
                    </button>
                  </form>
                )}

                {devUnlockError && (
                  <p className="text-xs font-medium text-rose-600">{devUnlockError}</p>
                )}
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
