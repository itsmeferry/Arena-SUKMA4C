import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ChevronRight,
  Clock,
  Crown,
  Flame,
  Lock,
  ShieldAlert,
  Sparkles,
  Swords,
  Trophy,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  getCheckinCycleKeyWib,
  getRaidBossSpec,
} from '../data/engagementCatalog';
import type { StudentEngagementState } from '../types/platform';
import type { AnySubjectConfig, QuizQuestion, StudentProfile } from '../types/quiz';
import { apiFetch } from '../utils/apiBase';
import { sfx } from '../utils/sound';

interface LiveRaidModalProps {
  open: boolean;
  onClose: () => void;
  student: StudentProfile;
  schoolName: string;
  subjects: AnySubjectConfig[];
  engagement?: StudentEngagementState | null;
  studentLockToken?: string;
  guestMode?: boolean;
  onRewardCoins?: (coins: number) => void;
  onEngagementUpdated?: (
    engagement: StudentEngagementState,
    updatedStudent?: StudentProfile,
  ) => void;
}

interface RaidLog {
  id: string;
  actor: string;
  damage: number;
  isHeal?: boolean;
  at: string;
}

interface RaidQuestionItem {
  subjectTitle: string;
  difficulty: 'mudah' | 'sedang' | 'sulit';
  prompt: string;
  topic: string;
  hint?: string;
  options: { id: string; text: string }[];
  correctOptionId: string;
}

interface RaidChallengeModifier {
  id: 'blitz_speed' | 'combo_chain' | 'focus_shield';
  label: string;
  description: string;
}

const RAID_CHALLENGES: RaidChallengeModifier[] = [
  {
    id: 'blitz_speed',
    label: 'Tantangan Kilat (<8 dtk)',
    description: 'Jawab benar dalam waktu di bawah 8 detik untuk +10 Bonus Critical Damage!',
  },
  {
    id: 'combo_chain',
    label: 'Rantai Kombo Berapi',
    description: 'Capai Combo 3x atau lebih untuk ledakan ekstra +15 Damage ke Boss!',
  },
  {
    id: 'focus_shield',
    label: 'Perisai Fokus Baja',
    description: 'Pertahankan 2 jawaban benar berturut-turut untuk bonus +8 Damage setiap serangan!',
  },
];

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function normalizeQuestionForRaid(
  subjectTitle: string,
  q: QuizQuestion,
  indexInSubject: number,
  totalInSubject: number,
  rng: () => number,
): RaidQuestionItem | null {
  const ratio = totalInSubject > 0 ? indexInSubject / totalInSubject : 0;
  const difficulty: 'mudah' | 'sedang' | 'sulit' =
    ratio < 0.35 ? 'mudah' : ratio < 0.72 ? 'sedang' : 'sulit';

  if (q.type === 'pilihan_ganda' && q.options && q.options.length >= 2 && q.correctOptionId) {
    return {
      subjectTitle,
      difficulty,
      prompt: q.prompt,
      topic: q.topic,
      hint: q.hint,
      options: seededShuffle(q.options.slice(0, 4), rng),
      correctOptionId: q.correctOptionId,
    };
  }
  if (q.type === 'benar_salah' && typeof q.correctBoolean === 'boolean') {
    const opts = [
      { id: 'TRUE', text: 'Benar' },
      { id: 'FALSE', text: 'Salah' },
    ];
    return {
      subjectTitle,
      difficulty,
      prompt: q.prompt,
      topic: q.topic,
      hint: q.hint,
      options: opts,
      correctOptionId: q.correctBoolean ? 'TRUE' : 'FALSE',
    };
  }
  return null;
}

