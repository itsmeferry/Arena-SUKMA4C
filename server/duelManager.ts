import { randomBytes } from 'node:crypto';
import { WebSocket } from 'ws';
import { getSubjectsForGrade } from '../src/data/subjects';
import type {
  DuelPlayerState,
  DuelQuestionPayload,
  DuelRoomSnapshot,
  DuelRoomSummary,
} from '../src/types/platform';

interface DuelInternalQuestion extends DuelQuestionPayload {
  correctOptionId: string;
}

interface DuelRoomInternal {
  roomCode: string;
  gradeId: string;
  subjectId: string;
  subjectTitle: string;
  hostPlayerId: string;
  status: 'waiting' | 'playing' | 'finished';
  questions: DuelInternalQuestion[];
  currentIndex: number;
  questionStartedAt: number;
  players: Map<
    string,
    DuelPlayerState & {
      ws: WebSocket;
      answeredIndices: Set<number>;
    }
  >;
  winnerNames?: string[];
  rewardedCoinsByPlayerId?: Record<string, number>;
  advanceTimer?: ReturnType<typeof setTimeout>;
  createdAt: number;
}

export interface DuelRewardCallback {
  (playerId: string, won: boolean, coinsAwarded: number, seasonPoints: number): void;
}

function makeRoomCode(): string {
  return randomBytes(3).toString('hex').toUpperCase(); // 6 chars
}

function selectDuelQuestions(gradeId: string, subjectId: string): {
  subjectTitle: string;
  questions: DuelInternalQuestion[];
} {
  const gradeSubjects = getSubjectsForGrade(gradeId);
  const chosen = gradeSubjects.find((s) => s.id === subjectId) || gradeSubjects[0];
  const pool: DuelInternalQuestion[] = [];

  const sourceList = chosen ? [chosen, ...gradeSubjects.filter((s) => s.id !== chosen.id)] : gradeSubjects;
  for (const subj of sourceList) {
    for (const q of subj.questions) {
      if (q.type === 'pilihan_ganda' && q.options && q.options.length >= 2 && q.correctOptionId) {
        pool.push({
          id: q.id,
          prompt: q.prompt,
          topic: q.topic,
          options: q.options.slice(0, 4),
          correctOptionId: q.correctOptionId,
        });
      } else if (q.type === 'benar_salah' && typeof q.correctBoolean === 'boolean') {
        pool.push({
          id: q.id,
          prompt: q.prompt,
          topic: q.topic,
          options: [
            { id: 'TRUE', text: 'Benar' },
            { id: 'FALSE', text: 'Salah' },
          ],
          correctOptionId: q.correctBoolean ? 'TRUE' : 'FALSE',
        });
      }
      if (pool.length >= 16) break;
    }
    if (pool.length >= 16) break;
  }

  // Shuffle deterministically-light
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return {
    subjectTitle: chosen?.shortTitle || chosen?.title || 'Campuran Pintar',
    questions: pool.slice(0, 5),
  };
}

export class DuelRoomManager {
  private rooms = new Map<string, DuelRoomInternal>();
  private socketRoomMap = new Map<WebSocket, { roomCode: string; playerId: string }>();
  private onMatchReward: DuelRewardCallback;

  constructor(onMatchReward: DuelRewardCallback) {
    this.onMatchReward = onMatchReward;
  }

  private toPublicSnapshot(room: DuelRoomInternal): DuelRoomSnapshot {
    const curQ = room.questions[room.currentIndex];
    const safeQuestion: DuelQuestionPayload | undefined =
      room.status === 'playing' && curQ
        ? {
            id: curQ.id,
            prompt: curQ.prompt,
            topic: curQ.topic,
            options: curQ.options,
          }
        : undefined;

    return {
      roomCode: room.roomCode,
      status: room.status,
      gradeId: room.gradeId,
      subjectId: room.subjectId,
      subjectTitle: room.subjectTitle,
      currentIndex: room.currentIndex,
      totalQuestions: room.questions.length,
      questionStartedAt: room.questionStartedAt,
      players: Array.from(room.players.values())
        .map(({ ws: _ws, answeredIndices: _ans, ...p }) => p)
        .sort((a, b) => b.score - a.score || b.correctCount - a.correctCount),
      currentQuestion: safeQuestion,
      winnerNames: room.winnerNames,
      rewardedCoinsByPlayerId: room.rewardedCoinsByPlayerId,
    };
  }

