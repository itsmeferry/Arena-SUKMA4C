import { useEffect, useState } from 'react';
import {
  Award,
  CalendarCheck2,
  Check,
  Clock,
  Coins,
  Crown,
  Flame,
  Heart,
  Lock,
  Sparkles,
  ShoppingBag,
  X,
} from 'lucide-react';
import {
  CURRENT_SEASON_NAME,
  DAILY_STREAK_REWARDS,
  DYNAMIC_TITLES,
  formatCheckinResetCountdown,
  getCheckinCycleKeyWib,
  getDynamicTitleById,
  getPetEvolutionStage,
  PET_EVOLUTION_TIERS,
  PET_FEED_COST_COINS,
  PET_FEED_XP_GAIN,
  PET_FREE_PAT_XP_GAIN,
  PET_MAX_FEEDS_PER_DAY,
  PET_MAX_XP,
  SEASON_PASS_TIERS,
} from '../data/engagementCatalog';
import { PET_META, resolveStudentAvatar3d } from '../data/shopCatalog';
import type { StudentEngagementState } from '../types/platform';
import type { StudentProfile } from '../types/quiz';
import { apiFetch } from '../utils/apiBase';
import { RobloxAvatar3D, RobloxAvatarSnapshot } from './RobloxAvatar3D';

export type EngagementTab = 'streak' | 'pet' | 'season';

interface EngagementHubModalProps {
  isOpen: boolean;
  student: StudentProfile;
  studentLockToken?: string;
  engagement: StudentEngagementState | null;
  initialTab?: EngagementTab;
  showWebGL?: boolean;
  onEngagementUpdated: (eng: StudentEngagementState, updatedStudent?: StudentProfile) => void;
  onOpenShop: () => void;
  onClose: () => void;
}

