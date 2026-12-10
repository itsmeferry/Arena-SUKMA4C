import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Compass,
  Copy,
  Crown,
  Flame,
  Gamepad2,
  Play,
  RefreshCw,
  Sparkles,
  Swords,
  Timer,
  Trophy,
  Users,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { getSubjectsForGrade } from '../data/subjects';
import type {
  DuelRoomSnapshot,
  DuelRoomSummary,
  StudentEngagementState,
} from '../types/platform';
import type { AnySubjectConfig, QuizSubjectId, StudentProfile } from '../types/quiz';
import { apiFetch, buildWsUrl } from '../utils/apiBase';

interface MiniGameHubModalProps {
  isOpen: boolean;
  student: StudentProfile;
  studentLockToken?: string;
  gradeId: string;
  nextReadySubject: AnySubjectConfig;
  initialTab?: MiniTab;
  guestMode?: boolean;
  onCoinsAndEngagementUpdated: (payload: {
    student?: StudentProfile;
    engagement?: StudentEngagementState;
    guestCoinsDelta?: number;
    guestScoreDelta?: number;
  }) => void;
  onLaunchSubject: (subjectId: QuizSubjectId) => void;
  onClose: () => void;
}

export type MiniTab = 'speed' | 'match' | 'duel' | 'adventure';

interface QuickFlashQuestion {
  id: string;
  subjectTitle: string;
  prompt: string;
  options: { id: string; text: string }[];
  correctOptionId: string;
}