  private listOpenRooms(): DuelRoomSummary[] {
    const list: DuelRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (room.status === 'finished') continue;
      const host = room.players.get(room.hostPlayerId);
      list.push({
        roomCode: room.roomCode,
        hostName: host?.name || 'Host',
        gradeId: room.gradeId,
        subjectId: room.subjectId,
        subjectTitle: room.subjectTitle,
        status: room.status,
        playerCount: room.players.size,
        maxPlayers: 8,
      });
    }
    return list;
  }

  private send(ws: WebSocket, payload: unknown) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  private broadcastRoom(room: DuelRoomInternal) {
    const snapshot = this.toPublicSnapshot(room);
    for (const player of room.players.values()) {
      this.send(player.ws, { type: 'duel:room', room: snapshot });
    }
  }

  private cleanupSocketFromRoom(ws: WebSocket) {
    const binding = this.socketRoomMap.get(ws);
    if (!binding) return;
    this.socketRoomMap.delete(ws);

    const room = this.rooms.get(binding.roomCode);
    if (!room) return;

    const p = room.players.get(binding.playerId);
    if (!p) return;

    if (room.status === 'waiting') {
      room.players.delete(binding.playerId);
      if (room.players.size === 0) {
        if (room.advanceTimer) clearTimeout(room.advanceTimer);
        this.rooms.delete(room.roomCode);
        return;
      }
      if (room.hostPlayerId === binding.playerId) {
        const nextHost = room.players.values().next().value;
        if (nextHost) {
          room.hostPlayerId = nextHost.playerId;
          nextHost.isHost = true;
        }
      }
    } else {
      p.connected = false;
    }

    this.broadcastRoom(room);
  }

  public handleDisconnect(ws: WebSocket) {
    this.cleanupSocketFromRoom(ws);
  }

  private scheduleQuestionTimeout(room: DuelRoomInternal) {
    if (room.advanceTimer) clearTimeout(room.advanceTimer);
    room.advanceTimer = setTimeout(() => {
      this.advanceQuestion(room.roomCode);
    }, 18_000);
  }

  private advanceQuestion(roomCode: string) {
    const room = this.rooms.get(roomCode);
    if (!room || room.status !== 'playing') return;
    if (room.advanceTimer) {
      clearTimeout(room.advanceTimer);
      room.advanceTimer = undefined;
    }

    if (room.currentIndex + 1 < room.questions.length) {
      room.currentIndex += 1;
      room.questionStartedAt = Date.now();
      this.broadcastRoom(room);
      this.scheduleQuestionTimeout(room);
      return;
    }

    // Finish match & settle rewards idempotently
    room.status = 'finished';
    const sorted = Array.from(room.players.values()).sort(
      (a, b) => b.score - a.score || b.correctCount - a.correctCount,
    );
    const topScore = sorted[0]?.score ?? 0;
    const winners = sorted.filter((p) => p.score === topScore && topScore > 0);
    room.winnerNames = winners.length > 0 ? winners.map((w) => w.name) : [];

    const rewards: Record<string, number> = {};
    for (const p of sorted) {
      const isWinner = winners.some((w) => w.playerId === p.playerId);
      const coins = isWinner ? 60 : p.answeredCount > 0 ? 25 : 10;
      const seasonPts = isWinner ? 50 : 30;
      rewards[p.playerId] = coins;
      this.onMatchReward(p.playerId, isWinner, coins, seasonPts);
    }
    room.rewardedCoinsByPlayerId = rewards;
    this.broadcastRoom(room);
  }

  public handleMessage(ws: WebSocket, msg: Record<string, unknown>): boolean {
    const type = typeof msg.type === 'string' ? msg.type : '';
    if (!type.startsWith('duel:')) return false;

    if (type === 'duel:list') {
      this.send(ws, { type: 'duel:rooms', rooms: this.listOpenRooms() });
      return true;
    }

    if (type === 'duel:create') {
      this.cleanupSocketFromRoom(ws);
      const playerId = String(msg.playerId || '').trim().slice(0, 80);
      const playerName = String(msg.playerName || 'Pemain').trim().slice(0, 50) || 'Pemain';
      const gradeId = String(msg.gradeId || 'sd-4').trim().slice(0, 16) || 'sd-4';
      const subjectId = String(msg.subjectId || 'matematika').trim().slice(0, 48);

      if (!playerId) {
        this.send(ws, { type: 'duel:error', error: 'Profil pemain diperlukan untuk membuat ruang Duel.' });
        return true;
      }

      const { subjectTitle, questions } = selectDuelQuestions(gradeId, subjectId);
      if (questions.length === 0) {
        this.send(ws, { type: 'duel:error', error: 'Belum ada bank soal pilihan ganda untuk duel mapel ini.' });
        return true;
      }

      let roomCode = makeRoomCode();
      while (this.rooms.has(roomCode)) roomCode = makeRoomCode();

      const room: DuelRoomInternal = {
        roomCode,
        gradeId,
        subjectId,
        subjectTitle,
        hostPlayerId: playerId,
        status: 'waiting',
        questions,
        currentIndex: 0,
        questionStartedAt: 0,
        players: new Map(),
        createdAt: Date.now(),
      };
      room.players.set(playerId, {
        playerId,
        name: playerName,
        gradeId,
        score: 0,
        correctCount: 0,
        answeredCount: 0,
        isHost: true,
        connected: true,
        ws,
        answeredIndices: new Set(),
      });

      this.rooms.set(roomCode, room);
      this.socketRoomMap.set(ws, { roomCode, playerId });
      this.broadcastRoom(room);
      return true;
    }

    if (type === 'duel:join') {
      this.cleanupSocketFromRoom(ws);
      const roomCode = String(msg.roomCode || '').trim().toUpperCase();
      const playerId = String(msg.playerId || '').trim().slice(0, 80);
      const playerName = String(msg.playerName || 'Pemain').trim().slice(0, 50) || 'Pemain';
      const gradeId = String(msg.gradeId || 'sd-4').trim().slice(0, 16) || 'sd-4';

      const room = this.rooms.get(roomCode);
      if (!room) {
        this.send(ws, { type: 'duel:error', error: `Ruang Duel "${roomCode}" tidak ditemukan.` });
        return true;
      }
      if (room.status === 'finished') {
        this.send(ws, { type: 'duel:error', error: 'Pertandingan pada ruang ini sudah selesai.' });
        return true;
      }

      const existing = room.players.get(playerId);
      if (existing) {
        existing.ws = ws;
        existing.connected = true;
      } else {
        if (room.status !== 'waiting') {
          this.send(ws, { type: 'duel:error', error: 'Pertandingan sedang berjalan dan tidak dapat diikuti terlambat.' });
          return true;
        }
        if (room.players.size >= 8) {
          this.send(ws, { type: 'duel:error', error: 'Ruang Duel sudah penuh (maksimal 8 pemain).' });
          return true;
        }
        room.players.set(playerId, {
          playerId,
          name: playerName,
          gradeId,
          score: 0,
          correctCount: 0,
          answeredCount: 0,
          isHost: false,
          connected: true,
          ws,
          answeredIndices: new Set(),
        });
      }

      this.socketRoomMap.set(ws, { roomCode, playerId });
      this.broadcastRoom(room);
      return true;
    }

    if (type === 'duel:leave') {
      this.cleanupSocketFromRoom(ws);
      return true;
    }

    if (type === 'duel:start') {
      const binding = this.socketRoomMap.get(ws);
      if (!binding) return true;
      const room = this.rooms.get(binding.roomCode);
      if (!room || room.status !== 'waiting') return true;
      if (room.hostPlayerId !== binding.playerId) {
        this.send(ws, { type: 'duel:error', error: 'Hanya pembuat ruang (Host) yang dapat memulai Duel.' });
        return true;
      }
      if (room.players.size < 2) {
        this.send(ws, {
          type: 'duel:error',
          error: 'Minimal 2 pemain bergabung untuk Duel Live, atau gunakan tab Latihan Solo vs Robot!',
        });
        return true;
      }

      room.status = 'playing';
      room.currentIndex = 0;
      room.questionStartedAt = Date.now();
      this.broadcastRoom(room);
      this.scheduleQuestionTimeout(room);
      return true;
    }

    if (type === 'duel:answer') {
      const binding = this.socketRoomMap.get(ws);
      if (!binding) return true;
      const room = this.rooms.get(binding.roomCode);
      if (!room || room.status !== 'playing') return true;

      const player = room.players.get(binding.playerId);
      const qIdx = typeof msg.questionIndex === 'number' ? msg.questionIndex : room.currentIndex;
      if (!player || qIdx !== room.currentIndex || player.answeredIndices.has(qIdx)) {
        return true;
      }

      const curQ = room.questions[room.currentIndex];
      if (!curQ) return true;

      const optionId = String(msg.optionId || '').trim().toUpperCase();
      player.answeredIndices.add(qIdx);
      player.answeredCount += 1;

      const isCorrect = optionId === curQ.correctOptionId.toUpperCase();
      if (isCorrect) {
        const elapsedSec = Math.max(0, (Date.now() - room.questionStartedAt) / 1000);
        const speedBonus = Math.max(0, Math.round(50 - elapsedSec * 3));
        player.score += 100 + speedBonus;
        player.correctCount += 1;
      }

      this.send(ws, {
        type: 'duel:answer_result',
        questionIndex: qIdx,
        correct: isCorrect,
        correctOptionId: curQ.correctOptionId,
      });
      this.broadcastRoom(room);

      const allAnswered = Array.from(room.players.values())
        .filter((p) => p.connected)
        .every((p) => p.answeredIndices.has(room.currentIndex));

      if (allAnswered) {
        setTimeout(() => {
          this.advanceQuestion(room.roomCode);
        }, 1200);
      }
      return true;
    }

    return true;
  }
}