export function EngagementHubModal({
  isOpen,
  student,
  studentLockToken,
  engagement,
  initialTab = 'streak',
  showWebGL = true,
  onEngagementUpdated,
  onOpenShop,
  onClose,
}: EngagementHubModalProps) {
  const [activeTab, setActiveTab] = useState<EngagementTab>(initialTab);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setNotice(null);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    setNowTick(Date.now());
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isOpen]);

  if (!isOpen) return null;

  const eng: StudentEngagementState = engagement || {
    studentId: student.id,
    streakDays: 0,
    lastCheckinDate: null,
    claimedStreakCycleDays: [],
    totalCheckins: 0,
    petCareByPetId: {},
    seasonKey: '2026-12',
    seasonPoints: 0,
    claimedSeasonTiers: [],
    unlockedTitles: ['title_starter'],
    equippedTitle: 'title_starter',
    miniGameBestScores: {},
    duelMatches: 0,
    duelWins: 0,
    raidClears: 0,
    highestRaidBossLevel: 0,
    updatedAt: new Date().toISOString(),
  };

  const nowDate = new Date(nowTick);
  const currentCycleWib = getCheckinCycleKeyWib(nowDate);
  const checkedInToday = eng.lastCheckinDate === currentCycleWib;
  const resetCountdownText = formatCheckinResetCountdown(nowDate);
  const avatarCfg = resolveStudentAvatar3d(student);
  const equippedPetId = avatarCfg.pet || 'pet_none';
  const petMeta = equippedPetId !== 'pet_none' ? PET_META[equippedPetId] : null;
  const petCare =
    equippedPetId !== 'pet_none'
      ? eng.petCareByPetId[equippedPetId] || {
          petId: equippedPetId,
          level: 1 as const,
          xp: 0,
          fullness: 65,
          happiness: 70,
          feedCount: 0,
        }
      : null;
  const petEvo = petCare ? getPetEvolutionStage(petCare.xp) : null;
  const nextEvoTier = petEvo
    ? PET_EVOLUTION_TIERS.find((t) => t.level === petEvo.level + 1)
    : undefined;
  const dailyFeedsUsed =
    petCare && petCare.dailyFeedDate === currentCycleWib ? petCare.dailyFeedCount || 0 : 0;
  const dailyFeedsRemaining = Math.max(0, PET_MAX_FEEDS_PER_DAY - dailyFeedsUsed);
  const hasPattedToday = Boolean(petCare && petCare.lastPatCycle === currentCycleWib);
  const isPetMaxXp = Boolean(petCare && petCare.xp >= PET_MAX_XP);
  const petEvoProgressPct =
    petCare && petEvo
      ? petEvo.nextLevelXp !== null
        ? Math.min(
            100,
            Math.max(
              4,
              Math.round(
                ((petCare.xp - petEvo.minXp) / Math.max(1, petEvo.nextLevelXp - petEvo.minXp)) * 100,
              ),
            ),
          )
        : 100
      : 0;
  const activeTitleDef = getDynamicTitleById(eng.equippedTitle);

  const callAction = async (path: string, body?: Record<string, unknown>, okFallback?: string) => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await apiFetch(path, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(studentLockToken ? { 'x-student-token': studentLockToken } : {}),
        },
        body: JSON.stringify(body || {}),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ kind: 'err', text: data?.error || 'Permintaan belum dapat diproses.' });
        return;
      }
      if (data.engagement) {
        onEngagementUpdated(data.engagement as StudentEngagementState, data.student as StudentProfile | undefined);
      }
      setNotice({ kind: 'ok', text: okFallback || 'Berhasil diperbarui!' });
    } catch {
      setNotice({ kind: 'err', text: 'Gagal terhubung ke server.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Pusat Streak, Pet dan Season Pass"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
              <Flame className="h-6 w-6 text-amber-100" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-lg font-extrabold sm:text-xl">
                  Streak, Rawat Pet &amp; Season Pass
                </h2>
                <span className="rounded-md bg-white/20 px-2 py-0.5 text-[11px] font-extrabold">
                  {activeTitleDef.label}
                </span>
              </div>
              <p className="text-xs text-amber-50">
                Streak {eng.streakDays} hari · {eng.seasonPoints} Poin {CURRENT_SEASON_NAME} · Saldo{' '}
                {student.coins.toLocaleString('id-ID')} Koin
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Pusat Streak & Season"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/20 text-white hover:bg-white/30"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-100 bg-slate-50 px-4 py-2.5">
          {[
            { id: 'streak' as const, label: 'Absen Streak (7 Hari)', icon: CalendarCheck2 },
            { id: 'pet' as const, label: 'Rawat Pet 3D', icon: Heart },
            { id: 'season' as const, label: 'Season Pass & Gelar', icon: Crown },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setNotice(null);
                }}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                  active
                    ? 'bg-amber-600 text-white shadow-sm'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {notice && (
            <div
              className={`rounded-2xl border px-4 py-2.5 text-xs font-bold ${
                notice.kind === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {notice.text}
            </div>
          )}

          {/* TAB 1: DAILY STREAK */}
          {activeTab === 'streak' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <div>
                  <p className="text-xs font-extrabold uppercase text-amber-800">
                    Api Konsistensi Belajar
                  </p>
                  <p className="font-display text-2xl font-extrabold text-slate-900">
                    {eng.streakDays} Hari Beruntun
                  </p>
                  <p className="text-xs text-slate-600">
                    Absen setiap hari untuk membuka peti koin, Lencana Check-In &amp; Gelar Api Konsisten!
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-800 tabular-nums">
                    <Clock className="h-3.5 w-3.5 shrink-0" />
                    <span>Reset harian pukul 07.00 WIB · Reset berikutnya dalam {resetCountdownText}</span>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy || checkedInToday}
                  onClick={() =>
                    void callAction(
                      `/api/students/${encodeURIComponent(student.id)}/streak/checkin`,
                      {},
                      'Check-in harian berhasil! Hadiah koin & Poin Musim sudah masuk dan tersimpan.',
                    )
                  }
                  className={`inline-flex items-center gap-2 whitespace-nowrap rounded-2xl px-5 py-2.5 text-xs font-extrabold shadow-sm transition min-h-[44px] ${
                    checkedInToday
                      ? 'bg-emerald-100 text-emerald-800 cursor-default'
                      : 'bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50'
                  }`}
                >
                  {checkedInToday ? <Check className="h-4 w-4" /> : <CalendarCheck2 className="h-4 w-4" />}
                  <span>{checkedInToday ? 'Sudah Absen Siklus Ini' : 'Klaim Absen Hari Ini'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7">
                {DAILY_STREAK_REWARDS.map((item) => {
                  const claimed = eng.claimedStreakCycleDays.includes(item.day);
                  return (
                    <div
                      key={item.day}
                      className={`rounded-2xl border p-3 text-center transition ${
                        claimed
                          ? 'border-emerald-300 bg-emerald-50'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <p className="text-[11px] font-extrabold text-slate-500">Hari {item.day}</p>
                      <div className="my-2 flex items-center justify-center gap-1 text-amber-600">
                        <Coins className="h-4 w-4" />
                        <span className="font-mono text-sm font-extrabold tabular-nums">
                          +{item.coins}
                        </span>
                      </div>
                      <p className="text-[10px] font-bold text-slate-600 line-clamp-2">
                        {item.bonusLabel}
                      </p>
                      {claimed && (
                        <span className="mt-1.5 inline-flex items-center gap-0.5 text-[10px] font-extrabold text-emerald-700">
                          <Check className="h-3 w-3" /> Terklaim
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: PET CARE & EVOLUTION */}
          {activeTab === 'pet' && (
            <div className="space-y-4">
              {!petMeta || !petCare || !petEvo ? (
                <div className="rounded-3xl border border-slate-200 bg-slate-50 p-6 text-center space-y-3">
                  <Sparkles className="mx-auto h-11 w-11 text-amber-500" />
                  <h3 className="font-display text-lg font-extrabold text-slate-900">
                    Kamu Belum Memasang Pet 3D
                  </h3>
                  <p className="mx-auto max-w-md text-xs text-slate-600">
                    Kunjungi Studio &amp; Toko Koin untuk membuka atau memasang Pet pendamping
                    belajarmu, lalu rawat dan naikkan level evolusinya hingga Lv.5 Mythic Apex!
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenShop();
                    }}
                    className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-sky-700"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    <span>Buka Toko Koin &amp; Pet</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="rounded-3xl border border-orange-200 bg-gradient-to-br from-orange-50 via-amber-50 to-white p-4 sm:p-5 space-y-4">
                    {/* Interactive 3D Showcase + Stats */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                      <div className="md:col-span-5">
                        {showWebGL ? (
                          <RobloxAvatar3D
                            config={avatarCfg}
                            frame={student.equippedFrame}
                            emote={(avatarCfg.equippedEmote as 'idle') || 'idle'}
                            petLevel={petEvo.level}
                            showStudioControls
                            enableZoom
                            showEmoteControls={false}
                            heightClass="h-56 sm:h-64"
                          />
                        ) : (
                          <div className="flex h-56 sm:h-64 items-center justify-center rounded-3xl border border-amber-200 bg-white">
                            <RobloxAvatarSnapshot
                              config={avatarCfg}
                              frame={student.equippedFrame}
                              size="lg"
                              level={petEvo.level}
                              alt={petMeta.name}
                            />
                          </div>
                        )}
                      </div>

                      <div className="md:col-span-7 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className="inline-block rounded-lg px-2.5 py-0.5 text-[11px] font-extrabold text-white"
                                style={{ backgroundColor: petMeta.badgeHex }}
                              >
                                {petEvo.label}
                              </span>
                              {isPetMaxXp && (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-amber-500 to-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                                  <Crown className="h-3 w-3" /> MAX UPGRADE
                                </span>
                              )}
                            </div>
                            <h3 className="mt-1.5 font-display text-xl font-extrabold text-slate-900">
                              {petMeta.name}
                            </h3>
                            <p className="text-xs font-semibold text-slate-700">
                              {petEvo.auraLabel} · {petEvo.visualChangeSummary}
                            </p>
                          </div>

                          <div className="rounded-2xl border border-amber-200 bg-white px-3.5 py-2 text-right shrink-0">
                            <p className="text-[10px] font-bold uppercase text-slate-500">XP Pet</p>
                            <p className="font-mono text-lg font-extrabold tabular-nums text-amber-700">
                              {petCare.xp} <span className="text-xs text-slate-400">/ {PET_MAX_XP}</span>
                            </p>
                          </div>
                        </div>

                        {/* XP Progress Toward Next Evolution */}
                        <div className="rounded-2xl border border-amber-200/80 bg-white p-3 space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-700">
                            <span>
                              {petEvo.nextLevelXp !== null && nextEvoTier
                                ? `Menuju Lv.${nextEvoTier.level} (${nextEvoTier.stageName})`
                                : 'Evolusi Maksimal Lv.5 · Mythic Apex Tercapai!'}
                            </span>
                            <span className="font-mono text-amber-700 tabular-nums">
                              {petEvo.nextLevelXp !== null
                                ? `${petCare.xp} / ${petEvo.nextLevelXp} XP`
                                : `${PET_MAX_XP} / ${PET_MAX_XP} XP`}
                            </span>
                          </div>
                          <div className="h-2.5 overflow-hidden rounded-full bg-amber-100">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 transition-all duration-500"
                              style={{ width: `${petEvoProgressPct}%` }}
                            />
                          </div>
                          <p className="text-[10px] font-semibold text-slate-500">
                            {petEvo.nextLevelXp !== null
                              ? `Butuh ${Math.max(0, petEvo.nextLevelXp - petCare.xp)} XP lagi untuk transformasi visual berikutnya!`
                              : 'Semua mahkota Maharaja, Sayap Puncak & 6 Bintang Orbit sudah aktif di 3D!'}
                          </p>
                        </div>

                        {/* Care Bars */}
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="rounded-2xl border border-slate-200 bg-white p-3">
                            <div className="flex justify-between text-xs font-extrabold text-slate-700">
                              <span>Kenyang</span>
                              <span className="tabular-nums">{petCare.fullness}%</span>
                            </div>
                            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-emerald-500 transition-all"
                                style={{ width: `${Math.min(100, petCare.fullness)}%` }}
                              />
                            </div>
                          </div>
                          <div className="rounded-2xl border border-slate-200 bg-white p-3">
                            <div className="flex justify-between text-xs font-extrabold text-slate-700">
                              <span>Keceriaan</span>
                              <span className="tabular-nums">{petCare.happiness}%</span>
                            </div>
                            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-rose-500 transition-all"
                                style={{ width: `${Math.min(100, petCare.happiness)}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Action Buttons & Daily Limit Rule */}
                        <div className="space-y-2 pt-1">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-600">
                            <span>
                              Jatah Camilan Hari Ini:{' '}
                              <strong className="font-mono text-orange-700">
                                {dailyFeedsUsed}/{PET_MAX_FEEDS_PER_DAY}
                              </strong>
                            </span>
                            <span className="text-slate-500">
                              Batas Maks: Lv.5 ({PET_MAX_XP} XP) · Reset 07.00 WIB
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={
                                busy ||
                                isPetMaxXp ||
                                dailyFeedsRemaining <= 0 ||
                                student.coins < PET_FEED_COST_COINS
                              }
                              onClick={() =>
                                void callAction(
                                  `/api/students/${encodeURIComponent(student.id)}/pet/feed`,
                                  { petId: equippedPetId },
                                  `${petMeta.shortLabel} makin bertenaga! +${PET_FEED_XP_GAIN} Pet XP tersimpan permanen.`,
                                )
                              }
                              className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-orange-600 px-4 py-2.5 text-xs font-extrabold text-white shadow hover:bg-orange-700 disabled:opacity-50 min-h-[42px]"
                            >
                              <Heart className="h-4 w-4 fill-current" />
                              <span>
                                {isPetMaxXp
                                  ? 'XP Pet Sudah Maksimal'
                                  : dailyFeedsRemaining <= 0
                                    ? `Batas Harian (${PET_MAX_FEEDS_PER_DAY}/${PET_MAX_FEEDS_PER_DAY})`
                                    : `Beri Camilan (-${PET_FEED_COST_COINS} Koin · +${PET_FEED_XP_GAIN} XP)`}
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={busy || hasPattedToday}
                              onClick={() =>
                                void callAction(
                                  `/api/students/${encodeURIComponent(student.id)}/pet/pat`,
                                  { petId: equippedPetId },
                                  `${petMeta.shortLabel} senang dielus! +${PET_FREE_PAT_XP_GAIN} XP Gratis tersimpan.`,
                                )
                              }
                              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100 disabled:opacity-55 min-h-[42px]"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              <span>
                                {hasPattedToday
                                  ? 'Sudah Dielus Hari Ini'
                                  : `Elus Gratis (+${PET_FREE_PAT_XP_GAIN} XP)`}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onOpenShop();
                              }}
                              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 min-h-[42px]"
                            >
                              <ShoppingBag className="h-3.5 w-3.5 text-sky-600" />
                              <span>Ganti Pet</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 5-Stage Evolution Roadmap */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="font-display text-sm font-extrabold text-slate-900">
                        Tahapan Evolusi &amp; Perubahan Wujud 3D (Lv.1 – Lv.5 MAX)
                      </h4>
                      <span className="text-[11px] font-bold text-slate-500">
                        Total {petCare.feedCount}x camilan diberikan
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                      {PET_EVOLUTION_TIERS.map((tier) => {
                        const unlocked = petEvo.level >= tier.level;
                        const current = petEvo.level === tier.level;
                        return (
                          <div
                            key={tier.level}
                            className={`rounded-xl border p-2.5 flex flex-col justify-between gap-1.5 ${
                              current
                                ? 'border-orange-400 bg-orange-50 ring-2 ring-orange-200'
                                : unlocked
                                  ? 'border-emerald-300 bg-emerald-50/70'
                                  : 'border-slate-200 bg-slate-50 opacity-75'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-1">
                                <span
                                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${tier.badgeColorClass}`}
                                >
                                  Lv.{tier.level}
                                </span>
                                <span className="font-mono text-[10px] font-bold text-slate-500">
                                  {tier.minXp} XP
                                </span>
                              </div>
                              <div className="mt-1 text-xs font-extrabold text-slate-900">
                                {tier.stageName}
                              </div>
                              <p className="mt-0.5 text-[10px] leading-snug text-slate-600">
                                {tier.visualChangeSummary}
                              </p>
                            </div>
                            <span
                              className={`text-[10px] font-extrabold ${
                                current
                                  ? 'text-orange-700'
                                  : unlocked
                                    ? 'text-emerald-700'
                                    : 'text-slate-400'
                              }`}
                            >
                              {current ? '● Wujud Aktif' : unlocked ? '✓ Terbuka' : 'Terkunci'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: SEASON PASS & DYNAMIC TITLES */}
          {activeTab === 'season' && (
            <div className="space-y-5">
              {/* Season Pass */}
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase text-indigo-700">
                      {CURRENT_SEASON_NAME}
                    </p>
                    <h3 className="font-display text-lg font-extrabold text-slate-900">
                      {eng.seasonPoints} Poin Musim Terkumpul
                    </h3>
                  </div>
                  <span className="rounded-lg bg-white px-3 py-1 text-xs font-bold text-indigo-700 border border-indigo-200">
                    Kuis, Duel &amp; Mini Game menambah Poin Musim
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {SEASON_PASS_TIERS.map((tier) => {
                    const reached = eng.seasonPoints >= tier.requiredPoints;
                    const claimed = eng.claimedSeasonTiers.includes(tier.tier);
                    return (
                      <div
                        key={tier.tier}
                        className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                          claimed
                            ? 'border-emerald-300 bg-emerald-50/80'
                            : reached
                              ? 'border-amber-300 bg-white shadow-xs'
                              : 'border-slate-200 bg-white/60 opacity-80'
                        }`}
                      >
                        <div>
                          <p className="text-[11px] font-extrabold text-indigo-700">
                            Tier {tier.tier} · {tier.requiredPoints} pts
                          </p>
                          <p className="text-xs font-extrabold text-slate-900">{tier.title}</p>
                          <p className="text-[11px] font-bold text-amber-700">
                            +{tier.rewardCoins} Koin
                            {tier.unlockTitleId ? ' + Gelar Khusus' : ''}
                          </p>
                        </div>
                        {claimed ? (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-[11px] font-extrabold text-emerald-800">
                            <Check className="h-3.5 w-3.5" /> Diklaim
                          </span>
                        ) : reached ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void callAction(
                                `/api/students/${encodeURIComponent(student.id)}/season/claim`,
                                { tier: tier.tier },
                                `Tier ${tier.tier} (${tier.title}) berhasil diklaim: +${tier.rewardCoins} Koin!`,
                              )
                            }
                            className="whitespace-nowrap rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 hover:bg-amber-400"
                          >
                            Klaim
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-400">
                            <Lock className="h-3.5 w-3.5" /> Terkunci
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Dynamic Titles */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-sky-600" />
                  <h4 className="font-display text-sm font-extrabold text-slate-900">
                    Koleksi Gelar Dinamis
                  </h4>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {DYNAMIC_TITLES.map((t) => {
                    const unlocked = eng.unlockedTitles.includes(t.id);
                    const equipped = eng.equippedTitle === t.id;
                    return (
                      <div
                        key={t.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                          equipped
                            ? 'border-sky-400 bg-sky-50/70'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="min-w-0">
                          <span
                            className={`inline-block rounded-md border px-2 py-0.5 text-[11px] font-extrabold ${t.badgeColorClass}`}
                          >
                            {t.label}
                          </span>
                          <p className="mt-1 text-[11px] text-slate-500">{t.requirementText}</p>
                        </div>
                        {equipped ? (
                          <span className="shrink-0 text-[11px] font-extrabold text-sky-700">
                            Dipakai
                          </span>
                        ) : unlocked ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void callAction(
                                `/api/students/${encodeURIComponent(student.id)}/title/equip`,
                                { titleId: t.id },
                                `Gelar "${t.label}" sekarang dipasang di profilmu!`,
                              )
                            }
                            className="shrink-0 whitespace-nowrap rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-slate-800"
                          >
                            Pasang
                          </button>
                        ) : (
                          <Lock className="h-4 w-4 shrink-0 text-slate-300" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
