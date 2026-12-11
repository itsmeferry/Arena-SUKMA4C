import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  Award,
  Bell,
  BellRing,
  BookOpen,
  ClipboardCheck,
  Coins,
  Compass,
  Flame,
  Gamepad2,
  Gift,
  GraduationCap,
  Home,
  KeyRound,
  LogOut,
  Map as MapIcon,
  Moon,
  Plus,
  RotateCcw,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Store,
  Sun,
  Swords,
  Trash2,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { getCheckinCycleKeyWib } from '../data/engagementCatalog';
import { SUNDAY_EVENT_ID, formatCountdownWib, getSundayEventStatus } from '../data/sundayEvent';
import { isSmpGrade } from '../data/subjects';
import { getBrandIdentityForGrade, ACADEMIC_GRADES, getGradeById } from '../data/worldConfig';
import { resolveStudentAvatar3d } from '../data/shopCatalog';
import type { AcademicGrade, QuestItem } from '../types/platform';
import type { ParentConfig, StudentProfile } from '../types/quiz';
import type { PhoneNotificationPermission } from '../utils/pushNotifications';
import { sfx } from '../utils/sound';
import { PWAInstallButton } from './PWAInstallButton';
import { RobloxAvatarSnapshot } from './RobloxAvatar3D';

import skyBackdropImg from '../assets/images/arena_sukma_sky_backdrop_1795959719988.jpg';

export type LobbyNavTab = 'beranda' | 'jelajahi' | 'belajar' | 'ujian' | 'koleksi' | 'profil';

export const SKY_BACKDROP_IMAGE = skyBackdropImg;

interface ArenaHeroBannerProps {
  gradeId?: string;
}

/**
 * Hero 3D Cartoon Header Crest:
 * - SD/SMA uses PINTARVERSE
 * - SMP uses PINTARVERSE SAINS
 */
