/**
 * Sintetizador Web Audio procedural con variación orgánica de pitch (audio-design SKILL)
 * y música ambiental adaptativa (Exploración vs. Jefe).
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;
  public musicMuted = false;
  private musicMode: 'OFF' | 'EXPLORACION' | 'JEFE' = 'OFF';
  private musicTimer: number | null = null;
  private musicStep = 0;

  unlock(): void {
    if (this.muted && this.musicMuted) return;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  toggleMusic(): boolean {
    this.musicMuted = !this.musicMuted;
    if (this.musicMuted) {
      this.stopMusicTimer();
    } else if (this.musicMode !== 'OFF') {
      this.scheduleMusicLoop();
    }
    return this.musicMuted;
  }

  setMusicMode(mode: 'OFF' | 'EXPLORACION' | 'JEFE'): void {
    if (this.musicMode === mode) return;
    this.musicMode = mode;
    this.musicStep = 0;
    this.stopMusicTimer();
    if (mode !== 'OFF' && !this.musicMuted) {
      this.scheduleMusicLoop();
    }
  }

  private stopMusicTimer(): void {
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduleMusicLoop(): void {
    this.stopMusicTimer();
    if (typeof window === 'undefined') return;
    const intervalMs = this.musicMode === 'JEFE' ? 240 : 480;

    // Escala andina menor tranquila vs. motivo tenso de batalla
    const exploreNotes = [220, 261.63, 293.66, 329.63, 392, 329.63, 293.66, 261.63];
    const bossNotes = [146.83, 146.83, 174.61, 164.81, 196, 174.61, 164.81, 130.81];

    this.musicTimer = window.setInterval(() => {
      if (this.muted || this.musicMuted || !this.ctx) return;
      if (this.ctx.state === 'suspended') return;
      const seq = this.musicMode === 'JEFE' ? bossNotes : exploreNotes;
      const note = seq[this.musicStep % seq.length];
      const wave: OscillatorType = this.musicMode === 'JEFE' ? 'triangle' : 'sine';
      const vol = this.musicMode === 'JEFE' ? 0.032 : 0.022;
      this.toneRaw(note, note * 0.99, this.musicMode === 'JEFE' ? 0.19 : 0.38, wave, vol, 0);
      this.musicStep++;
    }, intervalMs);
  }

  private toneRaw(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    gainVal: number,
    delay: number
  ): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.11,
    delay = 0,
    pitchVariance = 0.08
  ): void {
    const jitter = 1 + (Math.random() * 2 - 1) * pitchVariance;
    this.toneRaw(freq * jitter, endFreq * jitter, duration, type, gainVal, delay);
  }

  swordSwing(): void {
    this.tone(480, 160, 0.09, 'triangle', 0.09, 0, 0.1);
  }

  spinWhirl(tier: number): void {
    const base = tier === 3 ? 620 : tier === 2 ? 500 : 380;
    this.tone(base, base * 1.4, 0.16, 'sawtooth', 0.08, 0, 0.05);
    this.tone(base * 0.7, base * 0.4, 0.22, 'triangle', 0.08, 0.08, 0.05);
  }

  shieldBlock(): void {
    this.tone(260, 420, 0.08, 'square', 0.08, 0, 0.08);
  }

  dropThrough(): void {
    this.tone(240, 140, 0.07, 'sine', 0.05, 0, 0.06);
  }

  vaseBreak(): void {
    this.tone(320, 90, 0.11, 'square', 0.08, 0, 0.12);
    this.tone(520, 180, 0.09, 'triangle', 0.07, 0.03, 0.12);
  }

  npcTalk(): void {
    this.tone(440, 520, 0.08, 'triangle', 0.07, 0, 0.06);
    this.tone(540, 620, 0.09, 'triangle', 0.06, 0.06, 0.06);
  }

  enemyHit(): void {
    this.tone(180, 75, 0.09, 'sawtooth', 0.08, 0, 0.1);
  }

  enemyDie(): void {
    this.tone(220, 55, 0.16, 'square', 0.09, 0, 0.06);
    this.tone(140, 45, 0.18, 'triangle', 0.08, 0.04, 0.06);
  }

  playerHurt(): void {
    this.tone(160, 55, 0.22, 'sawtooth', 0.15, 0, 0.05);
    this.tone(110, 40, 0.25, 'square', 0.1, 0.05, 0.05);
  }

  torchToggle(): void {
    this.tone(360, 540, 0.09, 'triangle', 0.08, 0, 0.08);
  }

  barrierShock(): void {
    this.tone(240, 120, 0.18, 'sawtooth', 0.12, 0, 0.04);
    this.tone(160, 90, 0.24, 'square', 0.1, 0.1, 0.04);
  }

  quizCorrect(): void {
    this.tone(523.25, 523.25, 0.11, 'triangle', 0.11, 0, 0);
    this.tone(659.25, 659.25, 0.11, 'triangle', 0.11, 0.09, 0);
    this.tone(783.99, 1046.5, 0.22, 'triangle', 0.13, 0.18, 0);
  }

  forgeItem(): void {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, n * 1.01, 0.14, 'triangle', 0.11, idx * 0.07, 0);
    });
  }

  codexPickup(): void {
    this.tone(520, 780, 0.11, 'sine', 0.11, 0, 0);
    this.tone(780, 1040, 0.14, 'sine', 0.1, 0.08, 0);
  }

  bossShieldBreak(): void {
    this.tone(300, 900, 0.18, 'sawtooth', 0.12, 0, 0);
    this.tone(880, 220, 0.26, 'square', 0.1, 0.12, 0);
  }

  relicThrow(): void {
    this.tone(340, 680, 0.18, 'triangle', 0.12, 0, 0);
  }
}

export const sfx = new SoundEngine();
