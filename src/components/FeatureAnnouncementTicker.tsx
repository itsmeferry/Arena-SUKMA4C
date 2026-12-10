import { Flame, KeyRound, Megaphone, Sparkles, Swords, Trophy, Zap } from 'lucide-react';
import { sfx } from '../utils/sound';

export type TickerTargetAction = 'duel' | 'raid' | 'checkin' | 'badges' | 'create-pin';

interface FeatureAnnouncementTickerProps {
  showPinReminder: boolean;
  highestRaidBossLevel?: number;
  streakDays?: number;
  onAction: (action: TickerTargetAction) => void;
}

interface TickerSegment {
  id: string;
  action: TickerTargetAction;
  badge: string;
  text: string;
  toneClass: string;
  icon: typeof Swords;
}

export function FeatureAnnouncementTicker({
  showPinReminder,
  highestRaidBossLevel = 0,
  streakDays = 0,
  onAction,
}: FeatureAnnouncementTickerProps) {
  const nextBoss = Math.max(1, highestRaidBossLevel + 1);

  const baseSegments: TickerSegment[] = [
    {
      id: 'duel-mabar',
      action: 'duel',
      badge: '1v1 MABAR',
      text: 'Tantang teman pakai Kode Room atau Bot Kiko di Duel 1v1! Raih +35 Koin & Badge Jawara Mabar!',
      toneClass: 'bg-fuchsia-500 text-white',
      icon: Swords,
    },
    {
      id: 'coop-raid',
      action: 'raid',
      badge: `RAID BOSS LV.${nextBoss}`,
      text: 'Co-Op Arena makin seru! Soal & tantangan diacak tiap hari/sesi + Boss naik tingkat makin menantang!',
      toneClass: 'bg-indigo-600 text-white',
      icon: Zap,
    },
    {
      id: 'daily-checkin',
      action: 'checkin',
      badge: `CHECK-IN ${streakDays}H`,
      text: 'Check-In Harian dijamin tersimpan aman & reset otomatis setiap pukul 07.00 WIB!',
      toneClass: 'bg-amber-500 text-slate-950',
      icon: Flame,
    },
    {
      id: 'levels-badges',
      action: 'badges',
      badge: 'LV.20 & 13 BADGE BARU',
      text: 'Update Level hingga Lv.20 Supreme & 13 Medali/Stiker baru dari seluruh mode permainan!',
      toneClass: 'bg-emerald-600 text-white',
      icon: Trophy,
    },
  ];

  if (showPinReminder) {
    baseSegments.unshift({
      id: 'pin-security',
      action: 'create-pin',
      badge: 'KEAMANAN AKUN',
      text: 'Belum punya PIN Login? Buat PIN 4–6 digit sekarang agar akun aman & gampang pindah HP!',
      toneClass: 'bg-rose-600 text-white',
      icon: KeyRound,
    });
  }

  // Duplicate list for seamless infinite CSS marquee loop
  const loopedSegments = [...baseSegments, ...baseSegments];

  return (
    <div
      className="relative flex items-center gap-2 overflow-hidden rounded-2xl border border-sky-300/60 bg-gradient-to-r from-[#1554B8] via-[#1D4ED8] to-[#3730A3] p-1.5 text-white shadow-sm"
      aria-label="Informasi Update Fitur PintarVerse"
    >
      {/* Clean Padded Left Indicator Pill */}
      <button
        type="button"
        onClick={() => {
          sfx.playTap();
          onAction(baseSegments[0]?.action || 'duel');
        }}
        className="relative z-10 inline-flex items-center gap-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 px-2.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-950 shrink-0 shadow-xs transition cursor-pointer"
      >
        <Megaphone className="h-3.5 w-3.5 text-rose-700 shrink-0" />
        <span className="hidden sm:inline">Update</span>
        <span className="sm:hidden">Baru</span>
      </button>

      {/* Smooth-Faded Marquee Viewport */}
      <div
        className="relative flex-1 min-w-0 overflow-hidden py-0.5"
        style={{
          maskImage:
            'linear-gradient(to right, transparent 0px, black 18px, black calc(100% - 18px), transparent 100%)',
          WebkitMaskImage:
            'linear-gradient(to right, transparent 0px, black 18px, black calc(100% - 18px), transparent 100%)',
        }}
      >
        <div className="animate-arena-marquee items-center gap-5 px-4">
          {loopedSegments.map((seg, idx) => {
            const Icon = seg.icon;
            return (
              <button
                key={`${seg.id}-${idx}`}
                type="button"
                onClick={() => {
                  sfx.playTap();
                  onAction(seg.action);
                }}
                className="group inline-flex items-center gap-2 rounded-xl px-2 py-1 text-xs font-medium text-sky-50 hover:bg-white/15 transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide shadow-2xs ${seg.toneClass}`}
                >
                  <Icon className="h-3 w-3 shrink-0" />
                  <span>{seg.badge}</span>
                </span>
                <span className="text-white/95 group-hover:text-white">{seg.text}</span>
                <Sparkles className="h-3 w-3 text-amber-300/85 shrink-0" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
