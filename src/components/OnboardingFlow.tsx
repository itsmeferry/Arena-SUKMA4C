import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Gift,
  GraduationCap,
  KeyRound,
  Lock,
  Palette,
  Play,
  Rocket,
  ShieldCheck,
  Sparkles,
  Trophy,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { getAcademyChaptersForGrade } from '../data/academyData';
import {
  DEFAULT_AVATAR_3D,
  FREE_AVATAR_OPTIONS,
  SKIN_TONE_OPTIONS,
  getFreePantsOptionsForGrade,
  isFemaleAvatarConfig,
  resolveStudentAvatar3d,
  stripSkinToneGender,
  withSkinToneGender,
} from '../data/shopCatalog';
import { isSmpGrade } from '../data/subjects';
import {
  ACADEMIC_GRADES,
  BRAND_IDENTITY,
  EDUCATION_LEVEL_META,
  getBrandIdentityForGrade,
} from '../data/worldConfig';
import type { EducationLevelId } from '../types/platform';
import type {
  AddStudentResult,
  Avatar3DConfig,
  AvatarEmote,
  GradeTierId,
  StudentProfile,
  SubjectConfig,
} from '../types/quiz';
import { sfx } from '../utils/sound';
import { RobloxAvatar3D, RobloxAvatarSnapshot } from './RobloxAvatar3D';

interface OnboardingFlowProps {
  selectedStudent: StudentProfile | null;
  isFirstMissionMandatory: boolean;
  nextReadySubject: SubjectConfig;
  completedTopics?: string[];
  guestTrialSummary?: {
    gradeId: string;
    earnedCoins: number;
    sessionsCount: number;
  } | null;
  loggedOutStudentName?: string | null;
  onDismissLoggedOutNotice?: () => void;
  onStartGuestTrial?: (gradeId: GradeTierId) => void;
  onCompleteTopic?: (topicId: string) => Promise<void> | void;
  onAddStudent: (
    name: string,
    avatar3d?: Avatar3DConfig,
    confirmSync?: boolean,
    gradeId?: GradeTierId,
    options?: {
      recoveryPin?: string;
      initialRecoveryPin?: string;
      joinCode?: string;
      loginOnly?: boolean;
    },
  ) => Promise<AddStudentResult>;
  onStartFirstMission: () => void;
  onOpenInteractiveTour?: () => void;
  onOpenParentPortal?: () => void;
}

interface InteractiveGuideCard {
  id: string;
  badge: string;
  title: string;
  summary: string;
  tip: string;
}

