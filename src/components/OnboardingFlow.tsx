import { useState } from 'react';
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
import { BRAND_IDENTITY } from '../data/worldConfig';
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
  onCompleteTopic?: (topicId: string) => Promise<void> | void;
  onAddStudent: (
    name: string,
    avatar3d?: Avatar3DConfig,
    confirmSync?: boolean,
    gradeId?: GradeTierId,
    options?: { recoveryPin?: string; initialRecoveryPin?: string },
  ) => Promise<AddStudentResult>;
  onStartFirstMission: () => void;
  onOpenInteractiveTour?: () => void;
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
  onCompleteTopic,
  onAddStudent,
  onStartFirstMission,
  onOpenInteractiveTour,
}: OnboardingFlowProps) {
  // Mandatory sequential onboarding for new/returning visitors:
  // Step 1 ('grade') -> Step 2 ('account': Username + PIN + Starter Avatar)
  const [signupStep, setSignupStep] = useState<'grade' | 'account'>('grade');
  const [accountMode, setAccountMode] = useState<'register' | 'login'>('register');
  const [selectedGrade, setSelectedGrade] = useState<GradeTierId | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [starterAvatar, setStarterAvatar] = useState<Avatar3DConfig>({
    ...DEFAULT_AVATAR_3D,
  });
  const [emote, setEmote] = useState<AvatarEmote>('wave');
  const [registering, setRegistering] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [initialPinInput, setInitialPinInput] = useState('');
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
          badge: 'Fitur 2 · SUKMA World & Academy',
          title: 'Peta Dunia 3D & Materi Kilat',
          summary:
            'Klik "Jelajahi" untuk berkeliling 6 Pulau SUKMA World 3D, atau buka "Belajar" (Academy) untuk membaca materi +50 XP!',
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
    if (!selectedGrade) {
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

    const res = await onAddStudent(
      cleaned,
      starterAvatar,
      accountMode === 'login' && Boolean(cleanPin),
      selectedGrade,
      accountMode === 'login'
        ? { ...(cleanPin ? { recoveryPin: cleanPin } : {}) }
        : { initialRecoveryPin: cleanPin },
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
    if (pendingConfirm.recoveryRequired) {
      setErrorMsg(
        'Akun ini terkunci dan belum memiliki PIN Pemulihan. Minta tautan pemulihan atau atur PIN lewat Portal Orang Tua/Admin.',
      );
      return;
    }
    const cleanResumePin = resumePinInput.trim();
    if (pendingConfirm.pinRequired && !/^\d{4,6}$/.test(cleanResumePin)) {
      sfx.playWrong();
      setErrorMsg('Masukkan PIN Login 4–6 digit angka untuk melanjutkan akun ini.');
      return;
    }
    const resolvedGrade: GradeTierId =
      pendingConfirm.preview.gradeId === 'smp-8'
        ? 'smp-8'
        : pendingConfirm.preview.gradeId === 'sd-4'
          ? 'sd-4'
          : selectedGrade || 'sd-4';

    setRegistering(true);
    setErrorMsg(null);
    const res = await onAddStudent(pendingConfirm.name, starterAvatar, true, resolvedGrade, {
      ...(cleanResumePin ? { recoveryPin: cleanResumePin } : {}),
    });
    setRegistering(false);
    if (res.student) {
      sfx.playVictory();
      setPendingConfirm(null);
      setNameInput('');
      setInitialPinInput('');
      setResumePinInput('');
      setGuideStep(2);
    } else {
      sfx.playWrong();
      if (res.pinInvalid || res.pinRequired) {
        setPendingConfirm((prev) => (prev ? { ...prev, pinRequired: true } : prev));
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
  if (signupStep === 'grade' || !selectedGrade) {
    const previewIsSmp = selectedGrade === 'smp-8';
    return (
      <section
        id="profil-pemain"
        className={`rounded-3xl border-2 p-5 sm:p-8 shadow-sm space-y-6 scroll-mt-20 transition ${
          previewIsSmp
            ? 'border-cyan-400/60 bg-gradient-to-br from-slate-950 via-slate-900 to-cyan-950 text-white'
            : 'border-sky-200 bg-white text-slate-900'
        }`}
      >
        {/* Top Onboarding Progress Bar */}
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

          <span className="text-xs font-bold text-amber-600">
            Langkah Wajib Pertama
          </span>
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
                selectedGrade === 'smp-8'
                  ? 'Calon Juara Sains Kelas 8 SMP'
                  : selectedGrade === 'sd-4'
                    ? 'Calon Petualang Kelas 4 SD'
                    : 'Pilih Kelasmu Terlebih Dahulu'
              }
            />
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-1.5">
              <div
                className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1 text-xs font-extrabold ${
                  previewIsSmp
                    ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                    : 'border-sky-200 bg-sky-50 text-[#1554B8]'
                }`}
              >
                <GraduationCap className="h-3.5 w-3.5" />
                <span>LANGKAH 1 · TENTUKAN JENJANG BELAJARMU</span>
              </div>
              <h1
                className={`font-display text-2xl sm:text-4xl font-bold leading-tight ${
                  previewIsSmp ? 'text-white' : 'text-[#263858]'
                }`}
              >
                Kamu Sekarang Kelas Berapa?
              </h1>
              <p className={`text-sm leading-relaxed ${previewIsSmp ? 'text-slate-300' : 'text-slate-600'}`}>
                Pilih jenjang kelasmu terlebih dahulu sebelum membuat username dan PIN. Soal, materi Academy, dan arena 3D akan langsung disesuaikan dengan kelasmu!
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  setSelectedGrade('sd-4');
                  setErrorMsg(null);
                }}
                className={`rounded-3xl border-2 p-4 text-left transition space-y-2 ${
                  selectedGrade === 'sd-4'
                    ? 'border-[#2787F5] bg-sky-50 text-slate-900 ring-4 ring-sky-400/25 shadow-sm'
                    : previewIsSmp
                      ? 'border-slate-700 bg-slate-900/75 text-slate-200 hover:border-sky-400/60'
                      : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-sky-300 hover:bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#2787F5] text-white font-display font-extrabold text-sm">
                    SD 4
                  </span>
                  {selectedGrade === 'sd-4' && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
                      <CheckCircle2 className="h-3 w-3" />
                      Dipilih
                    </span>
                  )}
                </div>
                <div>
                  <div className="font-display text-lg font-bold">Kelas 4 SD</div>
                  <p className="text-xs opacity-80 leading-relaxed mt-0.5">
                    14 Mapel Lengkap, SUKMA World 6 Pulau, Event Minggu Berkah Koin &amp; Misi Jum’at.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  sfx.playTap();
                  setSelectedGrade('smp-8');
                  setErrorMsg(null);
                }}
                className={`rounded-3xl border-2 p-4 text-left transition space-y-2 ${
                  selectedGrade === 'smp-8'
                    ? 'border-cyan-400 bg-cyan-950 text-white ring-4 ring-cyan-400/30 shadow-sm'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-cyan-400'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-cyan-500 text-slate-950 font-display font-extrabold text-xs">
                    SMP 8
                  </span>
                  {selectedGrade === 'smp-8' && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-cyan-400 px-2 py-0.5 text-[11px] font-bold text-slate-950">
                      <CheckCircle2 className="h-3 w-3" />
                      Dipilih
                    </span>
                  )}
                </div>
                <div>
                  <div
                    className={`font-display text-lg font-bold ${
                      selectedGrade === 'smp-8' ? 'text-cyan-300' : 'text-slate-900'
                    }`}
                  >
                    Kelas 8 SMP
                  </div>
                  <p className="text-xs opacity-85 leading-relaxed mt-0.5">
                    4 Modul OSN IPA SMP + Pop-up Video Pembahasan Animasi 3D di setiap soal!
                  </p>
                </div>
              </button>
            </div>

            {errorMsg && <p className="text-xs font-bold text-rose-500">{errorMsg}</p>}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <p className={`text-xs ${previewIsSmp ? 'text-slate-300' : 'text-slate-500'}`}>
                Jenjang akan terkunci otomatis setelah profil dibuat agar progres belajarmu rapi.
              </p>
              <button
                type="button"
                disabled={!selectedGrade}
                onClick={() => {
                  if (!selectedGrade) {
                    sfx.playWrong();
                    setErrorMsg('Pilih Kelas 4 SD atau Kelas 8 SMP terlebih dahulu.');
                    return;
                  }
                  sfx.playTap();
                  setErrorMsg(null);
                  setSignupStep('account');
                }}
                className={`min-h-[52px] rounded-2xl px-6 py-3 font-display text-base font-bold transition inline-flex items-center justify-center gap-2 shadow-md disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap ${
                  previewIsSmp
                    ? 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
                    : 'bg-[#2787F5] text-white hover:bg-[#1554B8]'
                }`}
              >
                <span>Lanjut Buat Username &amp; PIN</span>
                <ArrowRight className="h-5 w-5 shrink-0" />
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
      {/* Top Onboarding Progress Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/40">
        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
          <button
            type="button"
            onClick={() => {
              sfx.playTap();
              setErrorMsg(null);
              setSignupStep('grade');
            }}
            className="rounded-xl bg-emerald-500 px-3 py-1.5 text-white hover:brightness-105 transition whitespace-nowrap"
          >
            1. {isSmp ? 'Kelas 8 SMP ✓' : 'Kelas 4 SD ✓'}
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
        </div>

        <button
          type="button"
          onClick={() => {
            sfx.playTap();
            setErrorMsg(null);
            setSignupStep('grade');
          }}
          className={`min-h-[36px] rounded-xl border px-3 py-1 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${
            isSmp
              ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
          }`}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Ganti Kelas</span>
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
            label={nameInput.trim() ? `Avatar 3D · ${nameInput.trim()}` : 'Preview Avatar 3D Kamu'}
          />
          <div
            className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 ${
              isSmp
                ? 'border-cyan-400/35 bg-slate-900/90 text-slate-200'
                : 'border-slate-200 bg-[#F4F8FF] text-slate-700'
            }`}
          >
            <span className="text-xs font-semibold">
              {isSmp
                ? 'Atur Avatar 3D untuk Arena Sains Kelas 8!'
                : 'Atur gaya Avatar 3D awalmu untuk SUKMA World!'}
            </span>
            <button
              type="button"
              onClick={handleRandomize}
              className="shrink-0 rounded-xl border border-sky-300 bg-white px-3 py-1.5 text-xs font-bold text-[#1554B8] hover:bg-sky-50 whitespace-nowrap"
            >
              Acak Gaya
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1 text-xs font-extrabold ${
                isSmp
                  ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-200'
                  : 'border-sky-200 bg-sky-50 text-[#1554B8]'
              }`}
            >
              <Compass className="h-3.5 w-3.5" />
              <span>
                {isSmp
                  ? 'KELAS 8 SMP · OLIMPIADE SAINS'
                  : `KELAS 4 SD · ${BRAND_IDENTITY.name}`}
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
                  setAccountMode('register');
                  setPendingConfirm(null);
                  setErrorMsg(null);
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
                      ? 'bg-cyan-400 text-slate-950'
                      : 'bg-white text-[#1554B8] shadow-xs'
                    : isSmp
                      ? 'text-slate-300 hover:text-white'
                      : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sudah Punya Akun
              </button>
            </div>
          </div>

          <div className="space-y-1">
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
                : 'Ketik username dan PIN login yang sudah kamu buat untuk melanjutkan progres belajarmu.'}
            </p>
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

            <button
              type="submit"
              disabled={registering}
              className={`w-full min-h-[52px] rounded-2xl px-6 py-3 font-display text-base font-bold transition inline-flex items-center justify-center gap-2 shadow-md whitespace-nowrap ${
                isSmp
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
                    {isSmpGrade(pendingConfirm.preview.gradeId) ? 'Kelas 8 SMP' : 'Kelas 4 SD'} · Lv.
                    {pendingConfirm.preview.level} · {pendingConfirm.preview.totalXp} XP ·{' '}
                    {pendingConfirm.preview.coins} Koin ({pendingConfirm.preview.sessionsCount} sesi)
                  </div>
                </div>
              </div>
              {pendingConfirm.recoveryRequired ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                  Akun ini terkunci di perangkat awal dan belum memiliki PIN Login. Minta tautan masuk atau atur PIN lewat Portal Orang Tua/Admin.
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
                {!pendingConfirm.recoveryRequired && (
                  <button
                    type="button"
                    disabled={registering}
                    onClick={handleConfirmResume}
                    className="min-h-[42px] rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    {pendingConfirm.pinRequired ? 'Verifikasi PIN & Lanjutkan' : 'Ya, Lanjutkan Progresku!'}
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
