import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  Coins,
  Compass,
  Play,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import { MASCOT_OWL_IMAGE } from '../data/subjects';
import { sfx } from '../utils/sound';

export type WalkthroughTargetSection =
  | 'profil'
  | 'world'
  | 'academy'
  | 'mapel'
  | 'event-selesai'
  | 'peringkat';

interface StudentWalkthroughProps {
  isOpen: boolean;
  isRegistered: boolean;
  isSmp?: boolean;
  onClose: () => void;
  onOpenShop?: () => void;
  onFocusHomeSection?: (section: WalkthroughTargetSection) => void;
}

interface WalkthroughStep {
  id: string;
  targetId: string;
  focusSection?: WalkthroughTargetSection;
  stepLabel: string;
  title: string;
  description: string;
  tip: string;
  actionLabel?: string;
  icon: 'profile' | 'world' | 'academy' | 'quiz' | 'shop' | 'leaderboard';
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
  isSmp = false,
  onClose,
  onOpenShop,
  onFocusHomeSection,
}: StudentWalkthroughProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [spotlightRect, setSpotlightRect] = useState<SpotlightRect | null>(null);

  const steps: WalkthroughStep[] = [
    {
      id: 'profile',
      targetId: 'profil-pemain',
      focusSection: 'profil',
      stepLabel: 'Langkah 1 dari 6 · Kelas, Username & PIN',
      title: isRegistered
        ? 'Profil & PIN Keamanan Akunmu'
        : 'Pilih Kelas, Buat Username & PIN Login!',
      description: isRegistered
        ? 'Di bagian atas & menu Profil, kamu bisa memantau Level, Koin, XP Adil, serta membuat atau memperbarui PIN Login 4–6 digit agar akunmu selalu aman.'
        : 'Mulai dengan memilih kelas belajarmu (Kelas 4 SD atau Kelas 8 SMP), lalu buat Username, PIN Login 4–6 digit, dan atur Avatar 3D awalmu!',
      tip: isRegistered
        ? 'Ingat selalu PIN Login 4–6 digitmu agar mudah masuk kembali dari HP atau browser lain.'
        : 'Pilih kelas dengan teliti di Langkah 1 karena materi & peta 3D akan disesuaikan untukmu.',
      icon: 'profile',
    },
    {
      id: 'world',
      targetId: isRegistered ? 'home-hero-stage' : 'profil-pemain',
      focusSection: 'world',
      stepLabel: 'Langkah 2 dari 6 · Peta Dunia 3D',
      title: isSmp ? 'Jelajahi Peta Sains 3D' : 'Jelajahi Dunia 3D PintarVerse',
      description: isSmp
        ? 'Klik "Jelajahi Sekarang" atau menu "Jelajahi" di samping untuk berkeliling pulau sains 3D dan masuk langsung ke modul OSN IPA!'
        : 'Klik "Jelajahi Sekarang" di Panggung Utama untuk berkeliling 6 pulau Dunia 3D PintarVerse interaktif dan menemukan pos latihan di tiap pulau!',
      tip: 'Setiap pulau punya tema unik dan penanda progres bintang yang sudah kamu raih.',
      icon: 'world',
    },
    {
      id: 'academy',
      targetId: 'home-hub-tabs',
      focusSection: 'academy',
      stepLabel: 'Langkah 3 dari 6 · Pusat Materi Academy',
      title: isSmp ? 'Pelajari Konsep OSN di Academy' : 'Belajar Ringkas di PintarVerse Academy',
      description:
        'Sebelum bertanding kuis, buka menu "Belajar" untuk membaca rangkuman konsep kilat! Menuntaskan 1 topik bacaan langsung memberimu bonus +50 XP.',
      tip: 'Jika ada soal yang sulit saat ujian, kamu bisa langsung loncat ke topik Academy terkait.',
      icon: 'academy',
    },
    {
      id: 'quiz',
      targetId: 'home-hub-panel',
      focusSection: 'mapel',
      stepLabel: 'Langkah 4 dari 6 · Cara Main Kuis & Mapel',
      title: 'Pilih Mapel di Hub Beranda & Taklukkan Pos!',
      description:
        'Menu Beranda kini ringkas dengan tab khusus! Pilih tab "Mapel & Jadwal" untuk melihat ujian hari ini, klik "Main", lalu taklukkan Pos 1 hingga Pos Bos untuk panen Koin, XP, dan Badge.',
      tip: 'Selesaikan mapel jadwal sebelumnya (atau Modul 1–4 berurutan di SMP) supaya tahap berikutnya terbuka.',
      icon: 'quiz',
    },
    {
      id: 'shop',
      targetId: isRegistered ? 'btn-toko-koin' : 'home-hub-tabs',
      focusSection: 'event-selesai',
      stepLabel: 'Langkah 5 dari 6 · Studio 360°, Toko & Event Selesai',
      title: 'Studio Avatar 360°, Event Aktif & Event Selesai',
      description:
        'Tukarkan koin hasil belajarmu di Toko Avatar (Topi, Sayap, Pet, Joget, Bingkai)! Di Beranda juga tersedia tab "Event & Selesai" untuk mengecek event aktif maupun arsip event yang sudah berakhir.',
      tip: isRegistered
        ? 'Kamu bisa langsung menekan tombol "Buka Toko Avatar" di bawah atau cek menu Event Selesai.'
        : 'Setelah membuat profil, tombol Studio & Toko Koin aktif di HUD atas.',
      actionLabel: isRegistered ? 'Coba Buka Toko Avatar' : undefined,
      icon: 'shop',
    },
    {
      id: 'leaderboard',
      targetId: 'home-hub-panel',
      focusSection: 'peringkat',
      stepLabel: 'Langkah 6 dari 6 · Podium Juara 3D',
      title: 'Tampil di Podium Para Juara!',
      description:
        'Buka tab "Peringkat & Koleksi" di Beranda atau klik Leaderboard di dok bawah untuk melihat posisimu di Podium 3D, lengkap dengan filter per mapel!',
      tip: 'Nilai tinggi + combo streak terjaga di setiap mapel membuat total poin peringkatmu melonjak!',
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

    if (currentStep.focusSection) {
      onFocusHomeSection?.(currentStep.focusSection);
    }

    const updateRect = () => {
      const el =
        document.getElementById(currentStep.targetId) ||
        document.getElementById('profil-pemain');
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

    const scrollTimer = window.setTimeout(() => {
      const el =
        document.getElementById(currentStep.targetId) ||
        document.getElementById('profil-pemain');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      updateRect();
    }, 90);

    const timers = [150, 320, 560].map((ms) => setTimeout(updateRect, ms));
    window.addEventListener('scroll', updateRect, { passive: true });
    window.addEventListener('resize', updateRect);

    return () => {
      clearTimeout(scrollTimer);
      timers.forEach(clearTimeout);
      window.removeEventListener('scroll', updateRect);
      window.removeEventListener('resize', updateRect);
    };
  }, [isOpen, stepIndex, currentStep.targetId, currentStep.focusSection, onFocusHomeSection]);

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
    if (currentStep.icon === 'profile') return <ShieldCheck className="h-4 w-4 text-sky-600" />;
    if (currentStep.icon === 'world') return <Compass className="h-4 w-4 text-indigo-600" />;
    if (currentStep.icon === 'academy') return <BookOpen className="h-4 w-4 text-emerald-600" />;
    if (currentStep.icon === 'quiz') return <Play className="h-4 w-4 text-sky-600" />;
    if (currentStep.icon === 'shop') return <CalendarCheck2 className="h-4 w-4 text-amber-600" />;
    return <Trophy className="h-4 w-4 text-amber-600" />;
  };

  return (
    <div
      className="fixed inset-0 z-[60]"
      role="dialog"
      aria-modal="true"
      aria-label="Tur Panduan Interaktif PintarVerse"
    >
      {/* Click-blocker backdrop */}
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
        className={`fixed z-[70] inset-x-3 sm:inset-x-auto sm:right-6 sm:w-[460px] max-h-[82vh] overflow-y-auto rounded-3xl border-2 border-sky-200 bg-white p-5 shadow-2xl space-y-4 transition-all duration-300 ${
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
                <UserCheck className="h-3.5 w-3.5 shrink-0" />
                <span>Tur Panduan Interaktif</span>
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
            <span>Tutup</span>
          </button>
        </div>

        {/* Clickable 6-Step Progress Bars */}
        <div className="grid grid-cols-6 gap-1.5" role="tablist" aria-label="Langkah Tur Panduan">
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
                className={`h-2.5 rounded-full transition-all ${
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
            <span>{currentStep.actionLabel || 'Coba Buka Toko Avatar Sekarang'}</span>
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
            className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1.5 whitespace-nowrap"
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
              className="flex-1 min-h-[44px] rounded-xl bg-emerald-600 border-b-4 border-emerald-800 px-4 py-2 font-display text-xs sm:text-sm font-bold text-white hover:bg-emerald-500 active:translate-y-0.5 transition inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>Siap, Mulai Belajar!</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                setStepIndex((i) => Math.min(steps.length - 1, i + 1));
              }}
              className="flex-1 min-h-[44px] rounded-xl bg-sky-600 border-b-4 border-sky-800 px-4 py-2 font-display text-xs sm:text-sm font-bold text-white hover:bg-sky-500 active:translate-y-0.5 transition inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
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