interface PairCardItem {
  id: string;
  left: string;
  right: string;
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function MiniGameHubModal({
  isOpen,
  student,
  studentLockToken,
  gradeId,
  nextReadySubject,
  initialTab = 'speed',
  guestMode = false,
  onCoinsAndEngagementUpdated,
  onLaunchSubject,
  onClose,
}: MiniGameHubModalProps) {
  const [activeTab, setActiveTab] = useState<MiniTab>(initialTab);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const gradeSubjects = useMemo(() => getSubjectsForGrade(gradeId), [gradeId]);

  const flashPool = useMemo<QuickFlashQuestion[]>(() => {
    const list: QuickFlashQuestion[] = [];
    for (const subj of gradeSubjects) {
      for (const q of subj.questions) {
        if (q.type === 'pilihan_ganda' && q.options && q.options.length >= 2 && q.correctOptionId) {
          list.push({
            id: `${subj.id}-${q.id}`,
            subjectTitle: subj.shortTitle,
            prompt: q.prompt,
            options: q.options.slice(0, 4),
            correctOptionId: q.correctOptionId,
          });
        } else if (q.type === 'benar_salah' && typeof q.correctBoolean === 'boolean') {
          list.push({
            id: `${subj.id}-${q.id}`,
            subjectTitle: subj.shortTitle,
            prompt: q.prompt,
            options: [
              { id: 'TRUE', text: 'Benar' },
              { id: 'FALSE', text: 'Salah' },
            ],
            correctOptionId: q.correctBoolean ? 'TRUE' : 'FALSE',
          });
        }
      }
    }
    return list;
  }, [gradeSubjects]);

  const pairPool = useMemo<PairCardItem[]>(() => {
    const list: PairCardItem[] = [];
    for (const subj of gradeSubjects) {
      for (const k of subj.kisiKisi || []) {
        if (k.topic && k.summary) {
          list.push({
            id: `${subj.id}-${k.code}`,
            left: k.topic.slice(0, 44),
            right: k.summary.slice(0, 68),
          });
        }
      }
      for (const q of subj.questions) {
        if (q.type === 'menjodohkan' && q.pairs) {
          for (const p of q.pairs) {
            list.push({
              id: `${subj.id}-${q.id}-${p.id}`,
              left: p.left.slice(0, 44),
              right: p.right.slice(0, 68),
            });
          }
        }
      }
    }
    return list;
  }, [gradeSubjects]);

  // ==================== 1. TEBAK CEPAT 60s ====================
  const [speedState, setSpeedState] = useState<'idle' | 'playing' | 'done'>('idle');
  const [speedQuestions, setSpeedQuestions] = useState<QuickFlashQuestion[]>([]);
  const [speedIdx, setSpeedIdx] = useState(0);
  const [speedTimeLeft, setSpeedTimeLeft] = useState(60);
  const [speedScore, setSpeedScore] = useState(0);
  const [speedCorrect, setSpeedCorrect] = useState(0);
  const [speedCombo, setSpeedCombo] = useState(0);
  const [speedFeedback, setSpeedFeedback] = useState<'none' | 'ok' | 'bad'>('none');
  const [speedAwardMsg, setSpeedAwardMsg] = useState<string | null>(null);
  const [submittingReward, setSubmittingReward] = useState(false);

  const submitMiniGameReward = useCallback(
    async (gameMode: string, score: number, requestedCoins: number): Promise<string> => {
      if (guestMode) {
        onCoinsAndEngagementUpdated({
          guestCoinsDelta: requestedCoins,
          guestScoreDelta: score,
        });
        return `+${requestedCoins} Koin Tamu sementara (Daftar untuk menyimpan permanen!)`;
      }
      setSubmittingReward(true);
      try {
        const res = await apiFetch('/api/minigames/submit', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(studentLockToken ? { 'x-student-token': studentLockToken } : {}),
          },
          body: JSON.stringify({
            studentId: student.id,
            gameMode,
            score,
            coinsEarned: requestedCoins,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          return data?.error || 'Skor tercatat secara lokal.';
        }
        onCoinsAndEngagementUpdated({
          student: data.student,
          engagement: data.engagement,
        });
        if (data.awardedCoins > 0) {
          return `+${data.awardedCoins} Koin & +${data.seasonPointsAdded || 0} Poin Musim masuk ke akunmu!`;
        }
        return `Batas bonus harian Mini Game (200 Koin/hari) tercapai. Skor terbaik tetap tersimpan (+${data.seasonPointsAdded || 0} Poin Musim)!`;
      } catch {
        return 'Gagal mengirim hadiah ke server, coba lagi nanti.';
      } finally {
        setSubmittingReward(false);
      }
    },
    [guestMode, onCoinsAndEngagementUpdated, student.id, studentLockToken],
  );

  const finishSpeedRun = useCallback(
    async (finalScore: number, correctCount: number) => {
      setSpeedState('done');
      const coinTarget = Math.min(55, Math.max(5, correctCount * 5 + Math.floor(finalScore / 25)));
      const msg = await submitMiniGameReward('speed_run', finalScore, coinTarget);
      setSpeedAwardMsg(msg);
    },
    [submitMiniGameReward],
  );

  useEffect(() => {
    if (!isOpen || activeTab !== 'speed' || speedState !== 'playing') return;
    if (speedTimeLeft <= 0) {
      void finishSpeedRun(speedScore, speedCorrect);
      return;
    }
    const t = window.setTimeout(() => setSpeedTimeLeft((prev) => prev - 1), 1000);
    return () => window.clearTimeout(t);
  }, [activeTab, finishSpeedRun, isOpen, speedCorrect, speedScore, speedState, speedTimeLeft]);

  const startSpeedRun = () => {
    setSpeedQuestions(shuffle(flashPool));
    setSpeedIdx(0);
    setSpeedTimeLeft(60);
    setSpeedScore(0);
    setSpeedCorrect(0);
    setSpeedCombo(0);
    setSpeedFeedback('none');
    setSpeedAwardMsg(null);
    setSpeedState('playing');
  };

  const handleSpeedAnswer = (optionId: string) => {
    if (speedState !== 'playing') return;
    const cur = speedQuestions[speedIdx % Math.max(1, speedQuestions.length)];
    if (!cur) return;
    const isOk = optionId.toUpperCase() === cur.correctOptionId.toUpperCase();
    if (isOk) {
      const nextCombo = speedCombo + 1;
      const pts = 10 + Math.min(20, nextCombo * 2);
      setSpeedCombo(nextCombo);
      setSpeedCorrect((c) => c + 1);
      setSpeedScore((s) => s + pts);
      setSpeedFeedback('ok');
    } else {
      setSpeedCombo(0);
      setSpeedFeedback('bad');
    }
    window.setTimeout(() => {
      setSpeedFeedback('none');
      setSpeedIdx((i) => i + 1);
    }, 240);
  };

  // ==================== 2. COCOK PASANGAN WAKTU ====================
  const [matchState, setMatchState] = useState<'idle' | 'playing' | 'done'>('idle');
  const [matchLefts, setMatchLefts] = useState<{ id: string; text: string }[]>([]);
  const [matchRights, setMatchRights] = useState<{ id: string; text: string }[]>([]);
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [matchMistakes, setMatchMistakes] = useState(0);
  const [matchTimeLeft, setMatchTimeLeft] = useState(45);
  const [matchAwardMsg, setMatchAwardMsg] = useState<string | null>(null);

  const finishMatchGame = useCallback(
    async (clearedCount: number, timeRemaining: number, mistakes: number) => {
      setMatchState('done');
      const totalPairs = Math.max(1, matchLefts.length);
      const speedBonus = clearedCount === totalPairs ? timeRemaining * 2 : 0;
      const computedScore = Math.max(0, clearedCount * 20 + speedBonus - mistakes * 5);
      const coinTarget = Math.min(50, Math.max(5, clearedCount * 7 + (clearedCount === totalPairs ? 15 : 0)));
      const msg = await submitMiniGameReward('pair_match', computedScore, coinTarget);
      setMatchAwardMsg(msg);
    },
    [matchLefts.length, submitMiniGameReward],
  );

  useEffect(() => {
    if (!isOpen || activeTab !== 'match' || matchState !== 'playing') return;
    if (matchTimeLeft <= 0) {
      void finishMatchGame(matchedIds.length, 0, matchMistakes);
      return;
    }
    const t = window.setTimeout(() => setMatchTimeLeft((prev) => prev - 1), 1000);
    return () => window.clearTimeout(t);
  }, [activeTab, finishMatchGame, isOpen, matchMistakes, matchState, matchTimeLeft, matchedIds.length]);

  const startMatchGame = () => {
    const picked = shuffle(pairPool).slice(0, 5);
    setMatchLefts(picked.map((p) => ({ id: p.id, text: p.left })));
    setMatchRights(shuffle(picked.map((p) => ({ id: p.id, text: p.right }))));
    setSelectedLeftId(null);
    setMatchedIds([]);
    setMatchMistakes(0);
    setMatchTimeLeft(45);
    setMatchAwardMsg(null);
    setMatchState('playing');
  };

  const handleSelectRight = (rightId: string) => {
    if (matchState !== 'playing' || !selectedLeftId || matchedIds.includes(rightId)) return;
    if (selectedLeftId === rightId) {
      const nextMatched = [...matchedIds, rightId];
      setMatchedIds(nextMatched);
      setSelectedLeftId(null);
      if (nextMatched.length >= matchLefts.length) {
        void finishMatchGame(nextMatched.length, matchTimeLeft, matchMistakes);
      }
    } else {
      setMatchMistakes((m) => m + 1);
      setSelectedLeftId(null);
    }
  };

  // ==================== 3. DUEL 1V1 & MABAR (WS) + SOLO ROBOT OFFLINE ====================
  const [duelSubMode, setDuelSubMode] = useState<'ws' | 'bot'>('ws');
  const wsRef = useRef<WebSocket | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [openRooms, setOpenRooms] = useState<DuelRoomSummary[]>([]);
  const [activeRoom, setActiveRoom] = useState<DuelRoomSnapshot | null>(null);
  const [duelSubjectId, setDuelSubjectId] = useState<string>(gradeSubjects[0]?.id || 'matematika');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [duelError, setDuelError] = useState<string | null>(null);
  const [duelFeedback, setDuelFeedback] = useState<{
    questionIndex: number;
    correct: boolean;
    correctOptionId: string;
  } | null>(null);
  const [duelSecLeft, setDuelSecLeft] = useState(18);
  const [copiedCode, setCopiedCode] = useState(false);
  const duelCoinSyncedRef = useRef<string | null>(null);

  // Solo vs Robot Offline state
  const [botState, setBotState] = useState<'idle' | 'playing' | 'done'>('idle');
  const [botQuestions, setBotQuestions] = useState<QuickFlashQuestion[]>([]);
  const [botIdx, setBotIdx] = useState(0);
  const [botPlayerScore, setBotPlayerScore] = useState(0);
  const [botRobotScore, setBotRobotScore] = useState(0);
  const [botAwardMsg, setBotAwardMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!gradeSubjects.some((s) => s.id === duelSubjectId) && gradeSubjects[0]) {
      setDuelSubjectId(gradeSubjects[0].id);
    }
  }, [duelSubjectId, gradeSubjects]);

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  useEffect(() => {
    if (!isOpen || activeTab !== 'duel' || duelSubMode !== 'ws' || guestMode) return;
    let active = true;
    const ws = new WebSocket(buildWsUrl('/ws'));
    wsRef.current = ws;

    ws.onopen = () => {
      if (!active) return;
      setWsConnected(true);
      setDuelError(null);
      ws.send(JSON.stringify({ type: 'duel:list' }));
    };

    ws.onmessage = (evt) => {
      if (!active) return;
      try {
        const data = JSON.parse(String(evt.data || '{}'));
        if (data?.type === 'duel:rooms' && Array.isArray(data.rooms)) {
          setOpenRooms(data.rooms);
        } else if (data?.type === 'duel:room' && data.room) {
          setActiveRoom(data.room as DuelRoomSnapshot);
          setDuelError(null);
        } else if (data?.type === 'duel:error') {
          setDuelError(String(data.error || 'Terjadi kendala pada ruang Duel.'));
        } else if (data?.type === 'duel:answer_result') {
          setDuelFeedback({
            questionIndex: Number(data.questionIndex) || 0,
            correct: Boolean(data.correct),
            correctOptionId: String(data.correctOptionId || ''),
          });
        }
      } catch {
        // ignore non-duel frames
      }
    };

    ws.onclose = () => {
      if (!active) return;
      setWsConnected(false);
    };

    return () => {
      active = false;
      try {
        ws.send(JSON.stringify({ type: 'duel:leave' }));
      } catch {
        // ignore
      }
      try {
        ws.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
      setWsConnected(false);
    };
  }, [activeTab, duelSubMode, guestMode, isOpen]);

  // Live per-question countdown for active Duel WS room
  useEffect(() => {
    if (!activeRoom || activeRoom.status !== 'playing' || !activeRoom.questionStartedAt) return;
    const updateTimer = () => {
      const elapsed = Math.floor((Date.now() - (activeRoom.questionStartedAt || Date.now())) / 1000);
      setDuelSecLeft(Math.max(0, 18 - elapsed));
    };
    updateTimer();
    const id = window.setInterval(updateTimer, 400);
    return () => window.clearInterval(id);
  }, [activeRoom]);

  // Clear per-question answer feedback on index change
  useEffect(() => {
    setDuelFeedback(null);
  }, [activeRoom?.currentIndex]);

  // Sync updated coins/engagement once a Duel room finishes
  useEffect(() => {
    if (
      activeRoom?.status === 'finished' &&
      activeRoom.roomCode &&
      duelCoinSyncedRef.current !== activeRoom.roomCode &&
      !guestMode
    ) {
      duelCoinSyncedRef.current = activeRoom.roomCode;
      apiFetch(`/api/students/${encodeURIComponent(student.id)}/engagement`)
        .then((r) => (r.ok ? r.json() : null))
        .then((engJson) => {
          const earned = activeRoom.rewardedCoinsByPlayerId?.[student.id] || 0;
          onCoinsAndEngagementUpdated({
            engagement: engJson?.engagement,
            ...(earned > 0
              ? {
                  student: {
                    ...student,
                    coins: student.coins + earned,
                    totalCoinsEarned: student.totalCoinsEarned + earned,
                  },
                }
              : {}),
          });
        })
        .catch(() => {});
    }
  }, [activeRoom, guestMode, onCoinsAndEngagementUpdated, student]);

  const startBotPractice = () => {
    setBotQuestions(shuffle(flashPool).slice(0, 5));
    setBotIdx(0);
    setBotPlayerScore(0);
    setBotRobotScore(0);
    setBotAwardMsg(null);
    setBotState('playing');
  };

  const handleBotAnswer = async (optId: string) => {
    if (botState !== 'playing') return;
    const q = botQuestions[botIdx];
    if (!q) return;
    const ok = optId.toUpperCase() === q.correctOptionId.toUpperCase();
    const nextPlayer = botPlayerScore + (ok ? 115 : 0);
    const botHits = Math.random() < 0.72;
    const nextBot = botRobotScore + (botHits ? 105 : 0);
    setBotPlayerScore(nextPlayer);
    setBotRobotScore(nextBot);

    if (botIdx + 1 < botQuestions.length) {
      setBotIdx((i) => i + 1);
    } else {
      setBotState('done');
      const won = nextPlayer >= nextBot;
      const coins = won ? 30 : 15;
      const msg = await submitMiniGameReward('solo_bot', nextPlayer, coins);
      setBotAwardMsg(msg);
    }
  };

  if (!isOpen) return null;

  const currentSpeedQ =
    speedQuestions.length > 0 ? speedQuestions[speedIdx % speedQuestions.length] : null;
  const currentBotQ = botQuestions[botIdx] || null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-3 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Arena Mini Game & Duel"
    >
      <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-600 px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur">
              <Gamepad2 className="h-6 w-6 text-amber-300" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold tracking-tight sm:text-xl">
                Arena Mini Game &amp; Duel Live
              </h2>
              <p className="text-xs text-sky-100">
                Mainkan tantangan cepat, kumpulkan poin &amp; bonus koin harian ({student.name})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Mini Game"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white transition hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-100 bg-slate-50/80 px-4 py-2.5">
          {[
            { id: 'speed' as const, label: 'Tebak Cepat 60s', icon: Zap },
            { id: 'match' as const, label: 'Cocok Pasangan', icon: Sparkles },
            { id: 'duel' as const, label: 'Duel 1v1 & Mabar', icon: Swords },
            { id: 'adventure' as const, label: 'Petualangan Mapel', icon: Compass },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                  active
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {/* TAB 1: TEBAK CEPAT 60s */}
          {activeTab === 'speed' && (
            <div className="space-y-4">
              {speedState === 'idle' && (
                <div className="rounded-3xl border border-sky-200 bg-gradient-to-br from-sky-50 to-indigo-50 p-6 text-center">
                  <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-600 text-white shadow-md">
                    <Zap className="h-7 w-7 text-amber-300" />
                  </div>
                  <h3 className="font-display text-xl font-extrabold text-slate-900">
                    Tebak Cepat Kilat 60 Detik
                  </h3>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
                    Jawab soal pilihan ganda &amp; benar-salah sebanyak mungkin dalam 60 detik. Bangun
                    combo beruntun untuk menggandakan skor!
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-xs font-bold text-slate-600">
                    <span className="rounded-lg bg-white px-3 py-1.5 border border-slate-200">
                      Bank Soal Aktif: {flashPool.length} soal
                    </span>
                    <span className="rounded-lg bg-white px-3 py-1.5 border border-slate-200">
                      Hadiah: Hingga +55 Koin/sesi
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={flashPool.length === 0}
                    onClick={startSpeedRun}
                    className="mt-6 inline-flex items-center gap-2 whitespace-nowrap rounded-2xl bg-sky-600 px-6 py-3 text-sm font-extrabold text-white shadow-lg transition hover:bg-sky-700 disabled:opacity-50"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Mulai Tantangan 60 Detik</span>
                  </button>
                </div>
              )}

              {speedState === 'playing' && currentSpeedQ && (
                <div className="space-y-4">
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 text-center">
                      <p className="text-[11px] font-bold text-rose-700">Sisa Waktu</p>
                      <p className="font-mono text-xl font-extrabold tabular-nums text-rose-900">
                        {speedTimeLeft}s
                      </p>
                    </div>
                    <div className="rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-center">
                      <p className="text-[11px] font-bold text-amber-700">Combo</p>
                      <p className="font-mono text-xl font-extrabold tabular-nums text-amber-900">
                        {speedCombo}x
                      </p>
                    </div>
                    <div className="rounded-2xl border border-sky-200 bg-sky-50 px-3 py-2 text-center">
                      <p className="text-[11px] font-bold text-sky-700">Skor Kilat</p>
                      <p className="font-mono text-xl font-extrabold tabular-nums text-sky-900">
                        {speedScore}
                      </p>
                    </div>
                  </div>

                  <div
                    className={`rounded-3xl border-2 p-5 transition ${
                      speedFeedback === 'ok'
                        ? 'border-emerald-400 bg-emerald-50/70'
                        : speedFeedback === 'bad'
                          ? 'border-rose-400 bg-rose-50/70'
                          : 'border-slate-200 bg-white'
                    }`}
                  >
                    <p className="text-xs font-extrabold uppercase tracking-wider text-sky-700">
                      {currentSpeedQ.subjectTitle} · Soal #{speedIdx + 1}
                    </p>
                    <p className="mt-2 text-base font-bold text-slate-900 sm:text-lg">
                      {currentSpeedQ.prompt}
                    </p>

                    <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {currentSpeedQ.options.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSpeedAnswer(opt.id)}
                          className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-left text-sm font-bold text-slate-800 transition hover:border-sky-400 hover:bg-sky-50 active:scale-[0.99]"
                        >
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-sky-600 text-xs font-extrabold text-white">
                            {opt.id}
                          </span>
                          <span className="line-clamp-2">{opt.text}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {speedState === 'done' && (
                <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-6 text-center">
                  <Trophy className="mx-auto h-12 w-12 text-amber-500" />
                  <h3 className="mt-2 font-display text-2xl font-extrabold text-slate-900">
                    Waktu Habis! Skor: {speedScore}
                  </h3>
                  <p className="mt-1 text-sm font-semibold text-slate-600">
                    Total jawaban tepat: <span className="font-extrabold text-emerald-700">{speedCorrect} soal</span>
                  </p>
                  {speedAwardMsg && (
                    <div className="mx-auto mt-3 max-w-md rounded-2xl border border-emerald-200 bg-white px-4 py-2.5 text-xs font-bold text-emerald-800">
                      {submittingReward ? 'Menyimpan hadiah...' : speedAwardMsg}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={startSpeedRun}
                    className="mt-5 inline-flex items-center gap-2 whitespace-nowrap rounded-2xl bg-sky-600 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-sky-700"
                  >
                    <RefreshCw className="h-4 w-4" />
                    <span>Main Lagi</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: COCOK PASANGAN WAKTU */}
          {activeTab === 'match' && (
            <div className="space-y-4">
              {matchState === 'idle' && (
                <div className="rounded-3xl border border-indigo-200 bg-gradient-to-br from-indigo-50 to-sky-50 p-6 text-center">
                  <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md">
                    <Sparkles className="h-7 w-7 text-amber-300" />
                  </div>
                  <h3 className="font-display text-xl font-extrabold text-slate-900">
                    Cocok Pasangan Konsep (Time Attack)
                  </h3>
                  <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
                    Pilih 1 konsep di sisi kiri lalu pasangkan dengan ringkasan tepatnya di sisi kanan
                    dalam waktu 45 detik!
                  </p>
                  <button
                    type="button"
                    disabled={pairPool.length < 3}
                    onClick={startMatchGame}
                    className="mt-5 inline-flex items-center gap-2 whitespace-nowrap rounded-2xl bg-indigo-600 px-6 py-3 text-sm font-extrabold text-white shadow-lg transition hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Mulai Time Attack</span>
                  </button>
                </div>
              )}

              {matchState === 'playing' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-extrabold">
                    <span className="inline-flex items-center gap-1.5 text-rose-700">
                      <Timer className="h-4 w-4" /> Sisa Waktu: <span className="tabular-nums">{matchTimeLeft}s</span>
                    </span>
                    <span className="text-emerald-700">
                      Cocok: {matchedIds.length}/{matchLefts.length}
                    </span>
                    <span className="text-slate-600">Salah: {matchMistakes}</span>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="space-y-2">
                      <p className="text-xs font-extrabold uppercase text-slate-500">1. Pilih Konsep</p>
                      {matchLefts.map((item) => {
                        const isMatched = matchedIds.includes(item.id);
                        const isSel = selectedLeftId === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={isMatched}
                            onClick={() => setSelectedLeftId(item.id)}
                            className={`w-full rounded-2xl border px-4 py-3 text-left text-xs font-bold transition ${
                              isMatched
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 opacity-60'
                                : isSel
                                  ? 'border-indigo-600 bg-indigo-600 text-white shadow-md'
                                  : 'border-slate-200 bg-white text-slate-800 hover:border-indigo-300'
                            }`}
                          >
                            {item.text}
                          </button>
                        );
                      })}
                    </div>
                    <div className="space-y-2">
                      <p className="text-xs font-extrabold uppercase text-slate-500">2. Pasangkan Penjelasan</p>
                      {matchRights.map((item) => {
                        const isMatched = matchedIds.includes(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={isMatched || !selectedLeftId}
                            onClick={() => handleSelectRight(item.id)}
                            className={`w-full rounded-2xl border px-4 py-3 text-left text-xs font-semibold transition ${
                              isMatched
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 opacity-60'
                                : selectedLeftId
                                  ? 'border-sky-300 bg-sky-50/70 text-slate-900 hover:bg-sky-100'
                                  : 'border-slate-200 bg-slate-50 text-slate-500'
                            }`}
                          >
                            {item.text}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {matchState === 'done' && (
                <div className="rounded-3xl border border-indigo-200 bg-indigo-50 p-6 text-center">
                  <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
                  <h3 className="mt-2 font-display text-xl font-extrabold text-slate-900">
                    Selesai! {matchedIds.length}/{matchLefts.length} Pasangan Cocok
                  </h3>
                  {matchAwardMsg && (
                    <div className="mx-auto mt-3 max-w-md rounded-2xl border border-indigo-200 bg-white px-4 py-2.5 text-xs font-bold text-indigo-900">
                      {matchAwardMsg}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={startMatchGame}
                    className="mt-5 inline-flex items-center gap-2 whitespace-nowrap rounded-2xl bg-indigo-600 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-indigo-700"
                  >
                    <RefreshCw className="h-4 w-4" />
                    <span>Main Paket Baru</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: DUEL 1V1 & MABAR (WEBSOCKET) + SOLO ROBOT OFFLINE */}
          {activeTab === 'duel' && (
            <div className="space-y-4">
              {/* Submode Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setDuelSubMode('ws')}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                      duelSubMode === 'ws'
                        ? 'bg-rose-600 text-white shadow-sm'
                        : 'text-slate-600 hover:bg-slate-200/70'
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>Duel Live &amp; Mabar (Online)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDuelSubMode('bot')}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
                      duelSubMode === 'bot'
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'text-slate-600 hover:bg-slate-200/70'
                    }`}
                  >
                    <Bot className="h-3.5 w-3.5" />
                    <span>Latihan Solo vs Robot (Offline)</span>
                  </button>
                </div>

                {duelSubMode === 'ws' && !guestMode && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                      wsConnected
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {wsConnected ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                    {wsConnected ? 'Server Mabar Terhubung' : 'Menghubungkan...'}
                  </span>
                )}
              </div>

              {/* WS Multiplayer Panel */}
              {duelSubMode === 'ws' && (
                <>
                  {guestMode ? (
                    <div className="rounded-3xl border border-amber-200 bg-amber-50 p-6 text-center">
                      <Swords className="mx-auto h-10 w-10 text-amber-600" />
                      <h3 className="mt-2 font-display text-lg font-extrabold text-slate-900">
                        Daftar Profil Permanen untuk Mabar Live
                      </h3>
                      <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
                        Duel Live WebSocket menghubungkanmu dengan teman sekelas secara real-time. Untuk
                        sekarang, kamu tetap bisa menjajal <strong>Latihan Solo vs Robot (Offline)</strong>!
                      </p>
                      <button
                        type="button"
                        onClick={() => setDuelSubMode('bot')}
                        className="mt-4 inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-slate-900 px-4 py-2 text-xs font-extrabold text-white"
                      >
                        <Bot className="h-4 w-4" />
                        <span>Coba Latihan Solo vs Robot</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {duelError && (
                        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700">
                          {duelError}
                        </div>
                      )}

                      {!activeRoom ? (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                          {/* Create Room */}
                          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                            <h4 className="font-display text-sm font-extrabold text-slate-900">
                              Buat Ruang Mabar Baru
                            </h4>
                            <label className="block text-xs font-bold text-slate-600">
                              Pilih Mata Pelajaran:
                              <select
                                value={duelSubjectId}
                                onChange={(e) => setDuelSubjectId(e.target.value)}
                                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900"
                              >
                                {gradeSubjects.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.title}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <button
                              type="button"
                              disabled={!wsConnected}
                              onClick={() =>
                                sendWs({
                                  type: 'duel:create',
                                  playerId: student.id,
                                  playerName: student.name,
                                  gradeId,
                                  subjectId: duelSubjectId,
                                })
                              }
                              className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-rose-700 disabled:opacity-50"
                            >
                              <Swords className="h-4 w-4" />
                              <span>Buat Ruang &amp; Dapatkan Kode</span>
                            </button>
                          </div>

                          {/* Join Room */}
                          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                            <div className="flex items-center justify-between">
                              <h4 className="font-display text-sm font-extrabold text-slate-900">
                                Gabung Pakai Kode Ruang
                              </h4>
                              <button
                                type="button"
                                onClick={() => sendWs({ type: 'duel:list' })}
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-600 hover:underline"
                              >
                                <RefreshCw className="h-3 w-3" /> Segarkan
                              </button>
                            </div>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={joinCodeInput}
                                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                                placeholder="Contoh: A1B2C3"
                                maxLength={8}
                                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs font-extrabold uppercase text-slate-900"
                              />
                              <button
                                type="button"
                                disabled={!wsConnected || joinCodeInput.trim().length < 4}
                                onClick={() =>
                                  sendWs({
                                    type: 'duel:join',
                                    roomCode: joinCodeInput.trim().toUpperCase(),
                                    playerId: student.id,
                                    playerName: student.name,
                                    gradeId,
                                  })
                                }
                                className="whitespace-nowrap rounded-xl bg-sky-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-sky-700 disabled:opacity-50"
                              >
                                Gabung
                              </button>
                            </div>

                            {/* Open rooms list */}
                            <div className="space-y-1.5 pt-1">
                              <p className="text-[11px] font-bold text-slate-500">
                                Ruang Aktif ({openRooms.length}):
                              </p>
                              {openRooms.length === 0 ? (
                                <p className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
                                  Belum ada ruang terbuka. Buat ruang baru dan bagikan kodenya ke
                                  teman!
                                </p>
                              ) : (
                                openRooms.map((r) => (
                                  <div
                                    key={r.roomCode}
                                    className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                                  >
                                    <div>
                                      <p className="font-extrabold text-slate-900">
                                        {r.subjectTitle} · <span className="font-mono">{r.roomCode}</span>
                                      </p>
                                      <p className="text-[11px] text-slate-500">
                                        Host: {r.hostName} · {r.playerCount}/{r.maxPlayers} pemain
                                      </p>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        sendWs({
                                          type: 'duel:join',
                                          roomCode: r.roomCode,
                                          playerId: student.id,
                                          playerName: student.name,
                                          gradeId,
                                        })
                                      }
                                      className="whitespace-nowrap rounded-lg bg-sky-600 px-3 py-1.5 text-[11px] font-extrabold text-white"
                                    >
                                      Masuk
                                    </button>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        </div>
                      ) : (
                        /* Inside an active Duel room */
                        <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-4 sm:p-5">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                            <div>
                              <p className="text-[11px] font-extrabold uppercase text-rose-600">
                                {activeRoom.subjectTitle} · Kode Ruang
                              </p>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-2xl font-extrabold tracking-widest text-slate-900">
                                  {activeRoom.roomCode}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    void navigator.clipboard?.writeText(activeRoom.roomCode);
                                    setCopiedCode(true);
                                    window.setTimeout(() => setCopiedCode(false), 1800);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                                >
                                  <Copy className="h-3 w-3" />
                                  {copiedCode ? 'Tersalin!' : 'Salin'}
                                </button>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                sendWs({ type: 'duel:leave' });
                                setActiveRoom(null);
                              }}
                              className="whitespace-nowrap rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                            >
                              Keluar Ruang
                            </button>
                          </div>

                          {/* WAITING LOBBY */}
                          {activeRoom.status === 'waiting' && (
                            <div className="space-y-4">
                              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                {activeRoom.players.map((p) => (
                                  <div
                                    key={p.playerId}
                                    className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-bold text-slate-900"
                                  >
                                    <p className="truncate">{p.name}</p>
                                    <p className="text-[10px] font-extrabold text-sky-700">
                                      {p.isHost ? 'Host Ruang' : 'Siap Bertanding'}
                                    </p>
                                  </div>
                                ))}
                              </div>
                              {activeRoom.players.find((p) => p.playerId === student.id)?.isHost ? (
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <p className="text-xs text-slate-600">
                                    Bagikan kode <span className="font-mono font-extrabold">{activeRoom.roomCode}</span> ke teman sekelas (minimal 2 pemain).
                                  </p>
                                  <button
                                    type="button"
                                    disabled={activeRoom.players.length < 2}
                                    onClick={() => sendWs({ type: 'duel:start' })}
                                    className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-extrabold text-white shadow hover:bg-rose-700 disabled:opacity-50"
                                  >
                                    <Play className="h-4 w-4 fill-current" />
                                    <span>Mulai Duel Sekarang</span>
                                  </button>
                                </div>
                              ) : (
                                <p className="text-xs font-bold text-slate-600">
                                  Menunggu Host memulai pertandingan...
                                </p>
                              )}
                            </div>
                          )}

                          {/* PLAYING */}
                          {activeRoom.status === 'playing' && activeRoom.currentQuestion && (
                            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                              <div className="space-y-3 lg:col-span-2">
                                <div className="flex items-center justify-between text-xs font-extrabold">
                                  <span className="text-sky-700">
                                    Soal {activeRoom.currentIndex + 1}/{activeRoom.totalQuestions} ·{' '}
                                    {activeRoom.currentQuestion.topic}
                                  </span>
                                  <span className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2.5 py-1 text-rose-800 tabular-nums">
                                    <Timer className="h-3.5 w-3.5" /> {duelSecLeft}s
                                  </span>
                                </div>
                                <p className="text-base font-bold text-slate-900">
                                  {activeRoom.currentQuestion.prompt}
                                </p>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                  {activeRoom.currentQuestion.options.map((opt) => {
                                    const answeredThis =
                                      duelFeedback?.questionIndex === activeRoom.currentIndex;
                                    const isCorrectOpt =
                                      answeredThis &&
                                      duelFeedback.correctOptionId.toUpperCase() ===
                                        opt.id.toUpperCase();
                                    return (
                                      <button
                                        key={opt.id}
                                        type="button"
                                        disabled={answeredThis}
                                        onClick={() =>
                                          sendWs({
                                            type: 'duel:answer',
                                            questionIndex: activeRoom.currentIndex,
                                            optionId: opt.id,
                                          })
                                        }
                                        className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs font-bold transition ${
                                          isCorrectOpt
                                            ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                                            : answeredThis
                                              ? 'border-slate-200 bg-slate-50 text-slate-500'
                                              : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-rose-400 hover:bg-rose-50'
                                        }`}
                                      >
                                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-800 text-[11px] font-extrabold text-white">
                                          {opt.id}
                                        </span>
                                        <span>{opt.text}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                                {duelFeedback?.questionIndex === activeRoom.currentIndex && (
                                  <p
                                    className={`text-xs font-extrabold ${
                                      duelFeedback.correct ? 'text-emerald-700' : 'text-rose-700'
                                    }`}
                                  >
                                    {duelFeedback.correct
                                      ? 'Tepat! Bonus kecepatan ditambahkan. Menunggu pemain lain...'
                                      : `Kurang tepat (Kunci: ${duelFeedback.correctOptionId}). Menunggu soal berikutnya...`}
                                  </p>
                                )}
                              </div>

                              {/* Live Scoreboard */}
                              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                                <p className="text-[11px] font-extrabold uppercase text-slate-500">
                                  Papan Skor Live
                                </p>
                                {activeRoom.players.map((p, idx) => (
                                  <div
                                    key={p.playerId}
                                    className="flex items-center justify-between rounded-xl bg-white px-2.5 py-2 text-xs font-bold shadow-xs"
                                  >
                                    <span className="truncate">
                                      #{idx + 1} {p.name}
                                    </span>
                                    <span className="font-mono font-extrabold tabular-nums text-sky-700">
                                      {p.score}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* FINISHED */}
                          {activeRoom.status === 'finished' && (
                            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-center space-y-3">
                              <Crown className="mx-auto h-10 w-10 text-amber-500" />
                              <h4 className="font-display text-lg font-extrabold text-slate-900">
                                {activeRoom.winnerNames && activeRoom.winnerNames.length > 0
                                  ? `Pemenang: ${activeRoom.winnerNames.join(' & ')}!`
                                  : 'Pertandingan Selesai!'}
                              </h4>
                              <div className="mx-auto max-w-md space-y-1.5">
                                {activeRoom.players.map((p, idx) => (
                                  <div
                                    key={p.playerId}
                                    className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs font-bold"
                                  >
                                    <span>
                                      #{idx + 1} {p.name} ({p.correctCount} benar)
                                    </span>
                                    <span className="font-mono text-emerald-700">
                                      {p.score} pts · +{activeRoom.rewardedCoinsByPlayerId?.[p.playerId] || 0} Koin
                                    </span>
                                  </div>
                                ))}
                              </div>
                              <button
                                type="button"
                                onClick={() => setActiveRoom(null)}
                                className="mt-2 inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-sky-600 px-4 py-2 text-xs font-extrabold text-white"
                              >
                                Kembali ke Lobi Duel
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* OFFLINE SOLO VS ROBOT PRACTICE */}
              {duelSubMode === 'bot' && (
                <div className="rounded-3xl border border-slate-200 bg-white p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-extrabold text-slate-700">
                      <Bot className="h-3.5 w-3.5 text-sky-600" /> MODE LATIHAN OFFLINE · BOT KIKO
                    </span>
                    {botState === 'playing' && (
                      <span className="text-xs font-extrabold text-slate-600">
                        Ronde {botIdx + 1}/{botQuestions.length}
                      </span>
                    )}
                  </div>

                  {botState === 'idle' && (
                    <div className="text-center py-4">
                      <h3 className="font-display text-lg font-extrabold text-slate-900">
                        Latihan Duel Solo vs Robot Kiko
                      </h3>
                      <p className="mx-auto mt-1 max-w-md text-xs text-slate-600">
                        Simulasi duel 5 ronde untuk pemanasan sebelum bertanding melawan teman di Duel
                        Live.
                      </p>
                      <button
                        type="button"
                        disabled={flashPool.length === 0}
                        onClick={startBotPractice}
                        className="mt-4 inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-extrabold text-white hover:bg-slate-800"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        <span>Mulai Latihan vs Robot</span>
                      </button>
                    </div>
                  )}

                  {botState === 'playing' && currentBotQ && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-3 text-center">
                        <div className="rounded-xl border border-sky-200 bg-sky-50 p-2.5">
                          <p className="text-[11px] font-bold text-sky-700">{student.name}</p>
                          <p className="font-mono text-lg font-extrabold text-sky-900">
                            {botPlayerScore}
                          </p>
                        </div>
                        <div className="rounded-xl border border-slate-200 bg-slate-100 p-2.5">
                          <p className="text-[11px] font-bold text-slate-600">Robot Kiko (Bot)</p>
                          <p className="font-mono text-lg font-extrabold text-slate-800">
                            {botRobotScore}
                          </p>
                        </div>
                      </div>
                      <p className="text-sm font-bold text-slate-900">{currentBotQ.prompt}</p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {currentBotQ.options.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => void handleBotAnswer(opt.id)}
                            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left text-xs font-bold text-slate-800 hover:border-sky-400 hover:bg-sky-50"
                          >
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-900 text-[11px] font-extrabold text-white">
                              {opt.id}
                            </span>
                            <span>{opt.text}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {botState === 'done' && (
                    <div className="text-center space-y-3 py-3">
                      <Flame className="mx-auto h-10 w-10 text-amber-500" />
                      <h4 className="font-display text-lg font-extrabold text-slate-900">
                        {botPlayerScore >= botRobotScore
                          ? 'Menang dari Robot Kiko!'
                          : 'Robot Kiko Lebih Cepat Kali Ini!'}
                      </h4>
                      <p className="text-xs font-bold text-slate-600">
                        Skormu: {botPlayerScore} vs Robot Kiko: {botRobotScore}
                      </p>
                      {botAwardMsg && (
                        <div className="mx-auto max-w-md rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
                          {botAwardMsg}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={startBotPractice}
                        className="inline-flex items-center gap-2 whitespace-nowrap rounded-xl bg-slate-900 px-4 py-2 text-xs font-extrabold text-white"
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> Latihan Lagi
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: PETUALANGAN MAPEL */}
          {activeTab === 'adventure' && (
            <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50 p-6 text-center space-y-3">
              <Compass className="mx-auto h-12 w-12 text-emerald-600" />
              <h3 className="font-display text-xl font-extrabold text-slate-900">
                Petualangan Kuis Mapel Berikutnya
              </h3>
              <p className="mx-auto max-w-md text-sm text-slate-600">
                Lanjutkan perjalananmu menaklukkan modul utama{' '}
                <strong className="text-emerald-800">{nextReadySubject.title}</strong> untuk meraih XP,
                lencana, dan koin maksimal!
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLaunchSubject(nextReadySubject.id);
                }}
                className="inline-flex items-center gap-2 whitespace-nowrap rounded-2xl bg-emerald-600 px-6 py-3 text-sm font-extrabold text-white shadow-lg hover:bg-emerald-700"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Masuki {nextReadySubject.shortTitle}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
