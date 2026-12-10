import { useState } from 'react';
import {
  Check,
  Coins,
  Copy,
  Flame,
  Gamepad2,
  Sparkles,
  Swords,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type { StudentEngagementState } from '../types/platform';
import type { StudentProfile } from '../types/quiz';
import { sfx } from '../utils/sound';

interface MabarDuelPromoModalProps {
  isOpen: boolean;
  student: StudentProfile | null;
  engagement?: StudentEngagementState | null;
  onStartDuel: () => void;
  onDismissToday: () => void;
  onClose: () => void;
}

export function MabarDuelPromoModal({
  isOpen,
  student,
  engagement,
  onStartDuel,
  onDismissToday,
  onClose,
}: MabarDuelPromoModalProps) {
  const [copiedLink, setCopiedLink] = useState(false);

  if (!isOpen) return null;

  const duelWins = engagement?.duelWins || 0;
  const duelPlayed = engagement?.duelMatches || 0;

  const handleCopyInvite = async () => {
    sfx.playTap();
    if (typeof window === 'undefined' || !navigator.clipboard) return;
    try {
      const shareUrl = `${window.location.origin}/?action=duel`;
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mabar-duel-promo-title"
    >
      <div className="my-auto relative w-full max-w-lg overflow-hidden rounded-3xl border-2 border-fuchsia-300 bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xl">
        {/* Vibrant Arena Versus Header */}
        <div className="relative bg-gradient-to-br from-indigo-700 via-fuchsia-600 to-amber-500 px-6 py-5 text-white">
          <button
            type="button"
            aria-label="Tutup tantangan duel"
            onClick={onClose}
            className="absolute right-4 top-4 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full bg-white/20 text-white hover:bg-white/30 transition"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-950 shadow-xs">
            <Flame className="h-3.5 w-3.5 text-rose-600" />
            <span>Tantangan Mabar 1v1 Terbaru</span>
          </div>

          <div className="mt-3 flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-white/50 bg-white/20 shadow-md">
              <Swords className="h-6 w-6 text-amber-200" />
            </div>
            <div>
              <h2
                id="mabar-duel-promo-title"
                className="font-display text-xl sm:text-2xl font-extrabold leading-tight"
              >
                Berani Adu Cepat 1v1 Bareng Teman?
              </h2>
              <p className="text-xs sm:text-sm text-white/90 mt-0.5">
                Buat Kode Room Mabar atau duel kilat lawan Bot Kiko sekarang!
              </p>
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-2xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 p-3">
              <Coins className="mx-auto h-5 w-5 text-amber-600" />
              <div className="mt-1 font-mono text-sm font-extrabold text-amber-800 dark:text-amber-300">
                +35 Koin
              </div>
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Hadiah Menang
              </div>
            </div>
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50 dark:bg-indigo-950/30 p-3">
              <Users className="mx-auto h-5 w-5 text-indigo-600" />
              <div className="mt-1 font-mono text-sm font-extrabold text-indigo-800 dark:text-indigo-300">
                1v1 Live
              </div>
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Kode Room Teman
              </div>
            </div>
            <div className="rounded-2xl border border-fuchsia-200 bg-fuchsia-50 dark:bg-fuchsia-950/30 p-3">
              <Trophy className="mx-auto h-5 w-5 text-fuchsia-600" />
              <div className="mt-1 font-mono text-sm font-extrabold text-fuchsia-800 dark:text-fuchsia-300">
                {duelWins} Menang
              </div>
              <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Dari {duelPlayed} Duel
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3.5 space-y-2 text-xs text-slate-700 dark:text-slate-200">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <Sparkles className="h-4 w-4 text-amber-500 shrink-0" />
              <span>
                Buktikan ketangkasanmu{student ? `, ${student.name}` : ''}!
              </span>
            </div>
            <ul className="space-y-1 pl-1 text-xs leading-relaxed">
              <li className="flex items-start gap-1.5">
                <Zap className="h-3.5 w-3.5 text-fuchsia-600 shrink-0 mt-0.5" />
                <span>5 soal adu cepat — semakin cepat menjawab benar, skor makin tinggi.</span>
              </li>
              <li className="flex items-start gap-1.5">
                <Gamepad2 className="h-3.5 w-3.5 text-indigo-600 shrink-0 mt-0.5" />
                <span>Kumpulkan 3 kemenangan Duel untuk membuka Medali Jawara Mabar &amp; Bonus XP!</span>
              </li>
            </ul>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                onStartDuel();
              }}
              className="flex-1 min-h-[46px] rounded-2xl bg-gradient-to-r from-indigo-600 via-fuchsia-600 to-rose-600 hover:brightness-105 px-4 py-3 font-display text-sm font-extrabold text-white shadow-md transition inline-flex items-center justify-center gap-2"
            >
              <Swords className="h-4 w-4" />
              <span>Mulai Duel 1v1 Sekarang</span>
            </button>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="min-h-[46px] rounded-2xl border-2 border-indigo-200 bg-indigo-50 hover:bg-indigo-100 dark:border-indigo-700 dark:bg-indigo-950/50 px-4 py-3 text-xs font-extrabold text-indigo-800 dark:text-indigo-200 transition inline-flex items-center justify-center gap-1.5 shrink-0"
            >
              {copiedLink ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  <span>Link Tersalin!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  <span>Ajak Teman</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center justify-between pt-1 text-xs">
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                onDismissToday();
              }}
              className="font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 underline"
            >
              Jangan tampilkan lagi hari ini
            </button>
            <button
              type="button"
              onClick={onClose}
              className="font-bold text-slate-600 hover:text-slate-900 dark:text-slate-300"
            >
              Nanti Saja
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
