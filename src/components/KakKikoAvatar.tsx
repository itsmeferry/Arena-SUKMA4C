import {
  Compass,
  Cpu,
  Crown,
  Flame,
  Flower2,
  Leaf,
  Palette,
  Rocket,
  Sparkles,
  Sun,
  Trophy,
  User,
} from 'lucide-react';
import { FRAME_STYLES } from '../data/shopCatalog';
import { MASCOT_OWL_IMAGE } from '../data/subjects';
import type { FrameId } from '../types/quiz';

interface KakKikoAvatarProps {
  frame?: FrameId;
  size?: 'sm' | 'md' | 'lg';
  alt?: string;
}

export function FrameMiniEmblem({
  frame = 'frame_default',
  className = 'h-4 w-4',
}: {
  frame?: FrameId;
  className?: string;
}) {
  switch (frame) {
    case 'frame_sukma_hijau':
      return <Leaf className={className} />;
    case 'frame_sukma_oranye':
      return <Sun className={className} />;
    case 'frame_sukma_batik':
      return <Palette className={className} />;
    case 'frame_sukma_pink':
      return <Flower2 className={className} />;
    case 'frame_sukma_pramuka':
      return <Compass className={className} />;
    case 'frame_rocket':
      return <Rocket className={className} />;
    case 'frame_owl':
      return <OwlFallbackIcon className={className} />;
    case 'frame_lion':
      return <Crown className={className} />;
    case 'frame_galaxy':
      return <Sparkles className={className} />;
    case 'frame_neon_cyber':
      return <Cpu className={className} />;
    case 'frame_royal_batik':
      return <Palette className={className} />;
    case 'frame_champion':
      return <Trophy className={className} />;
    case 'frame_dragon_fire':
      return <Flame className={className} />;
    case 'frame_sunday_champion':
      return <Crown className={className} />;
    default:
      return <User className={className} />;
  }
}

function OwlFallbackIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M5 10a7 7 0 0 1 14 0v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4v-6Z" />
      <circle cx="9.5" cy="10" r="1.5" />
      <circle cx="14.5" cy="10" r="1.5" />
      <path d="M11 13l1 1.5 1-1.5" />
    </svg>
  );
}

export function KakKikoAvatar({
  frame = 'frame_default',
  size = 'md',
  alt = 'Kak Kiko Maskot Quiz',
}: KakKikoAvatarProps) {
  const sizeClass =
    size === 'sm'
      ? 'h-12 w-12 rounded-xl'
      : size === 'lg'
        ? 'h-24 w-24 rounded-3xl'
        : 'h-16 w-16 rounded-2xl';

  const frameStyle = FRAME_STYLES[frame] || FRAME_STYLES.frame_default;

  return (
    <div
      className={`relative shrink-0 overflow-visible border-2 ${frameStyle.borderClass} ${frameStyle.bgClass} ${sizeClass} p-0.5 shadow-sm select-none`}
    >
      <img
        src={MASCOT_OWL_IMAGE}
        alt={alt}
        referrerPolicy="no-referrer"
        className="relative z-[1] h-full w-full rounded-[inherit] object-cover bg-white"
      />

      {/* Frame badge emblem corner */}
      {frame !== 'frame_default' && (
        <span
          className={`absolute -bottom-1.5 -right-1.5 z-[3] flex h-6 w-6 items-center justify-center rounded-full border-2 border-white shadow-sm ${frameStyle.badgeClass}`}
          title={frameStyle.label}
        >
          <FrameMiniEmblem frame={frame} className="h-3.5 w-3.5" />
        </span>
      )}
    </div>
  );
}