export function ArenaHeroBanner({ gradeId }: ArenaHeroBannerProps) {
  const isSmp = isSmpGrade(gradeId);
  const brand = getBrandIdentityForGrade(gradeId);

  return (
    <div className="relative z-10 hidden md:flex items-center justify-between gap-4 lg:gap-6 px-4 pt-2 pb-1.5 max-w-[1380px] mx-auto">
      {/* Left: Brand 3D Emblem + Wooden Tagline Ribbon */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="relative flex flex-col items-start select-none">
          <div className="flex items-center gap-2">
            {/* Graduation Cap + Star Crest */}
            <div
              className={`relative flex h-10 w-10 lg:h-11 lg:w-11 items-center justify-center rounded-2xl border-2 border-white shadow-lg -rotate-6 ${
                isSmp
                  ? 'bg-gradient-to-br from-cyan-500 to-indigo-700'
                  : 'bg-gradient-to-br from-[#2787F5] to-[#1554B8]'
              }`}
            >
              <GraduationCap className="h-6 w-6 lg:h-7 lg:w-7 text-[#FFC247] drop-shadow" />
              <Star className="absolute -bottom-1 -left-1 h-3.5 w-3.5 fill-[#FFC247] text-amber-700" />
            </div>

            <div className="flex flex-col leading-none">
              <span className="font-display text-lg lg:text-xl font-extrabold tracking-wider text-white arena-text-stroke">
                PINTAR
              </span>
              <span
                className={`font-display text-2xl lg:text-[32px] font-black tracking-wide leading-[0.9] ${
                  isSmp ? 'text-cyan-300' : 'text-[#FFC247]'
                }`}
                style={{
                  textShadow: isSmp
                    ? '0 2px 0 #0E7490, 0 4px 0 #164E63, 0 6px 14px rgba(15, 39, 92, 0.55)'
                    : '0 2px 0 #B45309, 0 4px 0 #78350F, 0 6px 14px rgba(15, 39, 92, 0.55)',
                }}
              >
                {isSmp ? 'SAINS' : 'VERSE'}
              </span>
            </div>
          </div>

          {/* Wooden Ribbon */}
          <div className="mt-1 inline-flex items-center gap-1.5 rounded-xl border border-amber-200/70 arena-wood-ribbon px-3 py-0.5 text-[10px] lg:text-[11px] font-extrabold tracking-wider text-[#FFF7E6] uppercase">
            <span>{brand.taglineEn}</span>
          </div>
        </div>
      </div>

      {/* Right: Sky-Blue Indonesian Tagline Banner + Crest */}
      <div className="flex items-center gap-3 shrink-0">
        <div
          className={`rounded-2xl border-2 border-white/80 px-4 lg:px-5 py-2 shadow-lg text-right ${
            isSmp
              ? 'bg-gradient-to-r from-indigo-700/95 to-cyan-700/95'
              : 'bg-gradient-to-r from-[#2787F5]/95 to-[#1554B8]/95'
          }`}
        >
          <div className="font-display text-base lg:text-xl font-bold text-white leading-tight arena-text-stroke">
            {brand.taglineId}
          </div>
          <div className="text-[10px] lg:text-[11px] font-bold tracking-wider text-sky-100 uppercase">
            {brand.concept}
          </div>
        </div>
      </div>
    </div>
  );
}

interface NotifItemEntry {
  id: string;
  cardClassName: string;
  onClick?: () => void;
  content: ReactNode;
}

interface SwipeableNotifCardProps {
  id: string;
  cardClassName: string;
  onClick?: () => void;
  onDismiss: (id: string) => void;
  children: ReactNode;
}

function SwipeableNotifCard({
  id,
  cardClassName,
  onClick,
  onDismiss,
  children,
}: SwipeableNotifCardProps) {
  const [dragX, setDragX] = useState(0);
  const [swipingOut, setSwipingOut] = useState(false);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const axisLockRef = useRef<'x' | 'y' | null>(null);
  const didDragRef = useRef(false);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-notif-dismiss="true"]')) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    startPosRef.current = { x: e.clientX, y: e.clientY };
    axisLockRef.current = null;
    didDragRef.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!startPosRef.current || swipingOut) return;
    const dx = e.clientX - startPosRef.current.x;
    const dy = e.clientY - startPosRef.current.y;

    if (!axisLockRef.current) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) >= Math.abs(dy)) {
        axisLockRef.current = 'x';
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore pointer capture issues in synthetic tests
        }
      } else {
        axisLockRef.current = 'y';
        return;
      }
    }

    if (axisLockRef.current === 'x') {
      if (Math.abs(dx) > 10) didDragRef.current = true;
      setDragX(dx);
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!startPosRef.current || swipingOut) return;
    startPosRef.current = null;
    const wasHorizontal = axisLockRef.current === 'x';
    axisLockRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    if (wasHorizontal && Math.abs(dragX) >= 62) {
      setSwipingOut(true);
      setDragX(dragX >= 0 ? 320 : -320);
      sfx.playTap();
      window.setTimeout(() => onDismiss(id), 160);
      return;
    }

    setDragX(0);
    window.setTimeout(() => {
      didDragRef.current = false;
    }, 50);
  };

  const opacity = swipingOut ? 0 : Math.max(0.2, 1 - Math.abs(dragX) / 190);

  return (
    <div
      data-notif-id={id}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      style={{
        transform: `translateX(${dragX}px)`,
        opacity,
        touchAction: 'pan-y',
        transition: startPosRef.current && !swipingOut ? 'none' : 'transform 160ms ease, opacity 160ms ease',
      }}
      className={`relative select-none rounded-xl border p-2.5 pr-8 text-xs ${cardClassName}`}
    >
      {onClick ? (
        <button
          type="button"
          onClick={() => {
            if (didDragRef.current) return;
            onClick();
          }}
          className="w-full text-left focus:outline-none"
        >
          {children}
        </button>
      ) : (
        <div className="w-full text-left">{children}</div>
      )}

      <button
        type="button"
        data-notif-dismiss="true"
        aria-label="Hapus notifikasi ini"
        title="Hapus notifikasi ini"
        onClick={(e) => {
          e.stopPropagation();
          sfx.playTap();
          onDismiss(id);
        }}
        className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-lg text-slate-500 hover:bg-black/10 hover:text-slate-900 transition"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

interface GameTopHudProps {
  student: StudentProfile | null;
  activeGrade: AcademicGrade;
  gameLevel: number;
  xpInLevelText: string;
  xpProgressPct: number;
  displayCoins: number;
  coinGainDelta: number | null;
  fairTotalXp: number;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onChangeGradeId?: (gradeId: string) => void;
  onOpenShop: () => void;
  onOpenAchievements: () => void;
  onOpenProfile: () => void;
  onOpenWalkthrough: () => void;
  onOpenParentPortal?: () => void;
  onOpenSundayEvent?: () => void;
  onOpenEngagement?: () => void;
  onLogoutStudent?: () => void;
  streakDays?: number;
  hasCheckedInCurrentCycle?: boolean;
  highestRaidBossLevel?: number;
  unclaimedRewardsCount?: number;
  unclaimedRewardsCoins?: number;
  onOpenUnclaimedRewards?: () => void;
  notificationPermission?: PhoneNotificationPermission;
  onRequestPhoneNotifications?: () => void;
  onOpenCreatePin?: () => void;
  onOpenLiveRaid?: () => void;
  onOpenMabarDuel?: () => void;
  onOpenMissions?: () => void;
  equippedTitleLabel?: string;
  guestMode?: boolean;
  quests: QuestItem[];
  parentConfig: ParentConfig;
}

export function GameTopHud({
  student,
  activeGrade,
  gameLevel,
  xpInLevelText,
  xpProgressPct,
  displayCoins,
  coinGainDelta,
  fairTotalXp,
  isDarkMode,
  onToggleDarkMode,
  onChangeGradeId,
  onOpenShop,
  onOpenAchievements,
  onOpenProfile,
  onOpenWalkthrough,
  onOpenParentPortal,
  onOpenSundayEvent,
  onOpenEngagement,
  onLogoutStudent,
  streakDays = 0,
  hasCheckedInCurrentCycle = false,
  highestRaidBossLevel = 0,
  unclaimedRewardsCount = 0,
  unclaimedRewardsCoins = 0,
  onOpenUnclaimedRewards,
  notificationPermission = 'default',
  onRequestPhoneNotifications,
  onOpenCreatePin,
  onOpenLiveRaid,
  onOpenMabarDuel,
  onOpenMissions,
  equippedTitleLabel,
  guestMode = false,
  quests,
  parentConfig,
}: GameTopHudProps) {
  const [openMenu, setOpenMenu] = useState<'settings' | 'notifications' | null>(null);

  const isDev = Boolean(student?.isDeveloper);
  const isSmp = isSmpGrade(activeGrade.id);
  const brand = getBrandIdentityForGrade(activeGrade.id);

  const cycleKey = getCheckinCycleKeyWib();
  const notifStorageKey = `pintarverse_dismissed_notifs_v1_${student?.id || 'guest'}_${cycleKey}`;
  const [dismissedNotifIds, setDismissedNotifIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(notifStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(notifStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setDismissedNotifIds(
        Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [],
      );
    } catch {
      setDismissedNotifIds([]);
    }
  }, [notifStorageKey]);

  const prevUnclaimedCountRef = useRef(unclaimedRewardsCount);
  useEffect(() => {
    if (unclaimedRewardsCount > prevUnclaimedCountRef.current) {
      setDismissedNotifIds((prev) => {
        if (!prev.includes('unclaimed-rewards')) return prev;
        const next = prev.filter((id) => id !== 'unclaimed-rewards');
        try {
          localStorage.setItem(notifStorageKey, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    }
    prevUnclaimedCountRef.current = unclaimedRewardsCount;
  }, [unclaimedRewardsCount, notifStorageKey]);

  const updateDismissedNotifIds = (updater: (prev: string[]) => string[]) => {
    setDismissedNotifIds((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(notifStorageKey, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const dismissSingleNotif = (id: string) => {
    updateDismissedNotifIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const claimableQuests = quests.filter((q) => q.completed && !q.claimed);
  const pendingDailyQuests = quests.filter((q) => !q.completed);
  const sundayStatus = getSundayEventStatus();
  const missingPinAlert = Boolean(student && !isDev && !student.hasRecoveryPin);
  const checkinDueAlert = Boolean(student && !hasCheckedInCurrentCycle);
  const nextRaidBossLevel = Math.max(1, highestRaidBossLevel + 1);

  const allNotifItems: NotifItemEntry[] = [];

  if (unclaimedRewardsCount > 0) {
    allNotifItems.push({
      id: 'unclaimed-rewards',
      cardClassName:
        'border-2 border-amber-400 bg-gradient-to-r from-amber-50 via-yellow-50 to-orange-50 text-amber-950 hover:brightness-98',
      onClick: () => {
        sfx.playTap();
        setOpenMenu(null);
        onOpenUnclaimedRewards?.();
      },
      content: (
        <>
          <div className="flex items-center gap-1.5 font-extrabold text-amber-900">
            <Gift className="h-3.5 w-3.5 text-amber-600 shrink-0" />
            <span>
              {unclaimedRewardsCount} Hadiah Koin Belum Diklaim (+
              {unclaimedRewardsCoins.toLocaleString('id-ID')} Koin)!
            </span>
          </div>
          <div className="mt-0.5 text-amber-900/90">
            Ketuk untuk langsung klaim semua hadiah Check-In, Season Pass &amp; Misi di Beranda!
          </div>
        </>
      ),
    });
  }

  if (missingPinAlert) {
    allNotifItems.push({
      id: 'missing-pin',
      cardClassName: 'border-2 border-rose-300 bg-rose-50 text-rose-950 hover:bg-rose-100',
      onClick: () => {
        sfx.playTap();
        setOpenMenu(null);
        onOpenCreatePin?.();
      },
      content: (
        <>
          <div className="flex items-center gap-1.5 font-extrabold text-rose-800">
            <KeyRound className="h-3.5 w-3.5 shrink-0" />
            <span>Belum Buat PIN Login!</span>
          </div>
          <div className="mt-0.5 text-rose-800">
            Buat PIN 4–6 digit sekarang agar akunmu aman &amp; mudah pindah HP.
          </div>
        </>
      ),
    });
  }

  if (student) {
    allNotifItems.push({
      id: 'daily-checkin',
      cardClassName: checkinDueAlert
        ? 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100'
        : 'border-emerald-200 bg-emerald-50 text-emerald-950 hover:bg-emerald-100',
      onClick: () => {
        sfx.playTap();
        setOpenMenu(null);
        onOpenEngagement?.();
      },
      content: (
        <>
          <div className="flex items-center justify-between gap-1 font-bold">
            <span className="inline-flex items-center gap-1.5">
              <Flame className="h-3.5 w-3.5 text-rose-500 shrink-0" />
              <span>
                {checkinDueAlert
                  ? 'Check-In Harian Tersedia!'
                  : `Check-In Selesai (${streakDays} Hari)`}
              </span>
            </span>
            <span className="text-[10px] font-extrabold uppercase opacity-80 shrink-0">
              07:00 WIB
            </span>
          </div>
          <div className="mt-0.5 opacity-90">
            {checkinDueAlert
              ? 'Ambil koin & streak hari ini sebelum reset jam 07.00 WIB besok.'
              : 'Streak tercatat aman! Reset siklus berikutnya jam 07.00 WIB.'}
          </div>
        </>
      ),
    });
  }

  if (onOpenLiveRaid) {
    allNotifItems.push({
      id: 'coop-raid',
      cardClassName: 'border-violet-200 bg-violet-50 text-violet-950 hover:bg-violet-100',
      onClick: () => {
        sfx.playTap();
        setOpenMenu(null);
        onOpenLiveRaid();
      },
      content: (
        <>
          <div className="flex items-center gap-1.5 font-bold text-violet-800">
            <Swords className="h-3.5 w-3.5 shrink-0" />
            <span>Co-Op Raid Boss Lv.{nextRaidBossLevel} Menanti!</span>
          </div>
          <div className="mt-0.5 text-violet-800">
            Soal &amp; tantangan baru setiap sesi. Tumbangkan boss berurutan!
          </div>
        </>
      ),
    });
  }

  if (onOpenMabarDuel) {
    allNotifItems.push({
      id: 'mabar-duel',
      cardClassName:
        'border-fuchsia-200 bg-gradient-to-r from-fuchsia-50 to-sky-50 text-slate-900 hover:brightness-95',
      onClick: () => {
        sfx.playTap();
        setOpenMenu(null);
        onOpenMabarDuel();
      },
      content: (
        <>
          <div className="flex items-center gap-1.5 font-extrabold text-fuchsia-800">
            <Gamepad2 className="h-3.5 w-3.5 shrink-0" />
            <span>Ayo Mabar Duel 1v1 vs Teman!</span>
          </div>
          <div className="mt-0.5 text-slate-700">
            Buat kode room atau lawan Bot Kiko untuk panen koin &amp; badge Duel!
          </div>
        </>
      ),
    });
  }

  if (claimableQuests.length > 0 || pendingDailyQuests.length > 0) {
    allNotifItems.push({
      id: 'quests',
      cardClassName: 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100',
      onClick: () => {
        sfx.playTap();
        setOpenMenu(null);
        onOpenMissions?.();
      },
      content: (
        <>
          <div className="font-bold">
            {claimableQuests.length > 0
              ? `${claimableQuests.length} Misi Siap Diklaim!`
              : `${pendingDailyQuests.length} Misi Harian Menunggu`}
          </div>
          <div className="mt-0.5 text-amber-800">
            {claimableQuests.length > 0
              ? 'Ketuk untuk klaim hadiah koin misimu sekarang.'
              : 'Selesaikan misi harian untuk tambah koin & buka prestasi baru.'}
          </div>
        </>
      ),
    });
  }

  if (!isSmp) {
    allNotifItems.push({
      id: 'sunday-event',
      cardClassName: 'border-indigo-200 bg-indigo-50 text-indigo-950 hover:bg-indigo-100',
      onClick: () => {
        setOpenMenu(null);
        onOpenSundayEvent?.();
      },
      content: (
        <>
          <div className="font-bold">
            {sundayStatus.isActive ? 'Event Minggu Aktif Sekarang!' : sundayStatus.countdownTitle}
          </div>
          <div className="mt-0.5 font-mono font-bold text-indigo-700 tabular-nums">
            {formatCountdownWib(sundayStatus.secondsUntilChange)} · Cek /{SUNDAY_EVENT_ID}
          </div>
        </>
      ),
    });
  }

  if (parentConfig.encouragementNote && !isSmp) {
    allNotifItems.push({
      id: 'parent-note',
      cardClassName: 'border-sky-200 bg-sky-50 text-sky-900',
      content: (
        <>
          <div className="font-bold">Pesan {parentConfig.parentName}</div>
          <div className="mt-0.5 italic">“{parentConfig.encouragementNote}”</div>
        </>
      ),
    });
  }

  if (isSmp && claimableQuests.length === 0) {
    allNotifItems.push({
      id: 'smp-osn',
      cardClassName: 'border-cyan-200 bg-cyan-50 text-cyan-900',
      content: (
        <>
          <div className="font-bold">Misi OSN IPA SMP Aktif!</div>
          <div className="mt-0.5">
            Selesaikan Modul 1–4 secara berurutan + tonton Video Pembahasan 3D!
          </div>
        </>
      ),
    });
  }

  const visibleNotifItems = allNotifItems.filter((item) => !dismissedNotifIds.includes(item.id));
  const notifCount = visibleNotifItems.length;

  const clearAllNotifs = () => {
    sfx.playTap();
    updateDismissedNotifIds(() => allNotifItems.map((item) => item.id));
  };

  const restoreAllNotifs = () => {
    sfx.playTap();
    updateDismissedNotifIds(() => []);
  };

  const avatarCfg = student
    ? resolveStudentAvatar3d(student)
    : resolveStudentAvatar3d({ name: 'Petualang' });

  return (
    <header
      className={`relative z-30 border-b-2 px-3 sm:px-5 py-2.5 text-white ${
        isSmp
          ? 'bg-gradient-to-r from-slate-900 via-indigo-950 to-cyan-900 border-cyan-400/50'
          : 'arena-glossy-hud border-sky-300/60'
      }`}
    >
      <div className="flex items-center justify-between gap-2 sm:gap-4">
        {/* LEFT: Player Identity (Academic Class & Game Level strictly separated) */}
        <div className="flex items-center gap-2 sm:gap-2.5 lg:gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => {
              sfx.playTap();
              onOpenProfile();
            }}
            className="flex items-center gap-2 sm:gap-2.5 text-left group min-w-0"
            title="Buka Profil & Peringkat Level"
          >
            <div className="hidden sm:block shrink-0">
              <RobloxAvatarSnapshot
                config={avatarCfg}
                frame={student?.equippedFrame}
                size="sm"
                level={student ? gameLevel : undefined}
                hideSukmaBranding={isSmp}
                alt={student?.name || brand.name}
              />
            </div>
            <div className="flex sm:hidden h-10 w-10 items-center justify-center rounded-xl border-2 border-amber-300 bg-white p-0.5 shadow-sm shrink-0">
              <img
                src="/pwa-192x192.png"
                alt={brand.name}
                referrerPolicy="no-referrer"
                className="h-full w-full rounded-lg object-cover"
              />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-sm sm:text-base font-bold text-white truncate max-w-[115px] min-[390px]:max-w-[150px] md:max-w-[140px] lg:max-w-[180px]">
                  {student ? student.name : guestMode ? 'Mode Tamu' : brand.name}
                </span>
                {equippedTitleLabel && student && (
                  <span className="hidden xl:inline-flex items-center rounded-md bg-amber-300/20 border border-amber-200/45 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-200 whitespace-nowrap">
                    {equippedTitleLabel}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-100 whitespace-nowrap">
                <span className="truncate max-w-[92px] lg:max-w-none">{activeGrade.label}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[#FFE26A] font-extrabold shrink-0">
                  Lv. {student ? gameLevel : 1}
                </span>
              </div>
              <div className="hidden lg:flex items-center gap-2 mt-1">
                <div className="h-2 w-24 xl:w-28 overflow-hidden rounded-full bg-slate-950/35 border border-white/30 shrink-0">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#56E39F] to-[#FFC247] transition-all duration-500"
                    style={{ width: `${Math.max(8, xpProgressPct)}%` }}
                  />
                </div>
                <span className="font-mono text-[10px] font-bold text-sky-100 tabular-nums whitespace-nowrap">
                  {xpInLevelText}
                </span>
              </div>
            </div>
          </button>

          {/* Grade Badge (Locked for regular students; interactive switcher ONLY for Developer) */}
          {isDev ? (
            <label className="hidden xl:inline-flex items-center gap-1.5 rounded-xl border border-amber-300/60 bg-slate-950/35 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-slate-950/50 transition cursor-pointer">
              <GraduationCap className="h-3.5 w-3.5 text-[#FFC247] shrink-0" />
              <select
                aria-label="Pilih Jenjang Kelas (Developer)"
                value={activeGrade.id}
                onChange={(e) => {
                  sfx.playTap();
                  onChangeGradeId?.(e.target.value);
                }}
                className="bg-transparent font-bold text-white focus:outline-none cursor-pointer [&>option]:text-slate-900"
              >
                {ACADEMIC_GRADES.filter((g) => g.isLiveFull || g.id === activeGrade.id).map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="hidden xl:inline-flex items-center gap-1.5 rounded-xl border border-white/30 bg-slate-950/20 px-2.5 py-1.5 text-xs font-bold text-white">
              <GraduationCap className="h-3.5 w-3.5 text-[#FFC247] shrink-0" />
              <span>{activeGrade.shortLabel}</span>
            </div>
          )}
        </div>

        {/* CENTER: Dual Glossy Currencies (Koin + XP Bintang) */}
        <div className="hidden md:flex items-center gap-1.5 lg:gap-2.5 shrink-0">
          <div className="relative flex items-center gap-1.5 lg:gap-2 rounded-2xl border border-white/40 bg-slate-950/25 pl-2 lg:pl-2.5 pr-1 lg:pr-1.5 py-1 shadow-inner">
            {coinGainDelta && coinGainDelta > 0 && (
              <span className="pointer-events-none absolute -bottom-6 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-0.5 font-mono text-[11px] font-bold text-white shadow-md animate-coin-float whitespace-nowrap">
                <Sparkles className="h-3 w-3" />+{coinGainDelta}
              </span>
            )}
            <Coins className={`h-4.5 w-4.5 lg:h-5 lg:w-5 text-[#FFC247] shrink-0 ${coinGainDelta ? 'animate-bounce' : ''}`} />
            <span className="font-mono text-xs lg:text-sm font-extrabold tabular-nums text-white min-w-[38px] lg:min-w-[44px]">
              {displayCoins.toLocaleString('id-ID')}
            </span>
            <button
              type="button"
              id="btn-toko-koin"
              onClick={() => {
                sfx.playTap();
                onOpenShop();
              }}
              aria-label="Buka Toko Avatar & Koin"
              className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#39C77A] hover:bg-emerald-400 text-white shadow-xs transition"
            >
              <Plus className="h-4 w-4 stroke-[3]" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 lg:gap-2 rounded-2xl border border-white/40 bg-slate-950/25 pl-2 lg:pl-2.5 pr-1 lg:pr-1.5 py-1 shadow-inner">
            <Star className="h-4.5 w-4.5 lg:h-5 lg:w-5 fill-[#FFC247] text-amber-200 shrink-0" />
            <span className="font-mono text-xs lg:text-sm font-extrabold tabular-nums text-white min-w-[38px] lg:min-w-[44px]">
              {fairTotalXp.toLocaleString('id-ID')}
            </span>
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                onOpenProfile();
              }}
              aria-label="Lihat Detail XP & Level"
              className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#39C77A] hover:bg-emerald-400 text-white shadow-xs transition"
            >
              <Plus className="h-4 w-4 stroke-[3]" />
            </button>
          </div>
        </div>

        {/* RIGHT: Glossy Action Shortcuts (Streak/Pet/Season, Prestasi, Toko, Notifikasi, Pengaturan) */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 relative">
          <PWAInstallButton />

          {student && onOpenEngagement && (
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                onOpenEngagement();
              }}
              title="Streak Harian, Pet 3D & Season Pass"
              className="flex flex-col items-center gap-0.5 group"
            >
              <span className="relative flex h-10 w-10 items-center justify-center rounded-full border-2 border-rose-200 bg-gradient-to-b from-rose-500 to-amber-500 text-white shadow-md group-hover:scale-105 transition-transform">
                <Flame className="h-5 w-5" />
                {streakDays > 0 && (
                  <span className="absolute -bottom-1 -right-1 rounded-full bg-slate-900 px-1.5 py-0.2 font-mono text-[9px] font-extrabold text-amber-300 ring-1 ring-white">
                    {streakDays}
                  </span>
                )}
              </span>
              <span className="hidden lg:inline text-[10px] font-bold text-sky-100 leading-none">
                Streak
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              sfx.playTap();
              onOpenAchievements();
            }}
            title="Pusat Prestasi, Medali & Hadiah"
            className="hidden sm:flex flex-col items-center gap-0.5 group"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-amber-200 bg-gradient-to-b from-[#FFE26A] to-[#F59E0B] text-amber-950 shadow-md group-hover:scale-105 transition-transform">
              <Trophy className="h-5 w-5" />
            </span>
            <span className="hidden lg:inline text-[10px] font-bold text-sky-100 leading-none">Prestasi</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sfx.playTap();
              onOpenShop();
            }}
            title="Character Studio 360° & Toko Koin"
            className="hidden sm:flex flex-col items-center gap-0.5 group"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-orange-200 bg-gradient-to-b from-[#FF9B62] to-[#EA580C] text-white shadow-md group-hover:scale-105 transition-transform">
              <ShoppingBag className="h-5 w-5" />
            </span>
            <span className="hidden lg:inline text-[10px] font-bold text-sky-100 leading-none">Studio &amp; Toko</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sfx.playTap();
              setOpenMenu((prev) => (prev === 'notifications' ? null : 'notifications'));
            }}
            aria-label="Notifikasi Misi & Event"
            title="Notifikasi Misi & Event"
            className="relative flex flex-col items-center gap-0.5 group"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-sky-200 bg-gradient-to-b from-[#6BB9FF] to-[#2787F5] text-white shadow-md group-hover:scale-105 transition-transform">
              <Bell className="h-5 w-5" />
            </span>
            <span className="hidden lg:inline text-[10px] font-bold text-sky-100 leading-none">
              Notifikasi
            </span>
            {notifCount > 0 && (
              <span className="absolute -top-0.5 right-0 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[10px] font-extrabold text-white ring-2 ring-[#1554B8]">
                {notifCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              sfx.playTap();
              setOpenMenu((prev) => (prev === 'settings' ? null : 'settings'));
            }}
            aria-label="Pengaturan Arena"
            title="Pengaturan Arena"
            className="flex flex-col items-center gap-0.5 group"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-indigo-200 bg-gradient-to-b from-[#7DD3FC] to-[#1D4ED8] text-white shadow-md group-hover:scale-105 transition-transform">
              <Settings className="h-5 w-5" />
            </span>
            <span className="hidden lg:inline text-[10px] font-bold text-sky-100 leading-none">
              Pengaturan
            </span>
          </button>

          {/* Settings Popover */}
          {openMenu === 'settings' && (
            <div className="absolute right-0 top-14 z-50 w-72 max-w-[calc(100vw-24px)] max-h-[72dvh] overflow-y-auto rounded-2xl border-2 border-sky-200 bg-white p-3.5 text-slate-900 shadow-2xl space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-display text-sm font-bold text-slate-900">
                  Pengaturan Arena
                </span>
                <button
                  type="button"
                  onClick={() => setOpenMenu(null)}
                  aria-label="Tutup pengaturan"
                  className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {isDev ? (
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-amber-600 uppercase tracking-wide">
                    Mode Developer · Pilih Jenjang
                  </label>
                  <select
                    value={activeGrade.id}
                    onChange={(e) => {
                      sfx.playTap();
                      onChangeGradeId?.(e.target.value);
                    }}
                    className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-900"
                  >
                    {ACADEMIC_GRADES.filter((g) => g.isLiveFull || g.id === activeGrade.id).map(
                      (g) => (
                        <option key={g.id} value={g.id}>
                          {g.label}
                        </option>
                      ),
                    )}
                  </select>
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 flex items-center justify-between">
                  <span>Jenjang Terdaftar</span>
                  <span className="text-[#1554B8]">{activeGrade.label}</span>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  onToggleDarkMode();
                }}
                className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100 flex items-center justify-between"
              >
                <span className="inline-flex items-center gap-2">
                  {isDarkMode ? (
                    <Sun className="h-4 w-4 text-amber-500" />
                  ) : (
                    <Moon className="h-4 w-4 text-sky-600" />
                  )}
                  <span>{isDarkMode ? 'Pindah ke Mode Terang' : 'Mode Belajar Malam'}</span>
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  {isDarkMode ? 'Gelap' : 'Terang'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  setOpenMenu(null);
                  onOpenWalkthrough();
                }}
                className="w-full min-h-[42px] rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-bold text-sky-800 hover:bg-sky-100 flex items-center justify-between gap-2"
              >
                <span className="inline-flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-sky-600" />
                  <span>Panduan &amp; Tur Interaktif</span>
                </span>
                <span className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-extrabold text-sky-700 border border-sky-200">
                  Buka
                </span>
              </button>

              {student && onLogoutStudent && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.playTap();
                    setOpenMenu(null);
                    onLogoutStudent();
                  }}
                  className="w-full min-h-[44px] rounded-xl border-2 border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 flex items-center justify-between gap-2 transition"
                >
                  <span className="inline-flex items-center gap-2 text-left">
                    <LogOut className="h-4 w-4 text-rose-600 shrink-0" />
                    <span>
                      <span className="block leading-tight">Keluar / Ganti Akun</span>
                      <span className="block text-[10px] font-semibold text-rose-500">
                        Pindah ke akun utama ({student.name})
                      </span>
                    </span>
                  </span>
                  <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-extrabold text-rose-700 border border-rose-200 shrink-0">
                    Keluar
                  </span>
                </button>
              )}

              {/* Hidden from children: Portal Orang Tua & Admin ONLY visible to Developer */}
              {isDev && (
                <a
                  href="/pantau"
                  onClick={(e) => {
                    if (onOpenParentPortal) {
                      e.preventDefault();
                      setOpenMenu(null);
                      sfx.playTap();
                      onOpenParentPortal();
                    }
                  }}
                  className="w-full min-h-[42px] rounded-xl bg-[#263858] px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 flex items-center justify-center gap-2"
                >
                  <ShieldCheck className="h-4 w-4 text-amber-300" />
                  <span>Portal Orang Tua &amp; Admin</span>
                </a>
              )}
            </div>
          )}

          {/* Notifications Popover */}
          {openMenu === 'notifications' && (
            <div
              role="dialog"
              aria-label="Notifikasi & Update HP"
              className="absolute right-0 top-14 z-50 w-80 max-w-[calc(100vw-24px)] max-h-[75dvh] overflow-y-auto overflow-x-hidden rounded-2xl border-2 border-sky-200 bg-white p-3.5 text-slate-900 shadow-2xl space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <div>
                  <span className="font-display text-sm font-bold text-slate-900 block leading-tight">
                    Notifikasi &amp; Update HP
                  </span>
                  <span className="text-[10px] font-semibold text-slate-500">
                    Geser / tekan × untuk hapus
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {visibleNotifItems.length > 0 && (
                    <button
                      type="button"
                      onClick={clearAllNotifs}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 px-2 py-1 text-[10px] font-extrabold text-rose-700 transition whitespace-nowrap"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Hapus Semua</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setOpenMenu(null)}
                    aria-label="Tutup notifikasi"
                    className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {onRequestPhoneNotifications && notificationPermission !== 'unsupported' && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <BellRing className="h-4 w-4 text-sky-600 shrink-0" />
                    <span className="font-semibold text-slate-700 truncate">
                      {notificationPermission === 'granted'
                        ? 'Notifikasi HP Aktif'
                        : notificationPermission === 'denied'
                          ? 'Notif HP Diblokir Browser'
                          : 'Kirim Update ke HP'}
                    </span>
                  </div>
                  {notificationPermission === 'default' && (
                    <button
                      type="button"
                      onClick={() => {
                        sfx.playTap();
                        onRequestPhoneNotifications();
                      }}
                      className="rounded-lg bg-sky-600 hover:bg-sky-700 px-2.5 py-1 text-[11px] font-bold text-white shrink-0 transition"
                    >
                      Aktifkan
                    </button>
                  )}
                  {notificationPermission === 'granted' && (
                    <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800 shrink-0">
                      ON
                    </span>
                  )}
                </div>
              )}

              {visibleNotifItems.length > 0 ? (
                <div className="space-y-2">
                  {visibleNotifItems.map((item) => (
                    <SwipeableNotifCard
                      key={item.id}
                      id={item.id}
                      cardClassName={item.cardClassName}
                      onClick={item.onClick}
                      onDismiss={dismissSingleNotif}
                    >
                      {item.content}
                    </SwipeableNotifCard>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-3 py-5 text-center space-y-2.5">
                  <Bell className="mx-auto h-7 w-7 text-slate-400" />
                  <div>
                    <p className="font-display text-xs font-extrabold text-slate-800">
                      Semua notifikasi sudah dibersihkan
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Kamu bisa menampilkan ulang pemberitahuan aktif kapan saja.
                    </p>
                  </div>
                  {allNotifItems.length > 0 && (
                    <button
                      type="button"
                      onClick={restoreAllNotifs}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 px-3 py-1.5 text-[11px] font-extrabold text-white transition"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Tampilkan Ulang</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

interface GameLeftSidebarProps {
  activeTab: LobbyNavTab;
  onSelectTab: (tab: LobbyNavTab) => void;
  onLogoutStudent?: () => void;
}

const SIDEBAR_ITEMS: { id: LobbyNavTab; label: string; icon: typeof Home; iconColor: string }[] = [
  { id: 'beranda', label: 'Beranda', icon: Home, iconColor: 'text-sky-600' },
  { id: 'jelajahi', label: 'Jelajahi', icon: Compass, iconColor: 'text-indigo-600' },
  { id: 'belajar', label: 'Belajar', icon: BookOpen, iconColor: 'text-emerald-600' },
  { id: 'ujian', label: 'Ujian', icon: ClipboardCheck, iconColor: 'text-sky-700' },
  { id: 'koleksi', label: 'Koleksi', icon: Trophy, iconColor: 'text-amber-600' },
  { id: 'profil', label: 'Profil', icon: User, iconColor: 'text-blue-600' },
];

export function GameLeftSidebar({
  activeTab,
  onSelectTab,
  onLogoutStudent,
}: GameLeftSidebarProps) {
  return (
    <aside
      aria-label="Navigasi Utama Arena Belajar"
      className="hidden lg:flex flex-col gap-2 w-44 xl:w-48 shrink-0 p-2.5 xl:p-3 bg-gradient-to-b from-[#257DE8]/90 to-[#1554B8]/95 border-r-2 border-sky-300/40"
    >
      {SIDEBAR_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              sfx.playTap();
              onSelectTab(item.id);
            }}
            className={`min-h-[46px] w-full rounded-2xl px-3 py-2 flex items-center gap-2.5 font-display text-sm font-bold transition whitespace-nowrap ${
              active
                ? 'arena-gold-cta text-[#3E1F00]'
                : 'bg-white/95 text-[#263858] border border-sky-200/80 shadow-sm hover:bg-sky-50 hover:translate-x-0.5'
            }`}
          >
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                active ? 'bg-white/75 text-[#B45309]' : 'bg-sky-100/80'
              }`}
            >
              <Icon className={`h-4.5 w-4.5 ${active ? 'text-[#B45309]' : item.iconColor}`} />
            </span>
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}

      {onLogoutStudent && (
        <div className="mt-auto pt-3 border-t border-sky-300/35">
          <button
            type="button"
            onClick={() => {
              sfx.playTap();
              onLogoutStudent();
            }}
            className="min-h-[44px] w-full rounded-2xl px-3 py-2 flex items-center gap-2.5 bg-rose-50/95 hover:bg-rose-100 text-rose-700 border border-rose-200 shadow-sm font-display text-xs font-bold transition whitespace-nowrap"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600">
              <LogOut className="h-4 w-4" />
            </span>
            <span className="truncate">Keluar / Ganti Akun</span>
          </button>
        </div>
      )}
    </aside>
  );
}

interface GameBottomDockProps {
  activeTab: LobbyNavTab;
  claimableCount: number;
  onHome: () => void;
  onMiniGames: () => void;
  onOpenRewards: () => void;
  onOpenShop: () => void;
  onLeaderboard: () => void;
}

export function GameBottomDock({
  activeTab,
  claimableCount,
  onHome,
  onMiniGames,
  onOpenRewards,
  onOpenShop,
  onLeaderboard,
}: GameBottomDockProps) {
  return (
    <div className="hidden md:block relative border-t-2 border-sky-300/65 arena-dock-bar px-4 lg:px-8 py-2 md:rounded-b-[30px]">
      {/* Decorative foliage accents matching game courtyard corners */}
      <svg
        aria-hidden="true"
        viewBox="0 0 120 70"
        className="pointer-events-none absolute bottom-0 left-0 h-11 w-20 opacity-85"
      >
        <path d="M0 70 Q14 25 56 38 Q30 58 0 70Z" fill="#22C55E" />
        <path d="M12 70 Q42 18 82 48 Q46 66 12 70Z" fill="#16A34A" />
        <path d="M36 70 Q72 34 108 62 Q70 72 36 70Z" fill="#4ADE80" />
      </svg>
      <svg
        aria-hidden="true"
        viewBox="0 0 120 70"
        className="pointer-events-none absolute bottom-0 right-0 h-11 w-20 opacity-85 -scale-x-100"
      >
        <path d="M0 70 Q14 25 56 38 Q30 58 0 70Z" fill="#22C55E" />
        <path d="M12 70 Q42 18 82 48 Q46 66 12 70Z" fill="#16A34A" />
        <path d="M36 70 Q72 34 108 62 Q70 72 36 70Z" fill="#4ADE80" />
      </svg>

      <nav
        aria-label="Menu Utama Game Lobby"
        className="relative z-10 mx-auto max-w-4xl grid grid-cols-5 items-center gap-2 lg:gap-4"
      >
        {/* 1. Beranda */}
        <button
          type="button"
          onClick={() => {
            sfx.playTap();
            onHome();
          }}
          className={`min-h-[52px] rounded-2xl px-2 py-1.5 flex flex-col items-center justify-center gap-0.5 font-display text-xs font-bold transition ${
            activeTab === 'beranda'
              ? 'text-white hover:bg-white/12'
              : 'text-white/90 hover:bg-white/12'
          }`}
        >
          <Home className="h-5 w-5 shrink-0" />
          <span className="truncate max-w-full">Beranda</span>
        </button>

        {/* 2. Mini Game */}
        <button
          type="button"
          onClick={() => {
            sfx.playTap();
            onMiniGames();
          }}
          className="min-h-[52px] rounded-2xl px-2 py-1.5 flex flex-col items-center justify-center gap-0.5 font-display text-xs font-bold text-white/95 hover:bg-white/12 transition"
        >
          <Gamepad2 className="h-5 w-5 text-sky-100 shrink-0" />
          <span className="truncate max-w-full">Mini Game</span>
        </button>

        {/* 3. Hadiah Utama (Center Hero Chest) */}
        <button
          type="button"
          onClick={() => {
            sfx.playTap();
            onOpenRewards();
          }}
          title="Pusat Prestasi, Misi & Hadiah Utama"
          className="relative -mt-6 min-h-[64px] rounded-3xl border-2 border-amber-100 arena-chest-glow px-2.5 py-2 flex flex-col items-center justify-center gap-0.5 font-display text-xs lg:text-sm font-extrabold text-[#3E1F00] hover:scale-[1.03] active:scale-95 transition-transform"
        >
          <Gift className="h-6 w-6 lg:h-7 lg:w-7 text-amber-950 shrink-0" />
          <span className="whitespace-nowrap">Hadiah Utama</span>
          {claimableCount > 0 && (
            <span className="absolute -top-2 -right-1 flex h-6 min-w-[24px] items-center justify-center rounded-full bg-rose-600 px-1.5 font-mono text-xs font-extrabold text-white ring-2 ring-white">
              {claimableCount}
            </span>
          )}
        </button>

        {/* 4. Studio & Shop */}
        <button
          type="button"
          onClick={() => {
            sfx.playTap();
            onOpenShop();
          }}
          title="Character Studio 360° & Toko Koin"
          className="min-h-[52px] rounded-2xl px-2 py-1.5 flex flex-col items-center justify-center gap-0.5 font-display text-xs font-bold text-white/95 hover:bg-white/12 transition"
        >
          <Store className="h-5 w-5 text-amber-200 shrink-0" />
          <span className="truncate max-w-full">Studio &amp; Shop</span>
        </button>

        {/* 5. Leaderboard */}
        <button
          type="button"
          onClick={() => {
            sfx.playTap();
            onLeaderboard();
          }}
          title="Papan Peringkat & Podium 3D"
          className="min-h-[52px] rounded-2xl px-2 py-1.5 flex flex-col items-center justify-center gap-0.5 font-display text-xs font-bold text-white/95 hover:bg-white/12 transition"
        >
          <Award className="h-5 w-5 text-amber-300 shrink-0" />
          <span className="truncate max-w-full">Leaderboard</span>
        </button>
      </nav>
    </div>
  );
}

interface MobileBottomTabBarProps {
  activeTab: LobbyNavTab;
  claimableCount?: number;
  onHome: () => void;
  onMiniGames: () => void;
  onOpenRewards: () => void;
  onOpenShop: () => void;
  onLeaderboard: () => void;
}

export function MobileBottomTabBar({
  activeTab,
  claimableCount = 0,
  onHome,
  onMiniGames,
  onOpenRewards,
  onOpenShop,
  onLeaderboard,
}: MobileBottomTabBarProps) {
  return (
    <nav
      aria-label="Navigasi Cepat Mobile"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t-2 border-sky-300/75 arena-dock-bar pb-safe shadow-[0_-8px_24px_rgba(15,45,110,0.22)]"
    >
      <div className="grid grid-cols-5 h-[62px] items-center px-1 gap-0.5">
        <button
          type="button"
          onClick={() => {
            sfx.playTap();
            onHome();
          }}
          className={`min-h-[48px] rounded-xl px-1 flex flex-col items-center justify-center gap-0.5 font-display text-[10px] min-[390px]:text-[11px] font-bold transition ${
            activeTab === 'beranda' ? 'text-white hover:bg-white/10' : 'text-white/90 hover:bg-white/10'
          }`}
        >
          <Home className="h-4 w-4 min-[390px]:h-4.5 min-[390px]:w-4.5 shrink-0" />
          <span className="truncate max-w-full leading-tight">Beranda</span>
        </button>

        <button
          type="button"
          onClick={() => {
            sfx.playTap();
            onMiniGames();
          }}
          className="min-h-[48px] rounded-xl px-1 flex flex-col items-center justify-center gap-0.5 font-display text-[10px] min-[390px]:text-[11px] font-bold text-white/95 hover:bg-white/10 transition"
        >
          <Gamepad2 className="h-4 w-4 min-[390px]:h-4.5 min-[390px]:w-4.5 text-sky-100 shrink-0" />
          <span className="truncate max-w-full leading-tight">Mini Game</span>
        </button>

        <button
          type="button"
          onClick={() => {
            sfx.playTap();
            onOpenRewards();
          }}
          className="relative -mt-4 min-h-[54px] rounded-2xl border-2 border-amber-100 arena-chest-glow px-1 py-1 flex flex-col items-center justify-center gap-0.5 font-display text-[10px] min-[390px]:text-[11px] font-extrabold text-[#3E1F00] shadow-md active:scale-95 transition-transform"
        >
          <Gift className="h-5 w-5 text-amber-950 shrink-0" />
          <span className="truncate max-w-full leading-tight">Hadiah</span>
          {claimableCount > 0 && (
            <span className="absolute -top-1.5 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 font-mono text-[9px] font-extrabold text-white ring-2 ring-white">
              {claimableCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            sfx.playTap();
            onOpenShop();
          }}
          className="min-h-[48px] rounded-xl px-1 flex flex-col items-center justify-center gap-0.5 font-display text-[10px] min-[390px]:text-[11px] font-bold text-white/95 hover:bg-white/10 transition"
        >
          <Store className="h-4 w-4 min-[390px]:h-4.5 min-[390px]:w-4.5 text-amber-200 shrink-0" />
          <span className="truncate max-w-full leading-tight">Studio</span>
        </button>

        <button
          type="button"
          onClick={() => {
            sfx.playTap();
            onLeaderboard();
          }}
          className="min-h-[48px] rounded-xl px-1 flex flex-col items-center justify-center gap-0.5 font-display text-[10px] min-[390px]:text-[11px] font-bold text-white/95 hover:bg-white/10 transition"
        >
          <Award className="h-4 w-4 min-[390px]:h-4.5 min-[390px]:w-4.5 text-amber-300 shrink-0" />
          <span className="truncate max-w-full leading-tight">Peringkat</span>
        </button>
      </div>
    </nav>
  );
}

export function getAcademicGradeLabel(gradeId?: string): AcademicGrade {
  return getGradeById(gradeId);
}
