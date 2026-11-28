import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 right-4 sm:right-auto z-50 flex items-center gap-2.5 rounded-2xl border border-amber-300 dark:border-amber-700 bg-amber-500 px-3.5 py-2 text-xs font-bold text-white shadow-lg pb-safe print:hidden"
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>
        Mode Offline — Tampilan tersimpan dipakai. Hubungkan internet untuk simpan skor &amp; peringkat.
      </span>
    </div>
  );
}
