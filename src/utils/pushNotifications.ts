export type PhoneNotificationPermission = NotificationPermission | 'unsupported';

export interface PhonePushPayload {
  tag: string;
  title: string;
  body: string;
  url?: string;
  dedupeKey?: string;
  requireInteraction?: boolean;
}

const PUSH_DEDUPE_STORAGE_KEY = 'pintarverse_push_dedupe_v1';

export function getNotificationPermissionState(): PhoneNotificationPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestPhoneNotificationPermission(): Promise<PhoneNotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

function readDedupeMap(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(PUSH_DEDUPE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function markDedupeSent(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    const map = readDedupeMap();
    map[key] = new Date().toISOString();
    // Keep last 80 entries
    const entries = Object.entries(map).slice(-80);
    localStorage.setItem(PUSH_DEDUPE_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // ignore storage errors
  }
}

export function wasPushNotificationSent(key: string): boolean {
  if (!key) return false;
  const map = readDedupeMap();
  return Boolean(map[key]);
}

/**
 * Clears any active notification matching a specific tag (for example,
 * clearing the PIN reminder as soon as the student creates their PIN).
 */
export async function clearPhoneNotificationTag(tag: string): Promise<void> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg || !reg.getNotifications) return;
    const list = await reg.getNotifications({ tag });
    for (const notif of list) {
      notif.close();
    }
  } catch {
    // ignore SW notification lookup failure
  }
}

/**
 * Displays a native OS/Android/iOS PWA phone notification via active Service Worker
 * with fallback to Notification constructor when permission is granted.
 */
export async function pushPhoneNotification(payload: PhonePushPayload): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }
  if (payload.dedupeKey && wasPushNotificationSent(payload.dedupeKey)) {
    return false;
  }

  const targetUrl = payload.url || '/';
  const options: NotificationOptions = {
    body: payload.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: payload.tag,
    requireInteraction: Boolean(payload.requireInteraction),
    data: { url: targetUrl },
  };

  let shown = false;
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(payload.title, options);
        shown = true;
      }
    }
  } catch {
    shown = false;
  }

  if (!shown) {
    try {
      const n = new Notification(payload.title, options);
      n.onclick = () => {
        try {
          window.focus();
          if (targetUrl && targetUrl !== window.location.pathname + window.location.search) {
            window.location.href = targetUrl;
          }
          n.close();
        } catch {
          // ignore
        }
      };
      shown = true;
    } catch {
      shown = false;
    }
  }

  if (shown && payload.dedupeKey) {
    markDedupeSent(payload.dedupeKey);
  }
  return shown;
}
