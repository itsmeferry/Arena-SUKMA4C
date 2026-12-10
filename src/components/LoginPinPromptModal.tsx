import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, KeyRound, Lock, ShieldCheck, X } from 'lucide-react';
import type { StudentProfile } from '../types/quiz';
import { apiFetch } from '../utils/apiBase';
import { sfx } from '../utils/sound';

interface LoginPinPromptModalProps {
  isOpen: boolean;
  student: StudentProfile;
  studentLockToken?: string | null;
  onPinSaved: (updated: StudentProfile) => void;
  onDismiss: () => void;
}

export function LoginPinPromptModal({
  isOpen,
  student,
  studentLockToken,
  onPinSaved,
  onDismiss,
}: LoginPinPromptModalProps) {
  const [pinInput, setPinInput] = useState('');
  const [confirmPinInput, setConfirmPinInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [modalInitialHasPin, setModalInitialHasPin] = useState(() =>
    Boolean(student.hasRecoveryPin),
  );

  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const closeTimerRef = useRef<number | null>(null);
  const prevOpenSessionRef = useRef<{ open: boolean; studentId: string }>({
    open: false,
    studentId: '',
  });

  // Reset form state ONLY when modal opens fresh or switches to a different student
  useEffect(() => {
    const prev = prevOpenSessionRef.current;
    if (isOpen && (!prev.open || prev.studentId !== student.id)) {
      setPinInput('');
      setConfirmPinInput('');
      setErrorMsg(null);
      setSavedSuccess(false);
      setModalInitialHasPin(Boolean(student.hasRecoveryPin));
    }
    if (!isOpen && closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    prevOpenSessionRef.current = { open: isOpen, studentId: student.id };
  }, [isOpen, student.id, student.hasRecoveryPin]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && modalInitialHasPin) {
        onDismissRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, modalInitialHasPin]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  if (!isOpen) return null;

  const hasExistingPin = modalInitialHasPin;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = pinInput.trim();
    const cleanConfirm = confirmPinInput.trim();

    if (!studentLockToken) {
      sfx.playWrong();
      setErrorMsg(
        'Sesi perangkat belum terverifikasi. Coba muat ulang halaman atau minta Orang Tua/Admin mengatur PIN di Portal Pantau.',
      );
      return;
    }
    if (!/^\d{4,6}$/.test(cleanPin)) {
      sfx.playWrong();
      setErrorMsg('PIN harus berupa 4 sampai 6 digit angka (contoh: 1234).');
      return;
    }
    if (cleanPin !== cleanConfirm) {
      sfx.playWrong();
      setErrorMsg('Konfirmasi PIN belum sama. Ketik ulang angka yang sama.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch(
        `/api/students/${encodeURIComponent(student.id)}/recovery-pin`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-student-token': studentLockToken,
          },
          body: JSON.stringify({ pin: cleanPin }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.student) {
        sfx.playWrong();
        setErrorMsg(json?.error || 'Gagal menyimpan PIN login. Coba sesaat lagi.');
        return;
      }

      sfx.playVictory();
      setSavedSuccess(true);
      onPinSaved({ ...(json.student as StudentProfile), hasRecoveryPin: true });
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        onDismissRef.current();
      }, 750);
    } catch {
      sfx.playWrong();
      setErrorMsg('Koneksi bermasalah saat menyimpan PIN.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-pin-prompt-title"
      onClick={() => {
        if (hasExistingPin) onDismiss();
      }}
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-3xl border-2 border-sky-300 bg-white text-slate-900 shadow-2xl animate-badge-pop"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-gradient-to-r from-[#1554B8] to-[#2787F5] px-5 py-4 text-white flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-400 text-slate-950 shadow-sm">
              <KeyRound className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold uppercase tracking-wide text-sky-100">
                Keamanan Akun · {student.name}
              </div>
              <h2
                id="login-pin-prompt-title"
                className="font-display text-lg font-bold leading-snug text-white"
              >
                {hasExistingPin
                  ? 'Perbarui PIN Login Kamu'
                  : 'Buat PIN Login Pribadimu!'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sfx.playTap();
              onDismiss();
            }}
            aria-label="Tutup pengaturan PIN"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="rounded-2xl border border-sky-200 bg-sky-50/80 p-3.5 text-xs text-slate-700 leading-relaxed flex items-start gap-2.5">
            <ShieldCheck className="h-4 w-4 text-[#1554B8] shrink-0 mt-0.5" />
            <span>
              {hasExistingPin
                ? 'Kamu sudah punya PIN Login aktif. Kamu bisa memperbarui PIN baru di sini, atau langsung lanjut belajar memakai PIN lama.'
                : 'Selamat datang kembali! Buat PIN pribadi 4–6 digit angka supaya akun, XP, dan koinmu selalu aman saat masuk lagi atau pindah perangkat.'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="modal-login-pin"
                className="block text-xs font-bold text-slate-700"
              >
                {hasExistingPin ? 'PIN Baru (4–6 digit)' : 'PIN Login (4–6 digit)'}
              </label>
              <input
                id="modal-login-pin"
                type="password"
                inputMode="numeric"
                maxLength={6}
                autoFocus
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setErrorMsg(null);
                }}
                placeholder="Contoh: 1234"
                className="w-full min-h-[46px] rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 py-2 font-mono text-base font-bold tracking-widest text-slate-900 focus:border-[#2787F5] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="modal-login-pin-confirm"
                className="block text-xs font-bold text-slate-700"
              >
                Ulangi PIN
              </label>
              <input
                id="modal-login-pin-confirm"
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={confirmPinInput}
                onChange={(e) => {
                  setConfirmPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setErrorMsg(null);
                }}
                placeholder="Ketik ulang"
                className="w-full min-h-[46px] rounded-xl border-2 border-slate-200 bg-slate-50 px-3.5 py-2 font-mono text-base font-bold tracking-widest text-slate-900 focus:border-[#2787F5] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {errorMsg && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
              {errorMsg}
            </p>
          )}

          {savedSuccess && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>PIN Login berhasil disimpan!</span>
            </div>
          )}

          <div className="flex flex-col-reverse sm:flex-row items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                onDismiss();
              }}
              className="w-full sm:w-auto min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              {hasExistingPin ? 'Tetap Pakai PIN Lama' : 'Nanti di Profil'}
            </button>

            <button
              type="submit"
              disabled={saving || savedSuccess || pinInput.length < 4}
              className="w-full flex-1 min-h-[46px] rounded-xl bg-[#2787F5] hover:bg-[#1554B8] px-4 py-2.5 font-display text-sm font-bold text-white shadow-sm disabled:opacity-50 inline-flex items-center justify-center gap-2 transition whitespace-nowrap"
            >
              <Lock className="h-4 w-4 shrink-0" />
              <span>
                {saving
                  ? 'Menyimpan...'
                  : hasExistingPin
                    ? 'Update PIN Login'
                    : 'Simpan PIN Login'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
