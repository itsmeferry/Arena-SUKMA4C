import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, ChevronDown, ChevronUp, KeyRound, Lock, ShieldCheck, UserPlus } from 'lucide-react';
import type { PortalSessionState } from '../../types/platform';
import { apiFetch } from '../../utils/apiBase';
import { writeStoredPortalSession } from '../../utils/portalAuth';

interface PortalAuthGateProps {
  firebaseUserEmail?: string | null;
  firebaseEmailVerified?: boolean;
  initialError?: string | null;
  onGetFirebaseIdToken?: () => Promise<string | null>;
  onGoogleLoginClick?: () => Promise<void>;
  onAuthenticated: (session: PortalSessionState) => void;
  onBackToArena: () => void;
}

interface AuthStatusResponse {
  initialized: boolean;
  hasAdmin: boolean;
  accountCount: number;
  classCount: number;
}

export function PortalAuthGate({
  firebaseUserEmail,
  firebaseEmailVerified,
  initialError = null,
  onGetFirebaseIdToken,
  onGoogleLoginClick,
  onAuthenticated,
  onBackToArena,
}: PortalAuthGateProps) {
  const [status, setStatus] = useState<AuthStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [mode, setMode] = useState<'login' | 'setup'>('login');
  const [showLocalForm, setShowLocalForm] = useState(false);

  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [passcode, setPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  useEffect(() => {
    if (initialError) {
      setError(initialError);
    }
  }, [initialError]);

  useEffect(() => {
    let cancelled = false;
    setLoadingStatus(true);
    apiFetch('/api/portal/auth/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((json: AuthStatusResponse | null) => {
        if (cancelled) return;
        if (json) {
          setStatus(json);
          if (!json.hasAdmin) {
            setMode('setup');
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Tidak dapat memeriksa status autentikasi server.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingStatus(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/portal/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), passcode }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.token || !json.account) {
        setError(json.error || 'Gagal masuk. Periksa kembali username dan kata sandi.');
        return;
      }
      const session: PortalSessionState = {
        token: json.token,
        expiresAt: json.expiresAt,
        account: json.account,
        authProvider: 'local',
      };
      writeStoredPortalSession(session);
      onAuthenticated(session);
    } catch {
      setError('Koneksi ke server gagal saat proses login.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/portal/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: username.trim(),
          displayName: displayName.trim() || 'Admin Studio SUKMA',
          email: email.trim() || undefined,
          passcode,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.token || !json.account) {
        setError(json.error || 'Gagal membuat akun Admin awal.');
        return;
      }
      const session: PortalSessionState = {
        token: json.token,
        expiresAt: json.expiresAt,
        account: json.account,
        authProvider: 'local',
      };
      writeStoredPortalSession(session);
      onAuthenticated(session);
    } catch {
      setError('Koneksi gagal saat inisialisasi akun Admin.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExchangeFirebaseToken = async () => {
    setError(null);
    setSubmitting(true);
    try {
      if (!firebaseEmailVerified && onGoogleLoginClick) {
        await onGoogleLoginClick();
      }
      const idToken = onGetFirebaseIdToken ? await onGetFirebaseIdToken() : null;
      if (!idToken) {
        setError('Silakan pilih dan selesaikan login akun Google Anda terlebih dahulu.');
        return;
      }
      const res = await apiFetch('/api/portal/auth/firebase', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ idToken }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.account) {
        setError(
          json.error ||
            'Akun Google Anda belum terdaftar di daftar akses Orang Tua, Guru, atau Admin.',
        );
        return;
      }
      const session: PortalSessionState = {
        token: '__google__',
        expiresAt: json.expiresAt || new Date(Date.now() + 55 * 60 * 1000).toISOString(),
        account: json.account,
        authProvider: 'google',
      };
      writeStoredPortalSession(session);
      onAuthenticated(session);
    } catch {
      setError('Verifikasi akun Google gagal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToArena}
            className="inline-flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Arena
          </button>
          <span className="text-xs font-semibold text-[#64748B]">Portal SUKMA · RBAC</span>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-5">
          <div className="space-y-1.5 border-b border-[#E2E8F0] pb-4">
            <div className="flex items-center gap-2 text-[#0284C7]">
              <ShieldCheck className="h-5 w-5" />
              <span className="text-xs font-bold uppercase tracking-wider">
                Akses Terautentikasi Google
              </span>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-[#0F172A]">
              Masuk Portal Orang Tua, Guru &amp; Admin
            </h1>
            <p className="text-xs text-[#64748B] leading-relaxed">
              Setiap peran dibatasi hak aksesnya: Orang Tua hanya melihat anak tertaut, Guru hanya melihat kelas yang diampu, dan Admin mengelola konten serta sinkronisasi cloud.
            </p>
          </div>

          {loadingStatus ? (
            <div className="py-8 text-center text-xs text-[#64748B]">
              Memeriksa status sesi portal...
            </div>
          ) : (
            <>
              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                  {error}
                </div>
              )}

              {(onGetFirebaseIdToken || onGoogleLoginClick) && (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleExchangeFirebaseToken()}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F172A] px-4 py-3 text-sm font-semibold text-white hover:bg-[#1E293B] disabled:opacity-50"
                  >
                    <Lock className="h-4 w-4 text-sky-400" />
                    {submitting
                      ? 'Memverifikasi Google...'
                      : firebaseEmailVerified && firebaseUserEmail
                        ? `Masuk Otomatis sebagai ${firebaseUserEmail}`
                        : 'Masuk dengan Akun Google'}
                  </button>
                  <p className="text-[11px] text-[#64748B] text-center leading-relaxed">
                    Terintegrasi langsung dengan Google Login tanpa kata sandi tambahan atau kunci server manual.
                  </p>
                </div>
              )}

              <div className="pt-2 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => setShowLocalForm((prev) => !prev)}
                  className="w-full flex items-center justify-between rounded-lg px-2 py-1.5 text-xs font-semibold text-[#475569] hover:bg-slate-50"
                >
                  <span>
                    {mode === 'setup' && status && !status.hasAdmin
                      ? 'Alternatif: Buat Akun Lokal (Username & Sandi)'
                      : 'Alternatif: Masuk dengan Username & Kata Sandi'}
                  </span>
                  {showLocalForm ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>

                {showLocalForm && (
                  <div className="mt-3 pt-3 border-t border-[#E2E8F0]">
                    {mode === 'setup' && status && !status.hasAdmin ? (
                      <form onSubmit={handleSetupSubmit} className="space-y-3.5">
                        <div>
                          <label className="block text-xs font-semibold text-[#334155] mb-1">
                            Username Admin
                          </label>
                          <input
                            type="text"
                            required
                            minLength={3}
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="contoh: admin.sukma"
                            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#334155] mb-1">
                            Nama Tampilan
                          </label>
                          <input
                            type="text"
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            placeholder="contoh: Koordinator Kurikulum"
                            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#334155] mb-1">
                            Email Google Opsional
                          </label>
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="opsional@gmail.com"
                            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#334155] mb-1">
                            Kata Sandi (minimal 6 karakter)
                          </label>
                          <input
                            type="password"
                            required
                            minLength={6}
                            value={passcode}
                            onChange={(e) => setPasscode(e.target.value)}
                            placeholder="Buat kata sandi kuat"
                            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={submitting}
                          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0284C7] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0369A1] disabled:opacity-50"
                        >
                          <UserPlus className="h-4 w-4" />
                          {submitting ? 'Membuat Akun...' : 'Aktifkan Admin Lokal & Masuk'}
                        </button>
                      </form>
                    ) : (
                      <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                        <div>
                          <label className="block text-xs font-semibold text-[#334155] mb-1">
                            Username Portal
                          </label>
                          <input
                            type="text"
                            required
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="username orang tua / guru / admin"
                            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-[#334155] mb-1">
                            Kata Sandi Portal
                          </label>
                          <input
                            type="password"
                            required
                            value={passcode}
                            onChange={(e) => setPasscode(e.target.value)}
                            placeholder="Masukkan kata sandi"
                            className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] focus:border-[#0284C7] focus:outline-none"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={submitting}
                          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0284C7] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0369A1] disabled:opacity-50"
                        >
                          <KeyRound className="h-4 w-4" />
                          {submitting ? 'Memverifikasi...' : 'Masuk dengan Username'}
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
