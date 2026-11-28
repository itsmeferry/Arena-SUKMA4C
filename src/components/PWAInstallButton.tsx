import { useState } from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { canPromptInstall, showIosHint, isStandalone, triggerInstall } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isStandalone) return null;
  if (!canPromptInstall && !showIosHint) return null;

  const handleClick = async () => {
    if (canPromptInstall) {
      await triggerInstall();
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      <button
        id="btn-install-pwa"
        type="button"
        onClick={handleClick}
        title="Pasang ikon Arena Kisi-Kisi 4 ke Layar Utama HP/Laptop"
        className="min-h-[44px] rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/60 px-2.5 sm:px-3 py-2 text-xs sm:text-sm font-bold text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/70 transition inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4 shrink-0" />
        <span className="hidden sm:inline">Pasang App</span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5">
                <img
                  src="/pwa-192x192.png"
                  alt="Ikon Launcher Arena Kisi-Kisi 4"
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 rounded-2xl border border-sky-200 shadow-md shrink-0 object-cover"
                />
                <div>
                  <h3
                    id="pwa-guide-title"
                    className="font-display text-lg font-bold text-slate-900 dark:text-white"
                  >
                    Tambah ke Layar Utama
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Arena SUKMA4 • Cepat dibuka seperti aplikasi
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Tutup panduan pasang"
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 p-4 text-sm text-slate-700 dark:text-slate-200">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-sky-600 text-xs font-bold text-white">
                  1
                </span>
                <p className="leading-relaxed">
                  Ketuk tombol{' '}
                  <span className="inline-flex items-center gap-1 font-bold text-sky-700 dark:text-sky-300">
                    <Share className="h-4 w-4" /> Bagikan (Share)
                  </span>{' '}
                  pada bilah browser Safari di iPhone/iPad.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-sky-600 text-xs font-bold text-white">
                  2
                </span>
                <p className="leading-relaxed">
                  Pilih menu{' '}
                  <span className="inline-flex items-center gap-1 font-bold text-slate-900 dark:text-white">
                    <PlusSquare className="h-4 w-4 text-sky-600" /> Tambah ke Layar Utama
                  </span>{' '}
                  lalu ketuk <strong>Tambah</strong>.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-xs font-bold text-white">
                  3
                </span>
                <p className="leading-relaxed">
                  Ikon Burung Hantu <strong>Arena SUKMA4</strong> akan muncul di Layar Utama{' '}
                  <Smartphone className="inline h-4 w-4 text-emerald-600" />!
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full min-h-[44px] rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-sky-700 transition"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}
