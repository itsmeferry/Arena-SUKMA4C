class SoundEffects {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(freq: number, duration: number, type: OscillatorType = 'sine', delay = 0, gainVal = 0.12) {
    const ctx = this.getContext();
    if (!ctx) return;

    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(gainVal, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  playTap() {
    this.playTone(520, 0.06, 'sine', 0, 0.07);
  }

  playCorrect(streak = 1) {
    const boost = Math.min(streak - 1, 4) * 35;
    this.playTone(523.25 + boost, 0.12, 'triangle', 0, 0.13);
    this.playTone(659.25 + boost, 0.14, 'triangle', 0.07, 0.13);
    this.playTone(783.99 + boost, 0.22, 'triangle', 0.14, 0.15);
  }

  playWrong() {
    this.playTone(280, 0.15, 'triangle', 0, 0.11);
    this.playTone(215, 0.24, 'triangle', 0.11, 0.11);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.24, 'triangle', idx * 0.1, 0.14);
    });
  }
}

export const sfx = new SoundEffects();
