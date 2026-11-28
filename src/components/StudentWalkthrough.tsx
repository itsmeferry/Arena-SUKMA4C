import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Coins,
  Compass,
  Play,
  Sparkles,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import { MASCOT_OWL_IMAGE } from '../data/subjects';
import { sfx } from '../utils/sound';

interface StudentWalkthroughProps {
  isOpen: boolean;
  isRegistered: boolean;
  onClose: () => void;
  onOpenShop?: () => void;
}

interface WalkthroughStep {
  id: string;
  targetId: string;
  stepLabel: string;
  title: string;
  description: string;
  tip: string;
  icon: 'profile' | 'quiz' | 'shop' | 'leaderboard';
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function StudentWalkthrough({
  isOpen,
  isRegistered,
  onClose,
  onOpenShop,
}: StudentWalkthroughProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [spotlightRect, setSpotlightRect] = useState<SpotlightRect | null>(null);

  const steps: WalkthroughStep[] = [
    {
      id: 'profile',
      targetId: 'profil-pemain',
      stepLabel: 'Langkah 1 dari 4 · Profil & Avatar 3D',
      title: isRegistered
        ? 'Ini Kartu Profil & Koleksimu!'
        : 'Buat Nama & Avatar 3D Pertamamu!',
      description: isRegistered
        ? 'Di bagian ini kamu bisa memantau jumlah Koin Belajar saat ini, total XP, Badge Mapel yang berhasil diraih, serta melihat Avatar 3D milikmu.'
        : 'Ketik namamu, atur warna, rambut, baju, & ekspresi Avatar 3D sesukamu, lalu tekan "Buat Profil & Kunci Username". Profilmu akan terkunci aman agar tidak tertukar dengan teman lain.',
      tip: isRegistered
        ? 'Klik "Gaya 3D" atau "Bingkai" di kartu profil kapan saja untuk mengubah tampilan avatarmu.'
        : 'Ingin gaya instan? Coba tekan tombol "Acak Gaya" di bawah preview Avatar 3D!',
      icon: 'profile',
    },
    {
      id: 'quiz',
      targetId: 'jadwal-ujian',
      stepLabel: 'Langkah 2 dari 4 · Cara Memulai Kuis',
      title: 'Pilih Mapel & Taklukkan Peta Level!',
      description:
        'Lihat jadwal ujian di bagian ini atau gulir ke Daftar Mapel. Ketuk tombol "Main" pada mapel yang sudah terbuka! Di dalam kuis, selesaikan Pos 1, Pos 2, Pos 3, hingga Pos Bos Akhir untuk meraih Bintang, XP, Badge Mapel, dan Koin.',
      tip: 'Selesaikan mapel jadwal hari sebelumnya dulu supaya ujian hari berikutnya ikut terbuka!',
      icon: 'quiz',
    },
    {
      id: 'shop',
      targetId: isRegistered ? 'btn-toko-koin' : 'profil-pemain',
      stepLabel: 'Langkah 3 dari 4 · Cara Menggunakan Toko Koin',
      title: 'Tukar Koin di Toko Avatar & Cek Riwayatnya!',
      description:
        'Setiap menjawab benar, menjaga combo streak, atau menaikkan nilai, kamu akan mendapat Koin! Buka "Toko Avatar" di pojok kanan atas untuk membeli Topi 3D, Kacamata, Kostum Baju, Sayap/Jetpack, Bingkai Eksklusif, sekaligus melihat riwayat dari mapel mana saja koinmu terkumpul.',
      tip: isRegistered
        ? 'Kamu bisa langsung menekan tombol "Coba Buka Toko Koin" di bawah untuk melihat isi toko & riwayat koinmu.'
        : 'Setelah membuat profil di Langkah 1, tombol "Toko Avatar (Koin)" akan muncul di pojok kanan atas.',
      icon: 'shop',
    },
    {
      id: 'leaderboard',
      targetId: 'papan-peringkat',
      stepLabel: 'Langkah 4 dari 4 · Papan Peringkat',
      title: 'Naik ke Podium Para Juara!',
      description:
        'Avatar 3D dan koleksi Badge Mapel-mu akan tampil gagah di Podium Para Juara dan Papan Peringkat! Gunakan dropdown filter di pojok kanan atas Papan Peringkat untuk melihat Peringkat Gabungan Semua Mapel atau memilih mapel tertentu.',
      tip: 'Kerjakan lebih banyak mapel agar Total Skor Gabunganmu makin tinggi!',
      icon: 'leaderboard',
    },
  ];

  const currentStep = steps[stepIndex] || steps[0];

  useEffect(() => {
    if (!isOpen) {
      setStepIndex(0);
      setSpotlightRect(null);
      return;
    }

    const updateRect = () => {
      const el = document.getElementById(currentStep.targetId);
      if (!el) {
        setSpotlightRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      const pad = 8;
      const top = Math.max(8, r.top - pad);
      const left = Math.max(8, r.left - pad);
      const maxWidth = window.innerWidth - left - 8;
      const maxHeight = window.innerHeight - top - 8;
      setSpotlightRect({
        top,
        left,
        width: Math.min(r.width + pad * 2, maxWidth),
        height: Math.min(r.height + pad * 2, maxHeight),
      });
    };

    const el = document.getElementById(currentStep.targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    updateRect();
    const timers = [120, 300, 520, 750].map((ms) => setTimeout(updateRect, ms));
    window.addEventListener('scroll', updateRect, { passive: true });
    window.addEventListener('resize', updateRect);

    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('scroll', updateRect);
      window.removeEventListener('resize', updateRect);
    };
  }, [isOpen, stepIndex, currentStep.targetId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isLastStep = stepIndex === steps.length - 1;
  const placeCardAtTop =
    spotlightRect !== null &&
    typeof window !== 'undefined' &&
    spotlightRect.top > window.innerHeight * 0.45;

  const renderStepIcon = () => {
    if (currentStep.icon === 'profile') return <UserCheck className="h-4 w-4 text-sky-600" />;
    if (currentStep.icon === 'quiz') return <Play className="h-4 w-4 text-emerald-600" />;
    if (currentStep.icon === 'shop') return <Coins className="h-4 w-4 text-amber-600" />;
    return <Trophy className="h-4 w-4 text-amber-600" />;
  };

  return (
    <div
      className="fixed inset-0 z-[60]"
      role="dialog"
      aria-modal="true"
      aria-label="Tur Panduan Interaktif Arena Kisi-Kisi"
    >
      {/* Click-blocker backdrop (dimmed via spotlight boxShadow when target exists, or full tint fallback) */}
      <div
        className={`fixed inset-0 ${spotlightRect ? 'bg-transparent' : 'bg-slate-950/60'}`}
        onClick={onClose}
      />

      {/* Real Element Spotlight Cutout */}
      {spotlightRect && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-3xl border-4 border-amber-400 transition-all duration-300"
          style={{
            top: spotlightRect.top,
            left: spotlightRect.left,
            width: spotlightRect.width,
            height: spotlightRect.height,
            boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.58)',
          }}
        />
      )}

      {/* Floating Kak Kiko Guide Card */}
      <div
        className={`fixed z-[70] inset-x-3 sm:inset-x-auto sm:right-6 sm:w-[440px] max-h-[82vh] overflow-y-auto rounded-3xl border-2 border-sky-200 bg-white p-5 shadow-2xl space-y-4 transition-all duration-300 ${
          placeCardAtTop ? 'top-20' : 'bottom-4 sm:bottom-6'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={MASCOT_OWL_IMAGE}
              alt="Kak Kiko Pemandu"
              referrerPolicy="no-referrer"
              className="h-12 w-12 rounded-2xl border border-amber-200 bg-amber-50 object-cover shrink-0"
            />
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-sky-700">
                <Compass className="h-3.5 w-3.5 shrink-0" />
                <span>Tur Panduan Kak Kiko</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
                {renderStepIcon()}
                <span className="truncate">{currentStep.stepLabel}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sfx.playTap();
              onClose();
            }}
            aria-label="Lewati Tur Panduan"
            className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100 shrink-0"
          >
            <X className="h-3.5 w-3.5" />
            <span>Lewati</span>
          </button>
        </div>

        {/* Clickable Step Indicators */}
        <div className="grid grid-cols-4 gap-1.5" role="tablist" aria-label="Langkah Tur Panduan">
          {steps.map((s, idx) => {
            const active = idx === stepIndex;
            const completed = idx < stepIndex;
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  sfx.playTap();
                  setStepIndex(idx);
                }}
                className={`h-2 rounded-full transition-all ${
                  active
                    ? 'bg-sky-600'
                    : completed
                      ? 'bg-emerald-500'
                      : 'bg-slate-200 hover:bg-slate-300'
                }`}
                aria-label={`Buka ${s.stepLabel}`}
              />
            );
          })}
        </div>

        <div className="space-y-2">
          <h3 className="font-display text-lg sm:text-xl font-bold text-slate-900 leading-snug">
            {currentStep.title}
          </h3>
          <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
            {currentStep.description}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/75 px-3.5 py-2.5 flex items-start gap-2 text-xs font-semibold text-amber-950">
          <Sparkles className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <span>{currentStep.tip}</span>
        </div>

        {/* Optional Interactive Try-It Action on Toko Koin step */}
        {currentStep.id === 'shop' && isRegistered && onOpenShop && (
          <button
            type="button"
            onClick={() => {
              sfx.playTap();
              onClose();
              onOpenShop();
            }}
            className="w-full min-h-[42px] rounded-xl border-2 border-amber-400 bg-amber-50 px-4 py-2 font-display text-xs sm:text-sm font-bold text-amber-950 hover:bg-amber-100 inline-flex items-center justify-center gap-2 transition"
          >
            <Coins className="h-4 w-4 text-amber-600" />
            <span>Coba Buka Toko Koin Sekarang</span>
          </button>
        )}

        {/* Navigation Controls */}
        <div className="flex items-center justify-between gap-2.5 pt-1">
          <button
            type="button"
            disabled={stepIndex === 0}
            onClick={() => {
              sfx.playTap();
              setStepIndex((i) => Math.max(0, i - 1));
            }}
            className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Sebelumnya</span>
          </button>

          {isLastStep ? (
            <button
              type="button"
              onClick={() => {
                sfx.playVictory();
                onClose();
              }}
              className="flex-1 min-h-[44px] rounded-xl bg-emerald-600 border-b-4 border-emerald-800 px-4 py-2 font-display text-xs sm:text-sm font-bold text-white hover:bg-emerald-500 active:translate-y-0.5 transition inline-flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Mengerti, Mulai Belajar!</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                setStepIndex((i) => Math.min(steps.length - 1, i + 1));
              }}
              className="flex-1 min-h-[44px] rounded-xl bg-sky-600 border-b-4 border-sky-800 px-4 py-2 font-display text-xs sm:text-sm font-bold text-white hover:bg-sky-500 active:translate-y-0.5 transition inline-flex items-center justify-center gap-1.5"
            >
              <span>Lanjut ({stepIndex + 2}/{steps.length})</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
