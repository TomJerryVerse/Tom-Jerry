/**
 * Lively slapstick Tom & Jerry style Web Audio API sound engine + bouncy
 * cartoon ragtime/xylophone background music loop.
 * Pure synthesized audio (zero external MP3s), works offline on GitHub Pages,
 * and auto-silences when muted or when Free4Talk sends DISPLAY_MODE='MINIMIZED'.
 */
export class CartoonAudio {
  private ctx: AudioContext | null = null;
  private userMuted = false;
  private forceMuted = false;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicPlaying = false;

  private ensureContext(): AudioContext | null {
    if (this.userMuted || this.forceMuted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public setUserMuted(muted: boolean): void {
    this.userMuted = muted;
    if (muted) {
      this.stopMusicLoop();
    } else if (this.musicPlaying) {
      this.startMusicLoop();
    }
  }

  public isUserMuted(): boolean {
    return this.userMuted;
  }

  public setForceMuted(muted: boolean): void {
    this.forceMuted = muted;
    if (muted) {
      this.stopMusicLoop();
    } else if (this.musicPlaying && !this.userMuted) {
      this.startMusicLoop();
    }
  }

  /** Starts the playful cartoon chase music loop during active gameplay */
  public setMusicActive(active: boolean): void {
    this.musicPlaying = active;
    if (active && !this.userMuted && !this.forceMuted) {
      this.startMusicLoop();
    } else {
      this.stopMusicLoop();
    }
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null || typeof window === 'undefined') return;
    // Playful C-major ragtime cartoon melody (notes in Hz, 0 = rest)
    const melody = [
      523.25, 0, 659.25, 783.99, 698.46, 0, 659.25, 523.25,
      587.33, 0, 659.25, 587.33, 523.25, 0, 392.0, 0,
      523.25, 659.25, 783.99, 880.0, 783.99, 0, 659.25, 523.25,
      587.33, 783.99, 698.46, 587.33, 523.25, 0, 0, 0,
    ];
    // Bouncy oom-pah walking bass line
    const bass = [
      130.81, 0, 196.0, 0, 146.83, 0, 196.0, 0,
      146.83, 0, 220.0, 0, 196.0, 0, 146.83, 0,
      130.81, 0, 196.0, 0, 174.61, 0, 164.81, 0,
      146.83, 0, 196.0, 0, 130.81, 0, 196.0, 0,
    ];
    this.musicTimer = window.setInterval(() => {
      if (this.userMuted || this.forceMuted || !this.musicPlaying) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const idx = this.musicStep % melody.length;
      const m = melody[idx];
      const b = bass[idx];
      if (m > 0) this.tone(m, m * 1.01, 0.11, 'triangle', 0.055);
      if (b > 0) this.tone(b, b, 0.13, 'square', 0.025);
      // Light tip-toe snare/tick on offbeats
      if (idx % 2 === 1) this.noiseBurst(0.025, 2200, 0.02);
      this.musicStep += 1;
    }, 170);
  }

  private stopMusicLoop(): void {
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  private noiseBurst(duration: number, filterFreq: number, volume: number, delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  public playStart(): void {
    // Playful cartoon "Let's go!" roll & whistle pop
    this.tone(392, 523.25, 0.09, 'triangle', 0.18, 0);
    this.tone(523.25, 659.25, 0.09, 'triangle', 0.2, 0.08);
    this.tone(659.25, 1046.5, 0.18, 'sine', 0.22, 0.16);
  }

  public playClick(): void {
    this.tone(520, 680, 0.055, 'triangle', 0.12);
  }

  public playCheese(combo: number, golden: boolean): void {
    const pitchBoost = Math.min(1.6, 1 + (combo - 1) * 0.11);
    const jitter = 0.95 + Math.random() * 0.1;
    const base = (golden ? 698.46 : 540) * pitchBoost * jitter;
    this.tone(base, base * 1.4, 0.12, 'triangle', 0.24);
    this.tone(base * 1.5, base * 1.9, 0.12, 'sine', 0.18, 0.04);
    if (golden) {
      this.tone(base * 1.25, base * 2.1, 0.18, 'sine', 0.22, 0.07);
      this.tone(base * 1.75, base * 2.5, 0.24, 'triangle', 0.2, 0.13);
    }
  }

  public playChili(): void {
    // Rocket sizzle + rising cartoon whistle!
    this.noiseBurst(0.28, 1200, 0.16);
    this.tone(300, 1240, 0.26, 'sawtooth', 0.16);
    this.tone(520, 1680, 0.22, 'triangle', 0.16, 0.04);
  }

  public playPanPickup(): void {
    // Heroic brassy "ding-DING!" when Jerry grabs the frying pan
    this.tone(587.33, 587.33, 0.09, 'triangle', 0.22, 0);
    this.tone(880, 920, 0.22, 'square', 0.12, 0.08);
    this.tone(1174.66, 1174.66, 0.28, 'sine', 0.2, 0.1);
  }

  public playPanBonk(): void {
    // Classic metallic frying pan CLANG! + dizzy birds!
    this.noiseBurst(0.12, 800, 0.28);
    this.tone(320, 140, 0.18, 'square', 0.22);
    this.tone(620, 560, 0.55, 'sawtooth', 0.15);
    this.tone(940, 860, 0.65, 'triangle', 0.2);
    this.tone(1480, 1320, 0.55, 'sine', 0.18);
    // Tiny dizzy tweet birds
    this.tone(1800, 2200, 0.08, 'sine', 0.1, 0.25);
    this.tone(1900, 2400, 0.08, 'sine', 0.1, 0.37);
  }

  public playBananaPickup(): void {
    this.tone(440, 680, 0.1, 'sine', 0.2);
  }

  public playBananaDrop(): void {
    this.tone(360, 180, 0.1, 'triangle', 0.18);
  }

  public playSlip(): void {
    // Classic Tom & Jerry slide whistle up -> down -> crash!
    this.tone(380, 1480, 0.2, 'sine', 0.24);
    this.tone(1480, 240, 0.28, 'sine', 0.22, 0.18);
    this.noiseBurst(0.22, 1100, 0.2, 0.42);
    this.tone(150, 75, 0.18, 'square', 0.18, 0.42);
  }

  public playWarp(): void {
    // Snappy mouse-hole *pop-zip-plop*
    this.tone(240, 920, 0.12, 'sine', 0.2);
    this.tone(920, 320, 0.12, 'triangle', 0.18, 0.09);
  }

  public playDash(): void {
    const jitter = 0.92 + Math.random() * 0.16;
    this.noiseBurst(0.1, 1800, 0.09);
    this.tone(280 * jitter, 760 * jitter, 0.13, 'triangle', 0.18);
  }

  public playTelegraph(): void {
    // Rising cat growl/pounce warning whistle!
    this.tone(190, 480, 0.24, 'sawtooth', 0.13);
    this.tone(420, 780, 0.18, 'sine', 0.12, 0.1);
  }

  public playLunge(): void {
    this.noiseBurst(0.09, 1400, 0.1);
    this.tone(420, 120, 0.2, 'sawtooth', 0.18);
  }

  public playHit(): void {
    this.noiseBurst(0.12, 700, 0.24);
    this.tone(220, 62, 0.26, 'square', 0.22);
    this.tone(520, 150, 0.2, 'triangle', 0.2, 0.02);
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.01, i === 4 ? 0.45 : 0.13, 'triangle', 0.22, i * 0.09);
    });
  }

