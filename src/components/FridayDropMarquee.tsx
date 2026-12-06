import { ArrowRight, Flame, Gift, Lock, Sparkles } from 'lucide-react';
import { getFridayDropStatus } from '../data/fridayDrop';
import { formatCountdownWib } from '../data/sundayEvent';
import { sfx } from '../utils/sound';

interface FridayDropMarqueeProps {
  onOpenFridayMission: () => void;
  isDeveloper?: boolean;
  hasUnlockedFeatured?: boolean;
  completedToday?: boolean;
}

export function FridayDropMarquee({
  onOpenFridayMission,
  isDeveloper = false,
  hasUnlockedFeatured = false,
  completedToday = false,
}: FridayDropMarqueeProps) {
  const status = getFridayDropStatus();
  const canPlayNow = status.isActive || isDeveloper;
  const rarityLabel = status.rarity === 'rare' ? 'ITEM LANGKA' : 'ITEM EKSKLUSIF';

  const messageText = `${
    canPlayNow ? 'SEDANG BUKA HARI INI' : `MISTERI JUM'AT (${formatCountdownWib(status.secondsUntilChange)})`
  } · Hadiah Rahasia Minggu Ini: ${status.featuredItem?.name || 'Item Misteri'} (${rarityLabel}) · Selesaikan ${status.questionCount} Soal Acak (Nilai ≥ 60) · Terkunci di Toko!`;

  return (
    <div
      className={`group relative overflow-hidden rounded-2xl border-2 px-3 py-2 shadow-sm transition cursor-pointer ${
        status.rarity === 'rare'
          ? 'border-rose-400/70 bg-gradient-to-r from-rose-950 via-slate-900 to-indigo-950 text-white'
          : 'border-cyan-400/70 bg-gradient-to-r from-slate-900 via-sky-950 to-indigo-950 text-white'
      }`}
      onClick={() => {
        sfx.playTap();
        onOpenFridayMission();
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          sfx.playTap();
          onOpenFridayMission();
        }
      }}
      aria-label={`Misi Mystery Drop Jum'at: ${status.featuredItem?.name || 'Hadiah Rahasia'}`}
    >
      <div className="flex items-center gap-2.5">
        <span
          className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-extrabold tracking-wide shrink-0 ${
            canPlayNow
              ? 'bg-emerald-500 text-slate-950'
              : 'bg-amber-400 text-slate-950'
          }`}
        >
          {canPlayNow ? <Flame className="h-3.5 w-3.5" /> : <Gift className="h-3.5 w-3.5" />}
          <span>MISI JUM&apos;AT</span>
        </span>

        <div className="relative flex-1 overflow-hidden min-w-0">
          <div className="flex items-center gap-8 whitespace-nowrap animate-[marquee_22s_linear_infinite] group-hover:[animation-play-state:paused] motion-reduce:animate-none motion-reduce:whitespace-normal text-xs sm:text-sm font-bold">
            <span className="inline-flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-amber-300 shrink-0" />
              <span>{messageText}</span>
            </span>
            <span className="hidden md:inline-flex items-center gap-2 opacity-90" aria-hidden="true">
              <Sparkles className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
              <span>{messageText}</span>
            </span>
          </div>
        </div>

        <span className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-white/25 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white shrink-0">
          {hasUnlockedFeatured || completedToday ? (
            <>
              <Sparkles className="h-3 w-3 text-emerald-300" />
              <span>Terbuka</span>
            </>
          ) : canPlayNow ? (
            <>
              <span>Buka Hadiah</span>
              <ArrowRight className="h-3 w-3" />
            </>
          ) : (
            <>
              <Lock className="h-3 w-3 text-amber-300" />
              <span>Lihat</span>
            </>
          )}
        </span>
      </div>
      <style>{`@keyframes marquee { 0% { transform: translateX(0%); } 100% { transform: translateX(-50%); } }`}</style>
    </div>
  );
}
