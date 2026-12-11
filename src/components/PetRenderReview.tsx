import { useCallback, useState } from 'react';
import { Camera, CheckCircle2, Flame } from 'lucide-react';
import { RobloxAvatar3D } from './RobloxAvatar3D';

const REVIEW_LEVELS = [1, 3, 5, 8, 11, 15] as const;

const REVIEW_CONFIG = {
  skinTone: 'tone_warm',
  hairOrHat: 'hair_none',
  glasses: 'glasses_none',
  face: 'face_smile',
  shirt: 'shirt_sky',
  pants: 'pants_navy',
  backItem: 'back_none',
  background: 'bg_dragon_lair',
  pet: 'pet_dragon_fire',
} as const;

export function PetRenderReview() {
  const [level, setLevel] = useState<number>(1);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [captureMessage, setCaptureMessage] = useState('');

  const captureCurrentRender = useCallback(() => {
    if (!canvas) {
      setCaptureMessage('Renderer belum siap. Coba beberapa saat lagi.');
      return;
    }

    try {
      const link = document.createElement('a');
      link.download = `pintarverse-naga-api-level-${level}-actual-render.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      setCaptureMessage('Render aktual berhasil disimpan.');
    } catch {
      setCaptureMessage('Capture gagal. Browser mungkin membatasi akses canvas.');
    }
  }, [canvas, level]);

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 text-white sm:px-8">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.24em] text-cyan-300">PintarVerse · Pet Visual Review</p>
            <h1 className="mt-1 flex items-center gap-2 text-2xl font-black sm:text-3xl">
              <Flame className="text-orange-400" /> Naga Api — Grounded Chibi
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-300">
              Preview ini memakai RobloxAvatar3D dan builder Three.js yang digunakan aplikasi, bukan ilustrasi konsep.
            </p>
          </div>
          <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-xs font-bold text-emerald-200">
            <CheckCircle2 className="mr-1 inline h-4 w-4" /> Production component
          </span>
        </header>

        <section className="overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-indigo-950 via-slate-900 to-slate-950 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
            <div>
              <p className="text-sm font-bold">Evolution preview</p>
              <p className="text-xs text-slate-400">Level {level} / 15 · Naga tetap berpijak di tanah</p>
            </div>
            <button
              type="button"
              onClick={captureCurrentRender}
              disabled={!canvas}
              className="inline-flex items-center gap-2 rounded-full bg-cyan-400 px-4 py-2 text-sm font-extrabold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Camera className="h-4 w-4" /> Simpan render aktual
            </button>
          </div>

          <div className="relative min-h-[420px] bg-[radial-gradient(ellipse_at_50%_30%,rgba(99,102,241,.38),transparent_58%),linear-gradient(180deg,#111b4b,#101827)]">
            <RobloxAvatar3D
              config={REVIEW_CONFIG}
              petEvolutionLevel={level}
              flightMode="viewport"
              showEmoteControls={false}
              showStudioControls={false}
              enableZoom={false}
              interactive={false}
              heightClass="h-[480px] sm:h-[560px]"
              preserveDrawingBuffer
              staticRender
              onCanvasReady={setCanvas}
              transparentStage
              hideSukmaBranding
              label={`Naga Api Level ${level}`}
            />
          </div>

          <div className="border-t border-white/10 px-4 py-4 sm:px-6">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">Pilih tahap evolusi</p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {REVIEW_LEVELS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => {
                    setLevel(item);
                    setCaptureMessage('');
                  }}
                  aria-pressed={level === item}
                  className={`rounded-xl border px-3 py-3 text-sm font-extrabold transition ${level === item
                    ? 'border-cyan-300 bg-cyan-300 text-slate-950 shadow-lg shadow-cyan-500/20'
                    : 'border-white/10 bg-white/5 text-slate-200 hover:border-white/30 hover:bg-white/10'}`}
                >
                  Lv. {item}
                  <span className="mt-1 block text-[10px] font-semibold opacity-70">
                    {item === 1 ? 'Starter' : item === 3 ? 'Youngling' : item === 5 ? 'Awakened' : item === 8 ? 'Ascendant' : item === 11 ? 'Mythic' : 'Ultimate'}
                  </span>
                </button>
              ))}
            </div>
            {captureMessage && <p role="status" className="mt-3 text-xs text-cyan-200">{captureMessage}</p>}
          </div>
        </section>

        <p className="text-xs leading-relaxed text-slate-400">
          Catatan review: hasil yang tampil berasal dari komponen 3D aplikasi. Persetujuan visual tetap menunggu pemeriksaan bentuk, posisi kaki, aksesori milestone, serta konsistensi hasil pada perangkat Android.
        </p>
      </div>
    </main>
  );
}