  public playGameOver(): void {
    // Classic slapstick sad trombone wah-wah-wah-waaaah!
    this.tone(293.66, 282, 0.24, 'sawtooth', 0.14, 0);
    this.tone(277.18, 264, 0.24, 'sawtooth', 0.14, 0.25);
    this.tone(261.63, 248, 0.24, 'sawtooth', 0.14, 0.5);
    this.tone(246.94, 165, 0.55, 'sawtooth', 0.16, 0.75);
  }

  public playSpikeWake(): void {
    // Playful bulldog GRRR + bark-bark!
    this.tone(110, 88, 0.22, 'sawtooth', 0.18, 0);
    this.tone(260, 140, 0.09, 'square', 0.16, 0.18);
    this.tone(280, 130, 0.11, 'square', 0.18, 0.31);
  }

  public playSpikeChomp(): void {
    // Giant cartoon POW fight cloud!
    this.noiseBurst(0.24, 600, 0.3);
    this.tone(180, 52, 0.28, 'square', 0.24);
    this.tone(680, 210, 0.22, 'sawtooth', 0.18, 0.08);
    this.tone(1400, 1900, 0.12, 'sine', 0.12, 0.26);
  }

  public playTrapSnap(): void {
    // Crisp wooden snap + ouch!
    this.noiseBurst(0.06, 2600, 0.26);
    this.tone(420, 140, 0.12, 'square', 0.2);
  }

  public playTrapTom(): void {
    // Crisp snap + classic Tom high-pitched cartoon YOWL!
    this.noiseBurst(0.06, 2600, 0.28);
    this.tone(480, 1420, 0.14, 'sawtooth', 0.2, 0.05);
    this.tone(1420, 320, 0.36, 'sawtooth', 0.18, 0.18);
  }

  public playTick(): void {
    this.tone(860, 620, 0.04, 'triangle', 0.11);
  }

  public playFever(): void {
    // Upbeat brassy xylophone flourish for Final 15s Fever Time!
    this.tone(523.25, 523.25, 0.09, 'triangle', 0.16, 0);
    this.tone(659.25, 659.25, 0.09, 'triangle', 0.16, 0.09);
    this.tone(783.99, 783.99, 0.09, 'triangle', 0.18, 0.18);
    this.tone(1046.5, 1120, 0.24, 'triangle', 0.2, 0.27);
  }

  public playNewBest(): void {
    // Sparkling high-score chime!
    this.tone(783.99, 783.99, 0.08, 'sine', 0.15, 0);
    this.tone(1046.5, 1046.5, 0.1, 'sine', 0.16, 0.08);
    this.tone(1318.5, 1318.5, 0.22, 'sine', 0.18, 0.16);
  }

  public destroy(): void {
    this.stopMusicLoop();
    this.musicPlaying = false;
  }
}
