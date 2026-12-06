import { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Crown,
  Flame,
  Sparkles,
  Star,
  Swords,
  TrendingUp,
  X,
} from 'lucide-react';
import { resolveStudentAvatar3d } from '../data/shopCatalog';
import { useLiveActivityTicker, type FloatingLiveCard } from '../hooks/useLiveActivityTicker';
import type { LiveActivityEvent } from '../types/quiz';
import { RobloxAvatarSnapshot } from './RobloxAvatar3D';

function getEventIcon(event: LiveActivityEvent) {
  if (event.styleMeta.isDragon && (event.type === 'pet_unlock' || event.type === 'quiz_start')) {
    return Flame;
  }
  switch (event.type) {
    case 'quiz_start':
      return BookOpen;
    case 'badge_unlock':
      return Award;
    case 'pet_unlock':
      return Sparkles;
    case 'item_unlock':
      return Crown;
    case 'milestone_boss':
      return Swords;
    case 'milestone_record':
      return TrendingUp;
    case 'perfect_score':
      return Star;
    case 'quiz_complete':
    default:
      return CheckCircle2;
  }
}

/**
 * Rarity-strict Live Ticker Card Theme:
 * - ONLY Rare (LANGKA) items/dragons alter the live ticker card theme.
 * - Exclusive, Special & Common items stay clean neutral white so only Langka commands the ticker.
 */
function getFlatUiCardTheme(event: LiveActivityEvent): {
  surfaceClass: string;
  subTextClass: string;
  iconBgClass: string;
  pillClass: string;
} {
  const meta = event.styleMeta;

  if (meta.isDragon) {
    return {
      surfaceClass: 'bg-[#2A0E0E] border-[#F97316] text-[#FFF7ED]',
      subTextClass: 'text-amber-200/90',
      iconBgClass: 'bg-[#EA580C] text-white',
      pillClass: 'bg-[#EA580C] text-white',
    };
  }

  if (meta.rarityTier === 'rare') {
    return {
      surfaceClass: 'bg-[#FFE4E6] border-[#E11D48] text-[#4C0519]',
      subTextClass: 'text-rose-800',
      iconBgClass: 'bg-[#E11D48] text-white',
      pillClass: 'bg-[#BE123C] text-white',
    };
  }

  return {
    surfaceClass: 'bg-white/95 border-slate-200 text-slate-900',
    subTextClass: 'text-slate-600',
    iconBgClass: 'bg-sky-600 text-white',
    pillClass: 'bg-slate-100 text-slate-700',
  };
}

function FloatingLiveChatCard({
  card,
  onDone,
}: {
  card: FloatingLiveCard;
  onDone: (instanceId: string) => void;
}) {
  const { event, durationSec, instanceId } = card;
  const Icon = getEventIcon(event);
  const theme = getFlatUiCardTheme(event);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => onDone(instanceId), Math.round(durationSec * 1000));
    return () => window.clearTimeout(timer);
  }, [durationSec, instanceId, onDone, paused]);

  const avatarCfg = resolveStudentAvatar3d({
    name: event.studentName,
    avatar3d: event.styleMeta.avatar3d,
  });

  const cleanMessage = event.message.startsWith(`${event.studentName} `)
    ? event.message.slice(event.studentName.length + 1)
    : event.message;

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`pointer-events-auto flex items-center gap-2.5 rounded-2xl border-2 px-2.5 py-2 shadow-lg backdrop-blur-md transition-all animate-badge-pop ${theme.surfaceClass}`}
    >
      <RobloxAvatarSnapshot
        config={avatarCfg}
        frame={event.styleMeta.equippedFrame}
        size="sm"
        level={event.styleMeta.level}
        alt={`Avatar ${event.studentName}`}
      />

      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-1.5">
          <span className="font-display text-xs font-bold truncate">
            {event.studentName}
          </span>
          {event.styleMeta.badgeText && event.styleMeta.rarityTier === 'rare' && (
            <span
              className={`inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-px text-[9px] font-extrabold uppercase tracking-wide ${theme.pillClass}`}
            >
              {event.styleMeta.isDragon && <Flame className="h-2.5 w-2.5 text-amber-200" />}
              <span>{event.styleMeta.badgeText}</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-md ${theme.iconBgClass}`}
          >
            <Icon className="h-2.5 w-2.5" />
          </span>
          <p className={`text-[11px] font-semibold line-clamp-1 ${theme.subTextClass}`}>
            {cleanMessage}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onDone(instanceId)}
        aria-label="Tutup notifikasi aktivitas"
        className="shrink-0 rounded-lg p-1 opacity-55 hover:opacity-100 transition"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function LiveActivityTicker() {
  const { floatingCards, dismissCard } = useLiveActivityTicker();

  if (floatingCards.length === 0) {
    return null;
  }

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed top-[74px] md:top-[170px] right-3 sm:right-5 z-20 flex flex-col gap-2 w-[260px] sm:w-[300px] max-w-[calc(100vw-24px)] print:hidden"
    >
      {floatingCards.map((card) => (
        <FloatingLiveChatCard
          key={card.instanceId}
          card={card}
          onDone={dismissCard}
        />
      ))}
    </div>
  );
}
