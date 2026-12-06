import { useCallback, useEffect, useRef, useState } from 'react';
import type { LiveActivityEvent } from '../types/quiz';
import { apiFetch, buildWsUrl } from '../utils/apiBase';
import { isDeveloperStudent } from '../utils/developer';

export interface FloatingLiveCard {
  instanceId: string;
  event: LiveActivityEvent;
  lane: 0 | 1;
  durationSec: number;
}

const MAX_CONCURRENT_CARDS = 2;
const SEEN_LIVE_STORAGE_KEY = 'arena_sukma_seen_live_events_v1';
const MAX_PERSISTED_SEEN = 200;

interface PersistedSeenLiveState {
  ids: string[];
  sigs: string[];
}

function loadPersistedSeenLiveState(): { ids: Set<string>; sigs: Set<string> } {
  if (typeof window === 'undefined') {
    return { ids: new Set(), sigs: new Set() };
  }
  try {
    const raw = localStorage.getItem(SEEN_LIVE_STORAGE_KEY);
    if (!raw) return { ids: new Set(), sigs: new Set() };
    const parsed = JSON.parse(raw) as Partial<PersistedSeenLiveState>;
    return {
      ids: new Set(Array.isArray(parsed.ids) ? parsed.ids.map(String) : []),
      sigs: new Set(Array.isArray(parsed.sigs) ? parsed.sigs.map(String) : []),
    };
  } catch {
    return { ids: new Set(), sigs: new Set() };
  }
}

function savePersistedSeenLiveState(ids: Set<string>, sigs: Set<string>) {
  if (typeof window === 'undefined') return;
  try {
    const payload: PersistedSeenLiveState = {
      ids: Array.from(ids).slice(-MAX_PERSISTED_SEEN),
      sigs: Array.from(sigs).slice(-MAX_PERSISTED_SEEN),
    };
    localStorage.setItem(SEEN_LIVE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getActivityDedupeKey(ev: LiveActivityEvent): string {
  const who = (ev.studentName || '').trim().toLowerCase();
  const msg = (ev.message || '').trim().toLowerCase();
  return `${who}::${ev.type}::${msg}`;
}

export function useLiveActivityTicker() {
  const [floatingCards, setFloatingCards] = useState<FloatingLiveCard[]>([]);
  const [connected, setConnected] = useState(false);

  const initialSeen = loadPersistedSeenLiveState();
  const shownIdsRef = useRef<Set<string>>(initialSeen.ids);
  const shownSignaturesRef = useRef<Set<string>>(initialSeen.sigs);
  const sessionSignaturesRef = useRef<Set<string>>(new Set());
  const queueRef = useRef<LiveActivityEvent[]>([]);
  const activeCountRef = useRef(0);
  const nextLaneRef = useRef<0 | 1>(0);
  const pumpTimerRef = useRef<number | null>(null);

  activeCountRef.current = floatingCards.length;

  const dismissCard = useCallback((instanceId: string) => {
    setFloatingCards((prev) => prev.filter((c) => c.instanceId !== instanceId));
  }, []);

  useEffect(() => {
    let active = true;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let attempt = 0;

    const schedulePump = (delayMs: number) => {
      if (!active || pumpTimerRef.current !== null) return;
      pumpTimerRef.current = window.setTimeout(() => {
        pumpTimerRef.current = null;
        if (!active) return;

        if (queueRef.current.length > 0 && activeCountRef.current < MAX_CONCURRENT_CARDS) {
          const nextEv = queueRef.current.shift()!;
          const lane = nextLaneRef.current;
          nextLaneRef.current = lane === 0 ? 1 : 0;

          const card: FloatingLiveCard = {
            instanceId: `${nextEv.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            event: nextEv,
            lane,
            durationSec: 6.5,
          };
          setFloatingCards((prev) => [...prev.slice(-(MAX_CONCURRENT_CARDS - 1)), card]);
        }

        if (queueRef.current.length > 0) {
          schedulePump(3200 + Math.round(Math.random() * 1400));
        }
      }, delayMs);
    };

    const enqueueUnseenEvents = (incoming: LiveActivityEvent[], isFreshBroadcast: boolean) => {
      if (!active || incoming.length === 0) return;

      const freshUnseen: LiveActivityEvent[] = [];
      let persistedDirty = false;

      for (const ev of incoming) {
        if (!ev?.id || isDeveloperStudent({ name: ev.studentName }) || shownIdsRef.current.has(ev.id)) {
          continue;
        }
        const sig = getActivityDedupeKey(ev);
        if (isFreshBroadcast) {
          if (sessionSignaturesRef.current.has(sig)) continue;
        } else {
          if (shownSignaturesRef.current.has(sig) || sessionSignaturesRef.current.has(sig)) {
            shownIdsRef.current.add(ev.id);
            persistedDirty = true;
            continue;
          }
        }

        shownIdsRef.current.add(ev.id);
        shownSignaturesRef.current.add(sig);
        sessionSignaturesRef.current.add(sig);
        persistedDirty = true;
        freshUnseen.push(ev);
      }

      if (persistedDirty) {
        savePersistedSeenLiveState(shownIdsRef.current, shownSignaturesRef.current);
      }

      if (freshUnseen.length === 0) return;

      if (isFreshBroadcast) {
        // Real-time live event goes to front of queue and spawns almost immediately
        queueRef.current = [...freshUnseen, ...queueRef.current];
        if (pumpTimerRef.current !== null) {
          window.clearTimeout(pumpTimerRef.current);
          pumpTimerRef.current = null;
        }
        schedulePump(120);
      } else {
        // Unseen historical snapshot displays at most 1x globally (never replays on subsequent refreshes)
        const randomized = shuffleArray(freshUnseen).slice(0, 6);
        queueRef.current = [...queueRef.current, ...randomized];
        schedulePump(650 + Math.round(Math.random() * 700));
      }
    };

    // Initial HTTP snapshot fetch
    apiFetch('/api/live-activity')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json && Array.isArray(json.events)) {
          enqueueUnseenEvents(json.events, false);
        }
      })
      .catch(() => {});

    const connectWs = () => {
      if (!active || typeof window === 'undefined') return;
      const wsUrl = buildWsUrl('/ws');

      try {
        ws = new WebSocket(wsUrl);
      } catch {
        scheduleReconnect();
        return;
      }

      ws.onopen = () => {
        if (!active) return;
        attempt = 0;
        setConnected(true);
      };

      ws.onmessage = (msg) => {
        if (!active) return;
        try {
          const data = JSON.parse(String(msg.data || '{}'));
          if (data?.type === 'init' && Array.isArray(data.events)) {
            enqueueUnseenEvents(data.events, false);
          } else if (data?.type === 'event' && data.event) {
            enqueueUnseenEvents([data.event as LiveActivityEvent], true);
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        if (!active) return;
        setConnected(false);
        scheduleReconnect();
      };

      ws.onerror = () => {
        try {
          ws?.close();
        } catch {
          // ignore
        }
      };
    };

    const scheduleReconnect = () => {
      if (!active) return;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      const delay = Math.min(15000, 1200 * Math.pow(1.6, attempt));
      attempt += 1;
      reconnectTimer = window.setTimeout(connectWs, delay);
    };

    connectWs();

    return () => {
      active = false;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (pumpTimerRef.current) window.clearTimeout(pumpTimerRef.current);
      if (ws) {
        try {
          ws.close();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  return {
    floatingCards,
    dismissCard,
    connected,
  };
}
