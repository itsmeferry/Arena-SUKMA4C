import { useCallback, useEffect, useRef, useState } from 'react';
import type { LiveActivityEvent } from '../types/quiz';
import { apiFetch, buildWsUrl } from '../utils/apiBase';

export interface FloatingLiveCard {
  instanceId: string;
  event: LiveActivityEvent;
  lane: 0 | 1;
  durationSec: number;
}

const MAX_CONCURRENT_CARDS = 2;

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

  const shownIdsRef = useRef<Set<string>>(new Set());
  const shownSignaturesRef = useRef<Set<string>>(new Set());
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
      for (const ev of incoming) {
        if (!ev?.id || shownIdsRef.current.has(ev.id)) continue;
        const sig = getActivityDedupeKey(ev);
        if (shownSignaturesRef.current.has(sig)) continue;

        shownIdsRef.current.add(ev.id);
        shownSignaturesRef.current.add(sig);
        freshUnseen.push(ev);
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
        // Initial history snapshot is randomized so varied students' latest activities glide 1x organically
        const randomized = shuffleArray(freshUnseen).slice(0, 8);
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