export function LiveRaidModal({
  open,
  onClose,
  student,
  schoolName,
  subjects,
  engagement,
  studentLockToken,
  guestMode = false,
  onRewardCoins,
  onEngagementUpdated,
}: LiveRaidModalProps) {
  const [bossLevel, setBossLevel] = useState(1);
  const [sessionNonce, setSessionNonce] = useState(1);
  const [localClearedBossLevel, setLocalClearedBossLevel] = useState(0);
  const [bossHp, setBossHp] = useState(120);
  const [qIndex, setQIndex] = useState(0);
  const [combo, setCombo] = useState(0);
  const [logs, setLogs] = useState<RaidLog[]>([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [questionStartedAtMs, setQuestionStartedAtMs] = useState(() => Date.now());
  const [victoryReward, setVictoryReward] = useState<{
    coins: number;
    capped: boolean;
    unlockedNextLevel: number;
    unlockedTitle: boolean;
  } | null>(null);
  const [savingVictory, setSavingVictory] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const victoryRecordedRef = useRef(false);
  const advanceTimerRef = useRef<number | null>(null);

  const highestClearedBoss = Math.max(
    engagement?.highestRaidBossLevel || 0,
    localClearedBossLevel,
  );
  const highestUnlockedBoss = Math.max(1, highestClearedBoss + 1);
  const bossSpec = useMemo(() => getRaidBossSpec(bossLevel), [bossLevel]);
  const maxHp = bossSpec.maxHp;

  const dailyKey = getCheckinCycleKeyWib();
  const sessionChallenge = useMemo<RaidChallengeModifier>(() => {
    const idx = hashSeed(`${dailyKey}:${student.id}:${bossLevel}:${sessionNonce}`) % RAID_CHALLENGES.length;
    return RAID_CHALLENGES[idx];
  }, [dailyKey, student.id, bossLevel, sessionNonce]);

  // Build daily & session-unique randomized question deck scaled by boss difficulty
  const raidQuestions = useMemo<RaidQuestionItem[]>(() => {
    const rng = createRng(
      hashSeed(`raid:${dailyKey}:${student.id}:${bossLevel}:${sessionNonce}`),
    );
    const allNormalized: RaidQuestionItem[] = [];
    for (const s of subjects) {
      const total = s.questions.length;
      for (let i = 0; i < total; i++) {
        const norm = normalizeQuestionForRaid(s.shortTitle, s.questions[i], i, total, rng);
        if (norm) allNormalized.push(norm);
      }
    }

    const easyPool = seededShuffle(
      allNormalized.filter((item) => item.difficulty === 'mudah'),
      rng,
    );
    const mediumPool = seededShuffle(
      allNormalized.filter((item) => item.difficulty === 'sedang'),
      rng,
    );
    const hardPool = seededShuffle(
      allNormalized.filter((item) => item.difficulty === 'sulit'),
      rng,
    );

    let ordered: RaidQuestionItem[] = [];
    if (bossSpec.difficultyLabel === 'Pemula') {
      ordered = [...easyPool, ...mediumPool, ...hardPool];
    } else if (bossSpec.difficultyLabel === 'Menengah') {
      ordered = [...mediumPool, ...hardPool, ...easyPool];
    } else {
      ordered = [...hardPool, ...mediumPool, ...easyPool];
    }

    // Deduplicate prompts & ensure rich multi-question rotation
    const seenPrompt = new Set<string>();
    const unique: RaidQuestionItem[] = [];
    for (const item of ordered) {
      if (seenPrompt.has(item.prompt)) continue;
      seenPrompt.add(item.prompt);
      unique.push(item);
      if (unique.length >= 36) break;
    }
    return unique;
  }, [subjects, dailyKey, student.id, bossLevel, sessionNonce, bossSpec.difficultyLabel]);

  const startBossEncounter = useCallback(
    (targetLevel: number) => {
      if (advanceTimerRef.current) {
        window.clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
      }
      const nextSpec = getRaidBossSpec(targetLevel);
      victoryRecordedRef.current = false;
      setBossLevel(targetLevel);
      setBossHp(nextSpec.maxHp);
      setQIndex(0);
      setCombo(0);
      setLogs([]);
      setFeedback(null);
      setVictoryReward(null);
      setSecondsLeft(nextSpec.questionTimeLimitSec ?? 0);
      setQuestionStartedAtMs(Date.now());
      setSessionNonce((n) => n + 1);
    },
    [],
  );

  // Initialize fresh encounter when modal opens
  useEffect(() => {
    if (!open) return;
    const recommendedStart = Math.min(Math.max(1, (engagement?.highestRaidBossLevel || 0) + 1), 6);
    startBossEncounter(recommendedStart);
    // Intentionally initialize once per open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Live Co-op WebSocket connection
  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    try {
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;
      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => setWsConnected(false);
      ws.onmessage = (ev) => {
        try {
          const data = JSON.parse(String(ev.data)) as {
            type?: string;
            studentName?: string;
            damage?: number;
            at?: string;
          };
          if (data.type === 'raid_hit' && typeof data.damage === 'number') {
            const actor = data.studentName || 'Pejuang';
            if (actor !== student.name && !victoryRecordedRef.current) {
              setBossHp((hp) => Math.max(0, hp - data.damage!));
              setLogs((prev) => [
                {
                  id: `${Date.now()}-${Math.random()}`,
                  actor,
                  damage: data.damage!,
                  at: data.at || '',
                },
                ...prev.slice(0, 5),
              ]);
            }
          }
        } catch {
          // ignore parse error
        }
      };
      return () => {
        ws.close();
        wsRef.current = null;
      };
    } catch {
      setWsConnected(false);
    }
  }, [open, student.name]);

  const handleVictory = useCallback(async () => {
    if (victoryRecordedRef.current) return;
    victoryRecordedRef.current = true;
    setLocalClearedBossLevel((prev) => Math.max(prev, bossLevel));
    confetti({ particleCount: 95, spread: 75, origin: { y: 0.6 } });
    sfx.playVictory();

    if (!guestMode && studentLockToken) {
      setSavingVictory(true);
      try {
        const res = await apiFetch(`/api/students/${encodeURIComponent(student.id)}/raid/complete`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-student-token': studentLockToken,
          },
          body: JSON.stringify({ bossLevel }),
        });
        const json = await res.json().catch(() => null);
        if (res.ok && json?.engagement) {
          onEngagementUpdated?.(json.engagement, json.student);
          setVictoryReward({
            coins: Number(json.awardedCoins) || 0,
            capped: Boolean(json.cappedDaily),
            unlockedNextLevel: bossLevel + 1,
            unlockedTitle: bossLevel >= 3 && !(engagement?.unlockedTitles || []).includes('title_raid_slayer'),
          });
          setSavingVictory(false);
          return;
        }
      } catch {
        // fallback below
      } finally {
        setSavingVictory(false);
      }
    }

    // Fallback or guest mode
    onRewardCoins?.(bossSpec.rewardCoins);
    setVictoryReward({
      coins: bossSpec.rewardCoins,
      capped: false,
      unlockedNextLevel: bossLevel + 1,
      unlockedTitle: false,
    });
  }, [
    bossLevel,
    bossSpec.rewardCoins,
    engagement?.unlockedTitles,
    guestMode,
    onEngagementUpdated,
    onRewardCoins,
    student.id,
    studentLockToken,
  ]);

  const defeated = bossHp <= 0;

  // Trigger victory side effects cleanly whenever Boss HP hits 0 (including co-op assist)
  useEffect(() => {
    if (!open || !defeated) return;
    void handleVictory();
  }, [open, defeated, handleVictory]);

  // Countdown timer per question for Boss Lv.2+
  const activeTimeLimitSec = bossSpec.questionTimeLimitSec ?? 0;
  useEffect(() => {
    if (!open || defeated || activeTimeLimitSec <= 0 || Boolean(feedback)) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          // Timeout: Boss counter-attacks / heals and advances to next question
          sfx.playWrong();
          setCombo(0);
          const healAmt = Math.max(5, Math.round(bossSpec.counterHealOnWrong * 0.75));
          setBossHp((hp) => Math.min(maxHp, hp + healAmt));
          setFeedback({
            ok: false,
            text: `Waktu habis! ${bossSpec.name} memulihkan +${healAmt} HP. Lanjut soal berikutnya!`,
          });
          setLogs((l) => [
            {
              id: `${Date.now()}-heal`,
              actor: bossSpec.name,
              damage: healAmt,
              isHeal: true,
              at: new Date().toISOString(),
            },
            ...l.slice(0, 5),
          ]);
          advanceTimerRef.current = window.setTimeout(() => {
            setQIndex((i) => i + 1);
            setFeedback(null);
            setSecondsLeft(activeTimeLimitSec);
            setQuestionStartedAtMs(Date.now());
          }, 950);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, defeated, activeTimeLimitSec, bossSpec.counterHealOnWrong, bossSpec.name, feedback, maxHp]);

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) {
        window.clearTimeout(advanceTimerRef.current);
      }
    };
  }, []);

  if (!open) return null;

  const current = raidQuestions[qIndex % Math.max(1, raidQuestions.length)];
  const hpPercent = Math.max(0, Math.min(100, Math.round((bossHp / maxHp) * 100)));
  const nextBossSpec = getRaidBossSpec(bossLevel + 1);

  const handleAnswer = (optId: string) => {
    if (!current || defeated || feedback) return;
    sfx.playTap();
    const elapsedSec = Math.max(0, (Date.now() - questionStartedAtMs) / 1000);
    const isCorrect = optId === current.correctOptionId;

    if (isCorrect) {
      const nextCombo = combo + 1;
      sfx.playCorrect(nextCombo);
      setCombo(nextCombo);

      let dmg = 22 + Math.min(18, nextCombo * 4);
      let bonusTag = '';
      if (sessionChallenge.id === 'blitz_speed' && elapsedSec <= 8) {
        dmg += 10;
        bonusTag = ' · Kilat +10!';
      } else if (sessionChallenge.id === 'combo_chain' && nextCombo >= 3) {
        dmg += 15;
        bonusTag = ' · Kombo Api +15!';
      } else if (sessionChallenge.id === 'focus_shield' && nextCombo >= 2) {
        dmg += 8;
        bonusTag = ' · Perisai Fokus +8!';
      }

      const nextHp = Math.max(0, bossHp - dmg);
      setBossHp(nextHp);
      setFeedback({
        ok: true,
        text: `Tepat! Serangan -${dmg} HP (Combo x${nextCombo}${bonusTag})`,
      });
      setLogs((prev) => [
        {
          id: `${Date.now()}-me`,
          actor: `${student.name} (Kamu)`,
          damage: dmg,
          at: new Date().toISOString(),
        },
        ...prev.slice(0, 5),
      ]);

      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'raid_hit',
            schoolId: student.schoolId || 'UMUM-NASIONAL',
            studentName: student.name,
            damage: dmg,
          }),
        );
      }

      if (nextHp > 0) {
        advanceTimerRef.current = window.setTimeout(() => {
          setQIndex((i) => i + 1);
          setFeedback(null);
          setSecondsLeft(activeTimeLimitSec);
          setQuestionStartedAtMs(Date.now());
        }, 720);
      }
    } else {
      sfx.playWrong();
      setCombo(0);
      const heal = bossSpec.counterHealOnWrong;
      if (heal > 0) {
        setBossHp((hp) => Math.min(maxHp, hp + heal));
        setLogs((prev) => [
          {
            id: `${Date.now()}-boss`,
            actor: bossSpec.name,
            damage: heal,
            isHeal: true,
            at: new Date().toISOString(),
          },
          ...prev.slice(0, 5),
        ]);
      }
      setFeedback({
        ok: false,
        text:
          heal > 0
            ? `Meleset! Boss memulihkan +${heal} HP · Petunjuk: ${current.hint || 'Perhatikan kata kunci soal!'}`
            : `Meleset! Petunjuk: ${current.hint || 'Baca kembali inti soalnya ya!'}`,
      });
      advanceTimerRef.current = window.setTimeout(() => {
        setQIndex((i) => i + 1);
        setFeedback(null);
        setSecondsLeft(activeTimeLimitSec);
        setQuestionStartedAtMs(Date.now());
      }, 1250);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
      <div className="my-auto w-full max-w-2xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 px-5 sm:px-6 py-4 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <Swords className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold text-base sm:text-lg leading-tight truncate">
                  Co-Op Arena · Boss Lv.{bossSpec.level}
                </h3>
                <span className="rounded-lg bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold uppercase text-slate-950">
                  {bossSpec.difficultyLabel}
                </span>
              </div>
              <p className="text-xs text-white/85 flex items-center gap-1.5 truncate">
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {schoolName} · {wsConnected ? 'Live Co-op Aktif' : 'Solo Arena'} · Sesi Acak Harian
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 transition shrink-0"
            aria-label="Tutup Raid"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Escalating Boss Selector Tabs */}
        <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-4 sm:px-6 py-2.5 flex items-center gap-1.5 overflow-x-auto">
          {[1, 2, 3, 4, 5, ...(highestUnlockedBoss > 5 ? [highestUnlockedBoss] : [])].map((lvl) => {
            const spec = getRaidBossSpec(lvl);
            const unlocked = lvl <= highestUnlockedBoss;
            const cleared = lvl <= highestClearedBoss;
            const active = lvl === bossLevel;
            return (
              <button
                key={lvl}
                type="button"
                disabled={!unlocked}
                onClick={() => {
                  sfx.playTap();
                  startBossEncounter(lvl);
                }}
                title={unlocked ? `${spec.name} (${spec.difficultyLabel})` : `Kalahkan Boss Lv.${lvl - 1} dulu`}
                className={`min-h-[36px] shrink-0 inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-bold transition whitespace-nowrap ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : unlocked
                      ? cleared
                        ? 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                        : 'border border-slate-200 bg-white text-slate-800 hover:border-indigo-400'
                      : 'border border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                }`}
              >
                {!unlocked ? (
                  <Lock className="h-3 w-3" />
                ) : cleared ? (
                  <Trophy className="h-3 w-3 text-emerald-600" />
                ) : (
                  <Swords className="h-3 w-3" />
                )}
                <span>Boss {lvl}</span>
              </button>
            );
          })}
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          {/* Boss HP + Challenge Card */}
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-sm font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0" />
                  <span className="truncate">{bossSpec.name}</span>
                </span>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                  {bossSpec.subtitle} · Hadiah +{bossSpec.rewardCoins} Koin &amp; +200 XP Mode
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {activeTimeLimitSec > 0 && !defeated && (
                  <span
                    className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-mono font-extrabold tabular-nums ${
                      secondsLeft <= 5
                        ? 'bg-rose-100 text-rose-700 animate-pulse'
                        : 'bg-sky-100 text-sky-800'
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {secondsLeft}d
                  </span>
                )}
                <span className="text-xs font-mono font-bold tabular-nums text-rose-600 dark:text-rose-400">
                  {bossHp} / {maxHp} HP
                </span>
              </div>
            </div>

            <div className="h-3.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-500 to-orange-500 transition-all duration-300"
                style={{ width: `${hpPercent}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 dark:border-indigo-800 dark:bg-indigo-950/60 px-2.5 py-1 font-bold text-indigo-800 dark:text-indigo-200">
                <Zap className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                <span>{sessionChallenge.label}:</span>
                <span className="font-medium">{sessionChallenge.description}</span>
              </span>
              {combo > 1 && (
                <span className="inline-flex items-center gap-1 font-bold text-amber-600 dark:text-amber-400 shrink-0">
                  <Flame className="w-3.5 h-3.5" /> Combo x{combo}
                </span>
              )}
            </div>
          </div>

          {defeated ? (
            <div className="text-center py-5 space-y-4">
              <div className="inline-flex p-4 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600">
                <Sparkles className="w-8 h-8" />
              </div>
              <div className="space-y-1.5">
                <h4 className="text-xl font-extrabold text-slate-900 dark:text-white">
                  {bossSpec.name} (Lv.{bossSpec.level}) Berhasil Ditumbangkan!
                </h4>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {savingVictory
                    ? 'Menyimpan hadiah & membuka Boss berikutnya...'
                    : victoryReward
                      ? victoryReward.capped
                        ? `Boss tumbang! Batas hadiah koin Raid harian (400 Koin) sudah penuh, progres Boss Lv.${bossSpec.level} tetap tercatat.`
                        : `Luar biasa, ${student.name}! Hadiah +${victoryReward.coins} Koin Raid & progres Level sudah masuk.`
                      : `Kerja bagus, ${student.name}!`}
                </p>
                {victoryReward?.unlockedTitle && (
                  <div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-extrabold text-amber-900">
                    <Crown className="h-4 w-4 text-amber-600" />
                    <span>Gelar Baru Terbuka: Penumpas Boss Raid!</span>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 dark:border-indigo-800 dark:bg-indigo-950/40 p-3.5 text-left flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                    Boss Berikutnya Terbuka · Lv.{nextBossSpec.level}
                  </div>
                  <div className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {nextBossSpec.name} ({nextBossSpec.maxHp} HP)
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    Tingkat {nextBossSpec.difficultyLabel.toUpperCase()} · {nextBossSpec.questionTimeLimitSec ? `Timer ${nextBossSpec.questionTimeLimitSec}d` : 'Tanpa Timer'} · Hadiah +{nextBossSpec.rewardCoins} Koin
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sfx.playTap();
                    startBossEncounter(nextBossSpec.level);
                  }}
                  className="min-h-[44px] w-full sm:w-auto px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm transition inline-flex items-center justify-center gap-1.5 shrink-0"
                >
                  <span>Lanjut Boss Lv.{nextBossSpec.level}</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : current ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 truncate max-w-full">
                  {current.subjectTitle} · {current.topic}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold uppercase ${
                      current.difficulty === 'sulit'
                        ? 'bg-rose-100 text-rose-700'
                        : current.difficulty === 'sedang'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {current.difficulty}
                  </span>
                  <span className="text-slate-400 font-mono">
                    Soal {(qIndex % raidQuestions.length) + 1}/{raidQuestions.length}
                  </span>
                </div>
              </div>

              <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 leading-relaxed">
                {current.prompt}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {current.options.map((opt, idx) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={Boolean(feedback)}
                    onClick={() => handleAnswer(opt.id)}
                    className="min-h-[48px] text-left p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-indigo-500 hover:bg-indigo-50/70 dark:hover:bg-indigo-950/40 disabled:opacity-75 transition font-medium text-sm text-slate-800 dark:text-slate-200"
                  >
                    <span className="font-bold text-indigo-600 dark:text-indigo-400 mr-2">
                      {String.fromCharCode(65 + idx)}.
                    </span>
                    {opt.text}
                  </button>
                ))}
              </div>

              {feedback && (
                <div
                  className={`p-3 rounded-xl text-xs font-semibold ${
                    feedback.ok
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                  }`}
                >
                  {feedback.text}
                </div>
              )}
            </div>
          ) : (
            <p className="text-sm text-slate-500 text-center py-6">
              Belum ada soal tersedia untuk jenjang ini.
            </p>
          )}

          {logs.length > 0 && (
            <div className="border-t border-slate-200 dark:border-slate-800 pt-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Log Pertarungan Raid
              </p>
              <div className="flex flex-wrap gap-2">
                {logs.map((log) => (
                  <span
                    key={log.id}
                    className={`text-xs px-2.5 py-1 rounded-full ${
                      log.isHeal
                        ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {log.isHeal ? '🛡️' : '⚔️'} {log.actor}:{' '}
                    <b>{log.isHeal ? `+${log.damage} HP` : `-${log.damage} HP`}</b>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