export function OnboardingFlow({
  selectedStudent,
  isFirstMissionMandatory,
  nextReadySubject,
  completedTopics = [],
  guestTrialSummary = null,
  loggedOutStudentName = null,
  onDismissLoggedOutNotice,
  onStartGuestTrial,
  onCompleteTopic,
  onAddStudent,
  onStartFirstMission,
  onOpenInteractiveTour,
  onOpenParentPortal,
}: OnboardingFlowProps) {
  // Mandatory sequential onboarding for new/returning visitors:
  // Step 1 ('grade') -> Step 2 ('account': Username + PIN + Starter Avatar)
  const [signupStep, setSignupStep] = useState<'grade' | 'account'>(() =>
    guestTrialSummary || loggedOutStudentName ? 'account' : 'grade',
  );
  const [accountMode, setAccountMode] = useState<'register' | 'login'>(() =>
    loggedOutStudentName ? 'login' : 'register',
  );
  const [gradeLevelTab, setGradeLevelTab] = useState<EducationLevelId>(() => {
    const g = guestTrialSummary?.gradeId || '';
    if (g.startsWith('sma')) return 'sma';
    if (g.startsWith('smp')) return 'smp';
    return 'sd';
  });
  const [selectedGrade, setSelectedGrade] = useState<GradeTierId | null>(() =>
    guestTrialSummary?.gradeId ? (guestTrialSummary.gradeId as GradeTierId) : null,
  );
  const [nameInput, setNameInput] = useState('');
  const [starterAvatar, setStarterAvatar] = useState<Avatar3DConfig>({
    ...DEFAULT_AVATAR_3D,
  });
  const [emote, setEmote] = useState<AvatarEmote>('wave');
  const [registering, setRegistering] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [initialPinInput, setInitialPinInput] = useState('');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [resumePinInput, setResumePinInput] = useState('');
  const [pendingConfirm, setPendingConfirm] = useState<{
    name: string;
    preview: NonNullable<AddStudentResult['existingPreview']>;
    pinRequired?: boolean;
    recoveryRequired?: boolean;
  } | null>(null);

  // Interactive post-registration tour & first-concept steps
  const [guideStep, setGuideStep] = useState<2 | 3>(2);
  const [activeTourCardIdx, setActiveTourCardIdx] = useState(0);
  const [exploredTourIds, setExploredTourIds] = useState<string[]>(['quiz']);
  const [markingStudy, setMarkingStudy] = useState(false);

  useEffect(() => {
    if (loggedOutStudentName && !selectedStudent) {
      setSignupStep('account');
      setAccountMode('login');
      setPendingConfirm(null);
      setErrorMsg(null);
    }
  }, [loggedOutStudentName, selectedStudent]);

  const effectiveGrade: GradeTierId =
    selectedStudent?.gradeId || selectedGrade || 'sd-4';
  const isSmp = isSmpGrade(effectiveGrade);

  const academyChapter = getAcademyChaptersForGrade(effectiveGrade)[0];
  const firstTopic = academyChapter?.topics[0];
  const hasCompletedAcademy = completedTopics.length >= 1;

  const interactiveGuideCards: InteractiveGuideCard[] = isSmp
    ? [
        {
          id: 'quiz',
          badge: 'Fitur 1 · Modul OSN IPA',
          title: '4 Modul Sains + Video 3D',
          summary:
            'Kerjakan 4 modul berurutan (40 soal OSN IPA). Setiap selesai menjawab soal, langsung muncul Video Penjelasan Animasi 3D!',
          tip: 'Skor minimal 60 di Modul 1 otomatis membuka Modul 2, 3, dan 4.',
        },
        {
          id: 'world',
          badge: 'Fitur 2 · Peta Sains 3D & Academy',
          title: 'Pelajari Konsep & Jelajahi Pulau',
          summary:
            'Buka Academy untuk membaca ringkasan materi (+50 XP) sebelum kuis, dan jelajahi 5 Pulau Sains 3D yang interaktif!',
          tip: 'Menu Jelajahi & Belajar ada di panel samping (desktop) atau bawah (HP).',
        },
        {
          id: 'studio',
          badge: 'Fitur 3 · Studio 360° & Toko Koin',
          title: 'Kumpulkan Koin & Kustom Avatar',
          summary:
            'Koin yang kamu menangkan bisa ditukar dengan Topi, Sayap, Pet Naga/Singa, Emote Joget, dan Bingkai Peringkat!',
          tip: 'Item langka juga bisa didapat gratis dari Misi Mystery Drop setiap hari Jum’at.',
        },
        {
          id: 'pin',
          badge: 'Fitur 4 · PIN & Peringkat Adil',
          title: 'Akun Aman dengan PIN 4–6 Digit',
          summary:
            'Gunakan PIN pribadimu agar akun, XP, dan koinmu tetap aman saat masuk kembali atau berganti HP/laptop!',
          tip: 'XP dan Ranking dihitung adil supaya siapa pun yang rajin bisa naik podium.',
        },
      ]
    : [
        {
          id: 'quiz',
          badge: 'Fitur 1 · Arena Mapel & Jadwal',
          title: 'Taklukkan Pos 1 sampai Pos Bos',
          summary:
            'Pilih mapel yang sudah terbuka di Beranda atau menu Ujian. Menangkan bintang, XP, Badge Mapel, dan Koin dari tiap pos!',
          tip: 'Selesaikan mapel hari sebelumnya untuk membuka ujian hari berikutnya.',
        },
        {
          id: 'world',
          badge: 'Fitur 2 · Dunia 3D & Academy',
          title: 'Peta Dunia 3D & Materi Kilat',
          summary:
            'Klik "Jelajahi" untuk berkeliling 6 Pulau Dunia 3D PintarVerse, atau buka "Belajar" (Academy) untuk membaca materi +50 XP!',
          tip: 'Jika ada topik yang belum dikuasai saat kuis, kamu bisa langsung klik ke Academy.',
        },
        {
          id: 'studio',
          badge: 'Fitur 3 · Studio Avatar & Event',
          title: 'Studio 360°, Toko Koin & Event',
          summary:
            'Belanjakan koinmu di Studio & Toko Avatar, ikuti Misi Mystery Drop setiap Jum’at & Event Minggu Berkah Koin!',
          tip: 'Event yang sudah berakhir juga tercatat rapi di menu Event Selesai.',
        },
        {
          id: 'pin',
          badge: 'Fitur 4 · PIN & Podium Juara',
          title: 'PIN Login & Papan Peringkat 3D',
          summary:
            'Jaga akunmu dengan PIN 4–6 digit setiap login, lalu pantau namamu naik ke Podium 3D Juara di Beranda!',
          tip: 'Kamu bisa memperbarui PIN kapan saja lewat kartu Profilmu.',
        },
      ];

  const handleSelectTourCard = (idx: number) => {
    sfx.playTap();
    setActiveTourCardIdx(idx);
    const id = interactiveGuideCards[idx]?.id;
    if (id) {
      setExploredTourIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    }
  };

  const handleSwitchStarterGender = (female: boolean) => {
    sfx.playTap();
    setStarterAvatar((prev) => ({
      ...prev,
      skinTone: withSkinToneGender(prev.skinTone, female),
      hairOrHat: female
        ? prev.hairOrHat === 'hair_spiky' || prev.hairOrHat === 'hair_curly'
          ? 'hair_ponytail'
          : prev.hairOrHat
        : ['hair_ponytail', 'hair_long_wavy', 'hair_twin_tails', 'hair_hijab_modern'].includes(
              prev.hairOrHat,
            )
          ? 'hair_spiky'
          : prev.hairOrHat,
      face: female
        ? prev.face === 'face_happy' || prev.face === 'face_wink'
          ? 'face_girl_sweet'
          : prev.face
        : prev.face.startsWith('face_girl_')
          ? 'face_happy'
          : prev.face,
      shirt: female
        ? prev.shirt === 'shirt_sky'
          ? 'shirt_girl_jacket'
          : prev.shirt
        : prev.shirt.startsWith('shirt_girl_')
          ? 'shirt_sky'
          : prev.shirt,
      pants: female
        ? prev.pants === 'pants_navy'
          ? 'pants_skirt_denim'
          : prev.pants
        : prev.pants.startsWith('pants_skirt_')
          ? 'pants_navy'
          : prev.pants,
    }));
  };

  const handleRandomize = () => {
    sfx.playTap();
    const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
    const pickFemale = Math.random() < 0.5;
    const hairPool = pickFemale
      ? ['hair_ponytail', 'hair_long_wavy', 'hair_twin_tails', 'hair_hijab_modern', 'hair_bob']
      : ['hair_spiky', 'hair_curly', 'hair_bob'];
    const facePool = pickFemale
      ? ['face_girl_sweet', 'face_girl_wink', 'face_girl_cool', 'face_smile_blush']
      : ['face_happy', 'face_wink', 'face_smile_blush'];
    const shirtPool = pickFemale
      ? ['shirt_girl_jacket', 'shirt_girl_pastel', 'shirt_rose', 'shirt_sky']
      : ['shirt_sky', 'shirt_emerald', 'shirt_amber', 'shirt_rose'];
    const pantsOpts = getFreePantsOptionsForGrade(selectedGrade).filter((p) =>
      pickFemale
        ? p.value.startsWith('pants_skirt_') || !p.value.startsWith('pants_sukma_')
        : !p.value.startsWith('pants_skirt_') && !p.value.startsWith('pants_sukma_'),
    );
    setStarterAvatar({
      skinTone: withSkinToneGender(pick(SKIN_TONE_OPTIONS).id, pickFemale),
      hairOrHat: pick(hairPool),
      glasses: 'glasses_none',
      face: pick(facePool),
      shirt: pick(shirtPool),
      pants: pick(pantsOpts).value || (pickFemale ? 'pants_skirt_denim' : 'pants_navy'),
      backItem: 'back_none',
      background: pick(FREE_AVATAR_OPTIONS.background).value,
      pet: 'pet_none',
      equippedEmote: 'wave',
    });
  };

  const handleSubmitJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGrade && accountMode !== 'login') {
      sfx.playWrong();
      setSignupStep('grade');
      setErrorMsg('Pilih kelas atau jenjang belajarmu terlebih dahulu ya.');
      return;
    }

    const cleaned = nameInput.trim();
    if (cleaned.length < 2) {
      sfx.playWrong();
      setErrorMsg('Ketik minimal 2 huruf username / nama panggilanmu terlebih dahulu ya.');
      return;
    }

    const cleanPin = initialPinInput.trim();
    if (accountMode === 'register' && !/^\d{4,6}$/.test(cleanPin)) {
      sfx.playWrong();
      setErrorMsg(
        'Buat PIN Login 4–6 digit angka terlebih dahulu (contoh: 1234) agar akunmu aman!',
      );
      return;
    }
    if (accountMode === 'login' && cleanPin && !/^\d{4,6}$/.test(cleanPin)) {
      sfx.playWrong();
      setErrorMsg('PIN harus berupa 4–6 digit angka.');
      return;
    }

    setRegistering(true);
    setErrorMsg(null);

    const cleanJoinCode = joinCodeInput.trim().toUpperCase();
    const res = await onAddStudent(
      cleaned,
      starterAvatar,
      accountMode === 'login' && Boolean(cleanPin),
      selectedGrade || 'sd-4',
      accountMode === 'login'
        ? { loginOnly: true, ...(cleanPin ? { recoveryPin: cleanPin } : {}) }
        : {
            initialRecoveryPin: cleanPin,
            ...(cleanJoinCode ? { joinCode: cleanJoinCode } : {}),
          },
    );
    setRegistering(false);

    if ((res.needsConfirm || res.pinRequired || res.recoveryRequired) && res.existingPreview) {
      sfx.playTap();
      setResumePinInput(cleanPin);
      setPendingConfirm({
        name: cleaned,
        preview: res.existingPreview,
        pinRequired: Boolean(res.pinRequired || res.existingPreview.hasRecoveryPin),
        recoveryRequired: Boolean(res.recoveryRequired),
      });
      if ((res.pinInvalid || res.recoveryRequired) && res.error) {
        setErrorMsg(res.error);
      }
      return;
    }

    if (res.student) {
      sfx.playVictory();
      onDismissLoggedOutNotice?.();
      setPendingConfirm(null);
      setNameInput('');
      setInitialPinInput('');
      setResumePinInput('');
      setGuideStep(2);
    } else {
      sfx.playWrong();
      setErrorMsg(res.error || 'Gagal membuat atau masuk ke profil. Coba sesaat lagi.');
    }
  };

  const handleConfirmResume = async () => {
    if (!pendingConfirm) return;
    const cleanResumePin = resumePinInput.trim();
    if (pendingConfirm.recoveryRequired && !cleanResumePin) {
      setErrorMsg(
        'Masukkan PIN baru yang sudah diatur Orang Tua/Admin di Portal Pantau, atau buka tautan masuk dari Portal Pantau.',
      );
      return;
    }
    if ((pendingConfirm.pinRequired || pendingConfirm.recoveryRequired) && !/^\d{4,6}$/.test(cleanResumePin)) {
      sfx.playWrong();
      setErrorMsg('Masukkan PIN Login 4–6 digit angka untuk melanjutkan akun ini.');
      return;
    }
    const previewGrade = pendingConfirm.preview.gradeId;
    const resolvedGrade: GradeTierId =
      previewGrade && /^(sd|smp|sma)-\d{1,2}$/.test(previewGrade)
        ? (previewGrade as GradeTierId)
        : selectedGrade || 'sd-4';

    setRegistering(true);
    setErrorMsg(null);
    const res = await onAddStudent(pendingConfirm.name, starterAvatar, true, resolvedGrade, {
      loginOnly: true,
      ...(cleanResumePin ? { recoveryPin: cleanResumePin } : {}),
    });
    setRegistering(false);
    if (res.student) {
      sfx.playVictory();
      onDismissLoggedOutNotice?.();
      setPendingConfirm(null);
      setNameInput('');
      setInitialPinInput('');
      setResumePinInput('');
      setGuideStep(2);
    } else {
      sfx.playWrong();
      if (res.pinInvalid || res.pinRequired) {
        setPendingConfirm((prev) =>
          prev ? { ...prev, pinRequired: true, recoveryRequired: false } : prev,
        );
      }
      if (res.recoveryRequired) {
        setPendingConfirm((prev) => (prev ? { ...prev, recoveryRequired: true } : prev));
      }
      setErrorMsg(res.error || 'Gagal memulihkan profil.');
    }
  };

  const handleFinishAcademyConcept = async () => {
    if (!firstTopic || hasCompletedAcademy) return;
    setMarkingStudy(true);
    try {
      await onCompleteTopic?.(firstTopic.id);
      sfx.playVictory();
    } finally {
      setMarkingStudy(false);
    }
  };

  // Post-registration Guided Interactive Tour & First Concept Mission
  if (selectedStudent && isFirstMissionMandatory) {
    const activeCard = interactiveGuideCards[activeTourCardIdx] || interactiveGuideCards[0];

    return (
      <section
        className={`rounded-3xl border-2 p-5 sm:p-8 shadow-md space-y-6 animate-badge-pop ${
          isSmp
            ? 'border-cyan-400 bg-gradient-to-br from-slate-950 via-slate-900 to-cyan-950 text-white'
            : 'border-[#2787F5] bg-gradient-to-br from-white via-[#F4F8FF] to-sky-50 text-slate-900'
        }`}
      >
        {/* 3-Step Indicator Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-300/25">
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
            <span className="rounded-xl bg-emerald-500 px-3 py-1.5 text-white whitespace-nowrap">
              1. Kelas &amp; PIN ✓
            </span>
            <span className="opacity-50">→</span>
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                setGuideStep(2);
              }}
              className={`rounded-xl px-3 py-1.5 transition whitespace-nowrap ${
                guideStep === 2
                  ? 'bg-sky-600 text-white shadow-xs'
                  : hasCompletedAcademy || guideStep === 3
                    ? 'bg-emerald-500 text-white'
                    : 'bg-slate-200 text-slate-700'
              }`}
            >
              2. Tur Panduan Interaktif
            </button>
            <span className="opacity-50">→</span>
            <button
              type="button"
              onClick={() => {
                sfx.playTap();
                setGuideStep(3);
              }}
              className={`rounded-xl px-3 py-1.5 transition whitespace-nowrap ${
                guideStep === 3
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : hasCompletedAcademy
                    ? 'bg-emerald-500 text-white'
                    : isSmp
                      ? 'bg-slate-800 text-slate-300'
                      : 'bg-slate-200 text-slate-700'
              }`}
            >
              3. Konsep &amp; Misi 1
            </button>
          </div>

          <span
            className={`rounded-xl border px-3 py-1 text-xs font-bold whitespace-nowrap ${
              isSmp
                ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
                : 'border-sky-200 bg-sky-100 text-sky-900'
            }`}
          >
            {isSmp ? 'Kelas 8 SMP • Lv. 1' : 'Kelas 4 SD • Lv. 1'}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 space-y-2.5">
            <RobloxAvatar3D
              config={resolveStudentAvatar3d(selectedStudent)}
              frame={selectedStudent.equippedFrame}
              emote="cheer"
              hideSukmaBranding={isSmp}
              levelBadge={{
                level: 1,
                title: isSmp ? 'Peneliti Muda' : 'Petualang Baru',
                badgeName: isSmp ? 'Kadet Sains SMP' : 'Tunas Penjelajah',
                colorHex: isSmp ? '#0891B2' : '#2787F5',
              }}
              heightClass="h-64 sm:h-72"
              label={`Siap Bertualang · ${selectedStudent.name}`}
            />
            {onOpenInteractiveTour && (
              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  onOpenInteractiveTour();
                }}
                className={`w-full min-h-[42px] rounded-2xl border px-4 py-2 text-xs font-bold inline-flex items-center justify-center gap-2 transition ${
                  isSmp
                    ? 'border-cyan-400/40 bg-slate-900 text-cyan-200 hover:bg-slate-800'
                    : 'border-sky-200 bg-white text-[#1554B8] hover:bg-sky-50'
                }`}
              >
                <Compass className="h-4 w-4" />
                <span>Lihat Spotlight Tur Layar Penuh</span>
              </button>
            )}
          </div>

          <div className="lg:col-span-7 space-y-4">
            {guideStep === 2 ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div
                    className={`inline-flex items-center gap-2 rounded-xl px-3 py-1 text-xs font-extrabold ${
                      isSmp ? 'bg-cyan-500 text-slate-950' : 'bg-[#2787F5] text-white'
                    }`}
                  >
                    <Rocket className="h-3.5 w-3.5" />
                    <span>LANGKAH 2 · TUR PANDUAN INTERAKTIF</span>
                  </div>
                  <span className="font-mono text-xs font-bold opacity-80 tabular-nums">
                    {exploredTourIds.length}/{interactiveGuideCards.length} fitur dipelajari
                  </span>
                </div>

                <h1
                  className={`font-display text-2xl sm:text-3xl font-bold leading-tight ${
                    isSmp ? 'text-white' : 'text-[#263858]'
                  }`}
                >
                  Klik 4 Fitur Utama Ini Agar Makin Paham, {selectedStudent.name}!
                </h1>

                {/* Interactive Feature Selector Pills */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {interactiveGuideCards.map((card, idx) => {
                    const active = idx === activeTourCardIdx;
                    const seen = exploredTourIds.includes(card.id);
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => handleSelectTourCard(idx)}
                        className={`min-h-[46px] rounded-2xl border p-2.5 text-left text-xs font-bold transition flex items-center justify-between gap-1.5 ${
                          active
                            ? isSmp
                              ? 'border-cyan-400 bg-cyan-500 text-slate-950 shadow-sm'
                              : 'border-[#2787F5] bg-[#2787F5] text-white shadow-sm'
                            : isSmp
                              ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-400/50'
                              : 'border-slate-200 bg-white text-slate-800 hover:border-sky-300'
                        }`}
                      >
                        <span className="truncate">
                          {idx + 1}.{' '}
                          {card.id === 'quiz'
                            ? 'Kuis'
                            : card.id === 'world'
                              ? 'Peta 3D'
                              : card.id === 'studio'
                                ? 'Toko'
                                : 'PIN & Juara'}
                        </span>
                        {seen && (
                          <CheckCircle2
                            className={`h-3.5 w-3.5 shrink-0 ${
                              active ? 'text-white' : 'text-emerald-500'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Selected Feature Detail Card */}
                <div
                  className={`rounded-2xl border-2 p-4 space-y-2.5 transition ${
                    isSmp
                      ? 'border-cyan-400/40 bg-slate-900/95 text-slate-100'
                      : 'border-sky-200 bg-white text-slate-800 shadow-xs'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-extrabold uppercase tracking-wide ${
                        isSmp ? 'text-cyan-300' : 'text-[#1554B8]'
                      }`}
                    >
                      {activeCard.badge}
                    </span>
                    <div className="flex items-center gap-1">
                      {activeCard.id === 'quiz' && <Play className="h-4 w-4 text-emerald-500" />}
                      {activeCard.id === 'world' && <Compass className="h-4 w-4 text-sky-500" />}
                      {activeCard.id === 'studio' && <Palette className="h-4 w-4 text-amber-500" />}
                      {activeCard.id === 'pin' && <Trophy className="h-4 w-4 text-violet-500" />}
                    </div>
                  </div>
                  <h2 className="font-display text-lg font-bold">{activeCard.title}</h2>
                  <p className={`text-xs sm:text-sm leading-relaxed ${isSmp ? 'text-slate-300' : 'text-slate-600'}`}>
                    {activeCard.summary}
                  </p>
                  <div
                    className={`rounded-xl px-3 py-2 text-xs font-semibold flex items-start gap-2 ${
                      isSmp
                        ? 'bg-slate-800 text-amber-200'
                        : 'bg-amber-50 text-amber-950 border border-amber-200'
                    }`}
                  >
                    <Sparkles className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                    <span>{activeCard.tip}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {activeTourCardIdx < interactiveGuideCards.length - 1 && (
                    <button
                      type="button"
                      onClick={() => handleSelectTourCard(activeTourCardIdx + 1)}
                      className={`min-h-[48px] rounded-2xl border px-4 py-2.5 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${
                        isSmp
                          ? 'border-cyan-400/50 bg-slate-900 text-cyan-200 hover:bg-slate-800'
                          : 'border-sky-300 bg-white text-[#1554B8] hover:bg-sky-50'
                      }`}
                    >
                      <span>Fitur Berikutnya</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      sfx.playTap();
                      setGuideStep(3);
                    }}
                    className={`flex-1 min-h-[50px] rounded-2xl px-6 py-3 font-display text-sm sm:text-base font-bold transition inline-flex items-center justify-center gap-2 shadow-md whitespace-nowrap ${
                      isSmp
                        ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                        : 'bg-gradient-to-r from-[#2787F5] to-[#1554B8] text-white hover:brightness-105'
                    }`}
                  >
                    <BookOpen className="h-5 w-5 shrink-0" />
                    <span>Lanjut Langkah 3: Konsep &amp; Misi 1</span>
                    <ArrowRight className="h-5 w-5 shrink-0" />
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-3 py-1 text-xs font-extrabold text-slate-950">
                  <GraduationCap className="h-3.5 w-3.5" />
                  <span>LANGKAH 3 (WAJIB) · PELAJARI 1 KONSEP ACADEMY</span>
                </div>

                <h1
                  className={`font-display text-2xl sm:text-3xl font-bold leading-tight ${
                    isSmp ? 'text-white' : 'text-[#263858]'
                  }`}
                >
                  Pelajari 1 Konsep Kilat Sebelum Tugas Pertama!
                </h1>

                {firstTopic && (
                  <div
                    className={`rounded-2xl border p-4 space-y-2.5 ${
                      isSmp
                        ? 'border-cyan-400/40 bg-slate-900/90 text-slate-100'
                        : 'border-sky-200 bg-white text-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-extrabold uppercase tracking-wide ${
                          isSmp ? 'text-cyan-300' : 'text-sky-700'
                        }`}
                      >
                        {academyChapter?.title}
                      </span>
                      {hasCompletedAcademy && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2 py-0.5 text-[11px] font-bold text-white">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Selesai (+50 XP)</span>
                        </span>
                      )}
                    </div>
                    <h2 className="font-display text-base sm:text-lg font-bold">
                      {firstTopic.title}
                    </h2>
                    <p
                      className={`text-xs sm:text-sm leading-relaxed ${
                        isSmp ? 'text-slate-300' : 'text-slate-600'
                      }`}
                    >
                      {firstTopic.summary}
                    </p>
                    {firstTopic.keyPoints?.[0] && (
                      <div
                        className={`rounded-xl px-3 py-2 font-mono text-xs font-bold ${
                          isSmp ? 'bg-slate-800 text-cyan-200' : 'bg-sky-50 text-sky-900'
                        }`}
                      >
                        {firstTopic.keyPoints[0]}
                      </div>
                    )}

                    {!hasCompletedAcademy && (
                      <button
                        type="button"
                        disabled={markingStudy}
                        onClick={handleFinishAcademyConcept}
                        className="mt-1 min-h-[44px] rounded-xl bg-emerald-500 px-4 py-2 text-xs sm:text-sm font-bold text-slate-950 hover:bg-emerald-400 transition inline-flex items-center gap-2"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>{markingStudy ? 'Menyimpan...' : 'Saya Paham & Tandai Selesai!'}</span>
                      </button>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setGuideStep(2)}
                    className={`min-h-[48px] rounded-2xl border px-4 py-2.5 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${
                      isSmp
                        ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <ArrowLeft className="h-4 w-4" />
                    <span>Kembali</span>
                  </button>

                  <button
                    type="button"
                    disabled={!hasCompletedAcademy}
                    onClick={() => {
                      sfx.playTap();
                      onStartFirstMission();
                    }}
                    className={`flex-1 sm:flex-initial min-h-[52px] rounded-2xl px-6 py-3 font-display text-base font-bold transition inline-flex items-center justify-center gap-2 shadow-md disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap ${
                      isSmp
                        ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                        : 'bg-gradient-to-r from-[#2787F5] to-[#1554B8] text-white hover:brightness-105'
                    }`}
                  >
                    <Play className="h-5 w-5 fill-current shrink-0" />
                    <span>Mulai Tugas Pertamaku: {nextReadySubject.shortTitle}</span>
                    <ArrowRight className="h-5 w-5 shrink-0" />
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    );
  }

  // ==================== UNREGISTERED VISITOR STEP 1: MANDATORY GRADE / CLASS SELECTION ====================
  if (signupStep === 'grade' || (!selectedGrade && accountMode !== 'login')) {
    const previewIsSmp = selectedGrade === 'smp-8';
    const gradesInTab = ACADEMIC_GRADES.filter((g) => g.educationLevel === gradeLevelTab);
    const chosenGradeMeta = ACADEMIC_GRADES.find((g) => g.id === selectedGrade) || null;
    const step1Brand = getBrandIdentityForGrade(selectedGrade || `${gradeLevelTab}-4`);

    return (
      <section
        id="profil-pemain"
        className={`rounded-3xl border-2 p-5 sm:p-8 shadow-sm space-y-6 scroll-mt-20 transition ${
          previewIsSmp
            ? 'border-cyan-400/60 bg-gradient-to-br from-slate-950 via-slate-900 to-cyan-950 text-white'
            : 'border-sky-200 bg-white text-slate-900'
        }`}
      >
        {/* Top Onboarding Progress Bar + Direct Returning-Student Shortcut */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/60">
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
            <span className="rounded-xl bg-[#2787F5] px-3 py-1.5 text-white whitespace-nowrap">
              1. Pilih Jenjang &amp; Kelas
            </span>
            <span className="opacity-45">→</span>
            <span
              className={`rounded-xl px-3 py-1.5 whitespace-nowrap ${
                previewIsSmp ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-500'
              }`}
            >
              2. Username &amp; PIN
            </span>
            <span className="opacity-45">→</span>
            <span
              className={`rounded-xl px-3 py-1.5 whitespace-nowrap ${
                previewIsSmp ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-500'
              }`}
            >
              3. Tur Panduan &amp; Misi 1
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              sfx.playTap();
              setAccountMode('login');
              setSignupStep('account');
              setPendingConfirm(null);
              setErrorMsg(null);
            }}
            className={`min-h-[38px] rounded-xl border-2 px-3.5 py-1.5 font-display text-xs font-bold transition inline-flex items-center gap-1.5 whitespace-nowrap ${
              previewIsSmp
                ? 'border-cyan-400 bg-cyan-950/80 text-cyan-200 hover:bg-cyan-900'
                : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            <UserCheck className="h-3.5 w-3.5 shrink-0" />
            <span>Sudah Punya Akun? Masuk Sini</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5">
            <RobloxAvatar3D
              config={starterAvatar}
              emote={emote}
              onEmoteChange={setEmote}
              hideSukmaBranding={previewIsSmp}
              heightClass="h-60 sm:h-72"
              label={
                chosenGradeMeta
                  ? `Calon Juara ${chosenGradeMeta.label}`
                  : `${step1Brand.name} · Pilih Kelas`
              }
            />
          </div>

          <div className="lg:col-span-7 space-y-4">
            <div
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-2xl border-2 px-4 py-3 ${
                previewIsSmp
                  ? 'border-cyan-400/50 bg-slate-900/90 text-slate-100'
                  : 'border-emerald-200 bg-emerald-50/90 text-emerald-950'
              }`}
            >
              <div className="text-xs leading-snug">
                <span className="font-extrabold block text-sm">
                  Sudah punya akun sebelumnya?
                </span>
                <span className="opacity-85">
                  Jangan buat akun baru! Langsung masuk dengan Username &amp; PIN agar koin &amp; XP kamu tidak terpisah.
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  setAccountMode('login');
                  setSignupStep('account');
                  setPendingConfirm(null);
                  setErrorMsg(null);
                }}
                className="shrink-0 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 font-display text-xs font-bold text-white shadow-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition"
              >
                <UserCheck className="h-4 w-4 shrink-0" />
                <span>Masuk Akun Lama</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <div
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1 text-xs font-extrabold ${
                  previewIsSmp
                    ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                    : 'border-sky-200 bg-sky-50 text-[#1554B8]'
                }`}
              >
                <GraduationCap className="h-3.5 w-3.5" />
                <span>LANGKAH 1 · BUAT AKUN BARU</span>
              </div>
              <h1
                className={`font-display text-2xl sm:text-3xl font-bold leading-tight ${
                  previewIsSmp ? 'text-white' : 'text-[#263858]'
                }`}
              >
                Kamu Sekarang Kelas Berapa?
              </h1>
              <p className={`text-xs sm:text-sm leading-relaxed ${previewIsSmp ? 'text-slate-300' : 'text-slate-600'}`}>
                Pilih jenjang SD (1–6), SMP (7–9), atau SMA (10–12). Kamu juga bisa langsung mencoba 1 sesi gratis tanpa daftar dahulu!
              </p>
            </div>

            {/* Education Level Tabs (SD / SMP / SMA) */}
            <div
              className={`inline-flex flex-wrap gap-1 rounded-2xl p-1 border ${
                previewIsSmp ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-slate-100'
              }`}
            >
              {(['sd', 'smp', 'sma'] as EducationLevelId[]).map((lvl) => {
                const active = gradeLevelTab === lvl;
                const meta = EDUCATION_LEVEL_META[lvl];
                return (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => {
                      sfx.playTap();
                      setGradeLevelTab(lvl);
                      setErrorMsg(null);
                    }}
                    className={`min-h-[36px] rounded-xl px-3.5 py-1.5 font-display text-xs font-bold transition whitespace-nowrap ${
                      active
                        ? lvl === 'sd'
                          ? 'bg-[#2787F5] text-white shadow-xs'
                          : lvl === 'smp'
                            ? 'bg-cyan-500 text-slate-950 shadow-xs'
                            : 'bg-emerald-600 text-white shadow-xs'
                        : previewIsSmp
                          ? 'text-slate-300 hover:text-white'
                          : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    {meta.label}
                  </button>
                );
              })}
            </div>

            {/* Grade Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {gradesInTab.map((g) => {
                const isSelected = selectedGrade === g.id;
                const isFlagship = g.id === 'sd-4' || g.id === 'smp-8';
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      sfx.playTap();
                      setSelectedGrade(g.id as GradeTierId);
                      setErrorMsg(null);
                    }}
                    className={`rounded-2xl border-2 p-3 text-left transition space-y-1.5 ${
                      isSelected
                        ? g.educationLevel === 'smp' || g.educationLevel === 'sma'
                          ? 'border-cyan-400 bg-cyan-950 text-white ring-2 ring-cyan-400/30 shadow-sm'
                          : 'border-[#2787F5] bg-sky-50 text-slate-900 ring-2 ring-sky-400/25 shadow-sm'
                        : previewIsSmp
                          ? 'border-slate-700 bg-slate-900/75 text-slate-200 hover:border-cyan-400/60'
                          : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-sky-300 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className={`inline-flex rounded-lg px-2 py-0.5 font-display text-xs font-extrabold ${
                          g.educationLevel === 'sd'
                            ? 'bg-[#2787F5] text-white'
                            : g.educationLevel === 'smp'
                              ? 'bg-cyan-500 text-slate-950'
                              : 'bg-emerald-600 text-white'
                        }`}
                      >
                        {g.shortLabel}
                      </span>
                      {isSelected ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white whitespace-nowrap">
                          <CheckCircle2 className="h-3 w-3" />
                          Dipilih
                        </span>
                      ) : isFlagship ? (
                        <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 whitespace-nowrap">
                          Penuh
                        </span>
                      ) : null}
                    </div>
                    <div className="font-display text-sm font-bold leading-snug">{g.label}</div>
                    <p className="text-[11px] opacity-80 leading-snug line-clamp-2">
                      {g.description}
                    </p>
                  </button>
                );
              })}
            </div>

            {errorMsg && <p className="text-xs font-bold text-rose-500">{errorMsg}</p>}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
              {onStartGuestTrial && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.playTap();
                    const guestGrade =
                      selectedGrade ||
                      ((gradeLevelTab === 'sd'
                        ? 'sd-4'
                        : gradeLevelTab === 'smp'
                          ? 'smp-8'
                          : 'sma-10') as GradeTierId);
                    onStartGuestTrial(guestGrade);
                  }}
                  className={`min-h-[48px] rounded-2xl border-2 px-4 py-2.5 font-display text-xs sm:text-sm font-bold transition inline-flex items-center justify-center gap-2 whitespace-nowrap ${
                    previewIsSmp
                      ? 'border-cyan-400/50 bg-slate-900 text-cyan-200 hover:bg-slate-800'
                      : 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                  }`}
                >
                  <Sparkles className="h-4 w-4 text-amber-500 shrink-0" />
                  <span>Coba Gratis Tanpa Daftar (Mode Tamu)</span>
                </button>
              )}

              <button
                type="button"
                disabled={!selectedGrade}
                onClick={() => {
                  if (!selectedGrade) {
                    sfx.playWrong();
                    setErrorMsg('Pilih jenjang dan kelasmu terlebih dahulu.');
                    return;
                  }
                  sfx.playTap();
                  setErrorMsg(null);
                  setSignupStep('account');
                }}
                className={`min-h-[50px] rounded-2xl px-5 py-2.5 font-display text-sm sm:text-base font-bold transition inline-flex items-center justify-center gap-2 shadow-md disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap ${
                  previewIsSmp
                    ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                    : 'bg-[#2787F5] text-white hover:bg-[#1554B8]'
                }`}
              >
                <span>Lanjut Buat Username &amp; PIN</span>
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // ==================== UNREGISTERED VISITOR STEP 2: USERNAME + PIN + AVATAR ====================
  return (
    <section
      id="profil-pemain"
      className={`rounded-3xl border-2 p-5 sm:p-8 shadow-sm space-y-6 scroll-mt-20 transition ${
        isSmp
          ? 'border-cyan-400/60 bg-gradient-to-br from-slate-950 via-slate-900 to-cyan-950 text-white'
          : 'border-sky-200 bg-white text-slate-900'
      }`}
    >
      {/* Post-Logout Helper Banner */}
      {loggedOutStudentName && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-4 py-3 text-xs text-emerald-950 shadow-xs">
          <div className="flex items-start sm:items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <span className="font-extrabold">Berhasil keluar dari akun “{loggedOutStudentName}”. </span>
              <span>
                Masukkan username akun utamamu &amp; PIN di bawah untuk berpindah akun, atau pilih “Daftar Baru” jika ingin membuat akun baru.
              </span>
            </div>
          </div>
          {onDismissLoggedOutNotice && (
            <button
              type="button"
              onClick={() => onDismissLoggedOutNotice()}
              className="self-start sm:self-center rounded-xl border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 shrink-0"
            >
              Tutup
            </button>
          )}
        </div>
      )}

      {/* Top Onboarding Progress Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/40">
        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
          {accountMode === 'login' && !selectedGrade ? (
            <span className="rounded-xl bg-emerald-600 px-3 py-1.5 text-white whitespace-nowrap">
              Masuk Akun Lama (Semua Kelas)
            </span>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  setErrorMsg(null);
                  setSignupStep('grade');
                }}
                className="rounded-xl bg-emerald-500 px-3 py-1.5 text-white hover:brightness-105 transition whitespace-nowrap"
              >
                1. {ACADEMIC_GRADES.find((g) => g.id === selectedGrade)?.shortLabel || 'Kelas 4 SD'} ✓
              </button>
              <span className="opacity-45">→</span>
              <span
                className={`rounded-xl px-3 py-1.5 whitespace-nowrap ${
                  isSmp ? 'bg-cyan-400 text-slate-950' : 'bg-[#2787F5] text-white'
                }`}
              >
                2. Username &amp; PIN
              </span>
              <span className="opacity-45">→</span>
              <span
                className={`rounded-xl px-3 py-1.5 whitespace-nowrap ${
                  isSmp ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-500'
                }`}
              >
                3. Tur Panduan &amp; Misi 1
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            sfx.playTap();
            setErrorMsg(null);
            setAccountMode('register');
            setSignupStep('grade');
          }}
          className={`min-h-[36px] rounded-xl border px-3 py-1 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${
            isSmp
              ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{accountMode === 'login' && !selectedGrade ? 'Pilih Kelas / Buat Akun Baru' : 'Ganti Kelas'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
        <div className="lg:col-span-5 space-y-3">
          <RobloxAvatar3D
            config={starterAvatar}
            emote={emote}
            onEmoteChange={setEmote}
            hideSukmaBranding={isSmp}
            heightClass="h-64 sm:h-72"
            label={
              accountMode === 'login'
                ? nameInput.trim()
                  ? `Masuk Akun · ${nameInput.trim()}`
                  : 'Masuk Kembali ke Akunmu'
                : nameInput.trim()
                  ? `Avatar 3D · ${nameInput.trim()}`
                  : 'Preview Avatar 3D Kamu'
            }
          />
          {accountMode === 'register' && (
            <div
              className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 ${
                isSmp
                  ? 'border-cyan-400/35 bg-slate-900/90 text-slate-200'
                  : 'border-slate-200 bg-[#F4F8FF] text-slate-700'
              }`}
            >
              <span className="text-xs font-semibold">
                {isSmp
                  ? 'Atur Avatar 3D untuk Arena Sains!'
                  : `Atur gaya Avatar 3D awalmu untuk ${BRAND_IDENTITY.name}!`}
              </span>
              <button
                type="button"
                onClick={handleRandomize}
                className="shrink-0 rounded-xl border border-sky-300 bg-white px-3 py-1.5 text-xs font-bold text-[#1554B8] hover:bg-sky-50 whitespace-nowrap"
              >
                Acak Gaya
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1 text-xs font-extrabold ${
                isSmp
                  ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                  : accountMode === 'login'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-sky-200 bg-sky-50 text-[#1554B8]'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>
                {accountMode === 'login'
                  ? `MASUK AKUN UTAMA · ${BRAND_IDENTITY.name}`
                  : `${ACADEMIC_GRADES.find((g) => g.id === selectedGrade)?.shortLabel?.toUpperCase() || 'KELAS 4 SD'} · ${BRAND_IDENTITY.name}`}
              </span>
            </div>

            {/* Mode Switch: Register New vs Returning Account */}
            <div
              className={`inline-flex rounded-xl p-1 ${
                isSmp ? 'bg-slate-800 border border-slate-700' : 'bg-slate-100 border border-slate-200'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  setAccountMode('login');
                  setPendingConfirm(null);
                  setErrorMsg(null);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                  accountMode === 'login'
                    ? isSmp
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-emerald-600 text-white shadow-xs'
                    : isSmp
                      ? 'text-slate-300 hover:text-white'
                      : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                Sudah Punya Akun
              </button>
              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  setAccountMode('register');
                  setPendingConfirm(null);
                  setErrorMsg(null);
                  if (!selectedGrade) {
                    setSignupStep('grade');
                  }
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition whitespace-nowrap ${
                  accountMode === 'register'
                    ? isSmp
                      ? 'bg-cyan-400 text-slate-950'
                      : 'bg-white text-[#1554B8] shadow-xs'
                    : isSmp
                      ? 'text-slate-300 hover:text-white'
                      : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Daftar Baru
              </button>
            </div>
          </div>

          <div className="space-y-1">
            {guestTrialSummary && guestTrialSummary.earnedCoins > 0 && (
              <div className="mb-2 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-950 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-amber-500 shrink-0" />
                <span>
                  Mode Tamu: Kamu sudah mengumpulkan +{guestTrialSummary.earnedCoins} Koin! Buat Username &amp; PIN di bawah untuk menyimpannya permanen.
                </span>
              </div>
            )}
            <h1
              className={`font-display text-2xl sm:text-3xl font-bold leading-tight ${
                isSmp ? 'text-white' : 'text-[#263858]'
              }`}
            >
              {accountMode === 'register'
                ? 'Buat Username & PIN Login Kamu!'
                : 'Masuk Kembali ke Akunmu'}
            </h1>
            <p className={`text-xs sm:text-sm ${isSmp ? 'text-slate-300' : 'text-slate-600'}`}>
              {accountMode === 'register'
                ? 'Masukkan nama panggilan dan buat PIN 4–6 angka pribadi supaya koin, XP, dan badge kamu selalu aman.'
                : 'Ketik username akun utamamu dan PIN login yang pernah kamu buat untuk melanjutkan semua koin & progres belajarmu.'}
            </p>
            {accountMode === 'register' && (
              <p className={`text-xs font-semibold ${isSmp ? 'text-amber-300' : 'text-amber-700'}`}>
                Sudah pernah main sebelumnya? Jangan daftar lagi — klik tombol{' '}
                <button
                  type="button"
                  onClick={() => {
                    sfx.playTap();
                    setAccountMode('login');
                    setPendingConfirm(null);
                    setErrorMsg(null);
                  }}
                  className="underline font-extrabold hover:opacity-80"
                >
                  Sudah Punya Akun
                </button>{' '}
                di atas!
              </p>
            )}
          </div>

          {/* Starter Avatar Customization */}
          {accountMode === 'register' && (
            <div
              className={`rounded-2xl border p-3.5 space-y-2.5 ${
                isSmp ? 'border-slate-700 bg-slate-900/70' : 'border-slate-200 bg-slate-50/80'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span className={`text-xs font-bold mr-1 ${isSmp ? 'text-slate-300' : 'text-slate-600'}`}>
                    Karakter:
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSwitchStarterGender(false)}
                    className={`min-h-[30px] rounded-xl border px-3 py-1 text-xs font-bold transition ${
                      !isFemaleAvatarConfig(starterAvatar)
                        ? 'border-[#2787F5] bg-[#2787F5] text-white shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Putra (Cowok)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchStarterGender(true)}
                    className={`min-h-[30px] rounded-xl border px-3 py-1 text-xs font-bold transition ${
                      isFemaleAvatarConfig(starterAvatar)
                        ? 'border-pink-600 bg-pink-600 text-white shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    Putri (Cewek)
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`text-xs font-bold mr-1 ${isSmp ? 'text-slate-300' : 'text-slate-600'}`}>
                  Warna:
                </span>
                {SKIN_TONE_OPTIONS.map((tone) => (
                  <button
                    key={tone.id}
                    type="button"
                    onClick={() => {
                      sfx.playTap();
                      setStarterAvatar((prev) => ({
                        ...prev,
                        skinTone: withSkinToneGender(tone.id, isFemaleAvatarConfig(prev)),
                      }));
                    }}
                    className={`min-h-[30px] rounded-xl border px-2.5 py-1 text-xs font-bold inline-flex items-center gap-1.5 transition ${
                      stripSkinToneGender(starterAvatar.skinTone) === tone.id
                        ? 'border-[#2787F5] bg-white text-slate-900 ring-2 ring-sky-400/30'
                        : 'border-slate-200 bg-white text-slate-700'
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded-full border border-slate-300"
                      style={{ backgroundColor: tone.hex }}
                    />
                    <span>{tone.label}</span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(
                  [
                    { slot: 'hairOrHat', title: 'Rambut' },
                    { slot: 'face', title: 'Ekspresi Wajah' },
                    { slot: 'shirt', title: 'Baju & Jaket' },
                    { slot: 'pants', title: 'Celana & Rok' },
                  ] as const
                ).map((grp) => {
                  const opts =
                    grp.slot === 'pants'
                      ? getFreePantsOptionsForGrade(selectedGrade).filter(
                          (o) => !o.value.startsWith('pants_sukma_'),
                        )
                      : FREE_AVATAR_OPTIONS[grp.slot];
                  return (
                    <div key={grp.slot} className="space-y-1">
                      <div className={`text-xs font-bold ${isSmp ? 'text-slate-300' : 'text-slate-600'}`}>
                        {grp.title}:
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {opts.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              sfx.playTap();
                              setStarterAvatar((prev) => ({ ...prev, [grp.slot]: opt.value }));
                            }}
                            className={`min-h-[28px] rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                              starterAvatar[grp.slot] === opt.value
                                ? 'border-[#2787F5] bg-[#2787F5] text-white'
                                : 'border-slate-200 bg-white text-slate-700'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmitJoin} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-7 space-y-1">
                <label
                  htmlFor="onboard-username"
                  className={`block text-xs font-bold ${isSmp ? 'text-slate-200' : 'text-slate-700'}`}
                >
                  Username / Nama Panggilan
                </label>
                <input
                  id="onboard-username"
                  type="text"
                  value={nameInput}
                  onChange={(e) => {
                    setNameInput(e.target.value);
                    if (pendingConfirm) setPendingConfirm(null);
                  }}
                  placeholder="Ketik nama panggilanmu..."
                  className="w-full min-h-[50px] rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 text-base font-bold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-[#2787F5] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-5 space-y-1">
                <label
                  htmlFor="onboard-pin"
                  className={`flex items-center gap-1 text-xs font-bold ${
                    isSmp ? 'text-cyan-200' : 'text-[#1554B8]'
                  }`}
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>
                    {accountMode === 'register' ? 'Buat PIN Login (Wajib 4–6 Angka)' : 'PIN Login (4–6 Angka)'}
                  </span>
                </label>
                <input
                  id="onboard-pin"
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={initialPinInput}
                  onChange={(e) => {
                    setInitialPinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                    setErrorMsg(null);
                  }}
                  placeholder="Contoh: 1234"
                  className="w-full min-h-[50px] rounded-2xl border-2 border-slate-200 bg-white px-3.5 py-2.5 font-mono text-base font-bold tracking-widest text-slate-900 placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-[#2787F5] focus:outline-none"
                />
              </div>
            </div>

            {accountMode === 'register' && (
              <div className="space-y-1">
                <label
                  htmlFor="onboard-joincode"
                  className={`block text-xs font-bold ${isSmp ? 'text-slate-300' : 'text-slate-700'}`}
                >
                  Kode Kelas Guru (Opsional · contoh: JOIN-SD4A)
                </label>
                <input
                  id="onboard-joincode"
                  type="text"
                  maxLength={18}
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder="Kosongkan jika belajar mandiri atau isi kode dari guru..."
                  className="w-full min-h-[44px] rounded-2xl border-2 border-slate-200 bg-white px-4 py-2 font-mono text-sm font-bold text-slate-900 placeholder:font-sans placeholder:text-xs placeholder:font-normal placeholder:text-slate-400 focus:border-[#2787F5] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={registering}
              className={`w-full min-h-[52px] rounded-2xl px-6 py-3 font-display text-base font-bold transition inline-flex items-center justify-center gap-2 shadow-md whitespace-nowrap ${
                accountMode === 'login'
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : isSmp
                    ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                    : 'bg-[#2787F5] text-white hover:bg-[#1554B8]'
              }`}
            >
              {accountMode === 'register' ? (
                <UserPlus className="h-5 w-5 shrink-0" />
              ) : (
                <UserCheck className="h-5 w-5 shrink-0" />
              )}
              <span>
                {registering
                  ? 'Memeriksa...'
                  : accountMode === 'register'
                    ? 'Buat Akun & Lanjut Tur Panduan'
                    : 'Masuk ke Akunku'}
              </span>
            </button>

            {errorMsg && <p className="text-xs font-bold text-rose-500">{errorMsg}</p>}
          </form>

          {pendingConfirm && (
            <div className="rounded-2xl border-2 border-[#2787F5] bg-sky-50 text-slate-900 p-4 space-y-3">
              <div className="flex items-center gap-3">
                <RobloxAvatarSnapshot
                  config={resolveStudentAvatar3d({
                    name: pendingConfirm.preview.name,
                    avatar3d: pendingConfirm.preview.avatar3d,
                  })}
                  frame={pendingConfirm.preview.equippedFrame}
                  size="sm"
                  level={pendingConfirm.preview.level}
                  alt={pendingConfirm.preview.name}
                  hideSukmaBranding={isSmpGrade(pendingConfirm.preview.gradeId)}
                />
                <div className="min-w-0 flex-1">
                  <div className="font-display text-base font-bold text-slate-900">
                    Lanjutkan Akun {pendingConfirm.preview.name}?
                  </div>
                  <div className="text-xs font-mono font-bold text-slate-700 tabular-nums">
                    {ACADEMIC_GRADES.find((g) => g.id === pendingConfirm.preview.gradeId)?.label || 'Kelas 4 SD'} · Lv.
                    {pendingConfirm.preview.level} · {pendingConfirm.preview.totalXp} XP ·{' '}
                    {pendingConfirm.preview.coins} Koin ({pendingConfirm.preview.sessionsCount} sesi)
                  </div>
                </div>
              </div>
              {pendingConfirm.recoveryRequired ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 space-y-2.5">
                  <div className="font-bold text-amber-900">
                    Akun ini keluar sebelum sempat membuat PIN Login. Cara masuk kembali:
                  </div>
                  <ol className="list-decimal pl-4 space-y-1 text-[11px] font-medium text-amber-900">
                    <li>
                      Minta <strong>Orang Tua / Admin</strong> membuka <strong>Portal Pantau Ortu</strong> (<span className="font-mono">/pantau</span>), lalu atur <strong>PIN Baru</strong> atau tekan <strong>Salin Tautan Masuk</strong>.
                    </li>
                    <li>
                      Jika Orang Tua/Admin sudah mengatur PIN baru, masukkan PIN tersebut di bawah lalu tekan <strong>Masuk dengan PIN Baru</strong>.
                    </li>
                  </ol>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      value={resumePinInput}
                      onChange={(e) => {
                        setResumePinInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                        setErrorMsg(null);
                      }}
                      placeholder="PIN baru dari Ortu/Admin"
                      className="w-48 min-h-[40px] rounded-xl border border-amber-300 bg-white px-3 py-1.5 font-mono text-xs font-bold tracking-widest text-slate-900 focus:border-[#2787F5] focus:outline-none"
                    />
                    {onOpenParentPortal && (
                      <button
                        type="button"
                        onClick={() => {
                          sfx.playTap();
                          onOpenParentPortal();
                        }}
                        className="min-h-[40px] rounded-xl border border-[#2787F5] bg-white px-3 py-1.5 text-xs font-bold text-[#1554B8] hover:bg-sky-50"
                      >
                        Buka Portal Pantau Ortu
                      </button>
                    )}
                  </div>
                </div>
              ) : pendingConfirm.pinRequired ? (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">
                    Masukkan PIN Login (4–6 digit angka) untuk membuka akun ini:
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={resumePinInput}
                    onChange={(e) => setResumePinInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Ketik PIN 4–6 digit..."
                    className="w-48 min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-mono text-sm font-bold tracking-widest text-slate-900 focus:border-[#2787F5] focus:outline-none"
                  />
                </div>
              ) : null}
              <div className="flex flex-wrap gap-2">
                {(!pendingConfirm.recoveryRequired || resumePinInput.trim().length >= 4) && (
                  <button
                    type="button"
                    disabled={registering}
                    onClick={handleConfirmResume}
                    className="min-h-[42px] rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    {pendingConfirm.recoveryRequired
                      ? 'Masuk dengan PIN Baru'
                      : pendingConfirm.pinRequired
                        ? 'Verifikasi PIN & Lanjutkan'
                        : 'Ya, Lanjutkan Progresku!'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPendingConfirm(null);
                    setResumePinInput('');
                    setErrorMsg(null);
                  }}
                  className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700"
                >
                  Ganti Nama
                </button>
              </div>
            </div>
          )}

          <div
            className={`flex items-start gap-2 rounded-2xl border px-3.5 py-2.5 text-xs ${
              isSmp
                ? 'border-slate-700 bg-slate-900/80 text-slate-300'
                : 'border-slate-200 bg-slate-50 text-slate-600'
            }`}
          >
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-emerald-500" />
            <span>
              <Lock className="inline h-3.5 w-3.5 text-amber-500 mr-1" />
              Setelah masuk, kamu akan mengikuti tur panduan interaktif lalu langsung siap menaklukkan misi pertamamu!
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
