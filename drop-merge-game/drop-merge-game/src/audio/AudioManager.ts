/**
 * Complete Phase 1 Web Audio API Manager (Section 4):
 * - Auto-unlock on first pointer/keyboard gesture (iOS/Chrome safe)
 * - Auto-mute 100% when tab is hidden, restores previous state on return
 * - Separate SFX & BGM channels + volumes + ducking on Mega / Game Over
 * - Voice limit (<= 10 concurrent SFX voices)
 * - Pentatonic ascending merge pops (warmer/deeper for bigger tiers)
 * - Throttled impact thud SFX scaled by collision velocity
 * - Seamless procedural cozy Kalimba/Marimba BGM loop (speeds up + sparkles in Fever Mode!)
 */
const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

// Cozy sunny C-major pentatonic kalimba progression (16 steps, seamless loop!)
const BGM_MELODY = [
  523.25, 659.25, 783.99, 659.25,
  587.33, 783.99, 880.0, 783.99,
  659.25, 783.99, 1046.5, 880.0,
  783.99, 659.25, 587.33, 659.25,
];
const BGM_BASS = [
  261.63, 0, 0, 0,
  293.66, 0, 0, 0,
  329.63, 0, 0, 0,
  246.94, 0, 293.66, 0,
];

export class AudioManager {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;

  private sfxEnabled = true;
  private bgmEnabled = true;
  private sfxVolume = 0.85;
  private bgmVolume = 0.45;
  private isTabHidden = false;
  private isExternallyMuted = false;
  private activeVoices = 0;
  private readonly maxVoices = 10;

  // Collision thud throttle
  private lastImpactMs = 0;

  // Seamless BGM scheduler
  private bgmTimerId: number | null = null;
  private bgmStep = 0;
  private feverActive = false;

  constructor() {
    document.addEventListener('visibilitychange', () => {
      this.isTabHidden = document.visibilityState === 'hidden';
      if (this.ctx) {
        if (this.isTabHidden && this.ctx.state === 'running') {
          void this.ctx.suspend();
        } else if (
          !this.isTabHidden &&
          !this.isExternallyMuted &&
          (this.sfxEnabled || this.bgmEnabled) &&
          this.ctx.state === 'suspended'
        ) {
          void this.ctx.resume();
        }
      }
    });
  }

  public configure(sfxEnabled: boolean, bgmEnabled: boolean, sfxVolume: number, bgmVolume: number): void {
    this.sfxEnabled = sfxEnabled;
    this.bgmEnabled = bgmEnabled;
    this.sfxVolume = Math.max(0, Math.min(1, sfxVolume));
    this.bgmVolume = Math.max(0, Math.min(1, bgmVolume));
    this.syncGains();
    if (this.bgmEnabled && this.ctx && this.ctx.state === 'running') {
      this.startBgmLoop();
    } else if (!this.bgmEnabled) {
      this.stopBgmLoop();
    }
  }

  public setFeverMode(active: boolean): void {
    if (this.feverActive === active) return;
    this.feverActive = active;
    if (this.bgmTimerId !== null) {
      this.stopBgmLoop();
      this.startBgmLoop();
    }
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.sfxGain = this.ctx.createGain();
      this.bgmGain = this.ctx.createGain();
      this.sfxGain.connect(this.ctx.destination);
      this.bgmGain.connect(this.ctx.destination);
      this.syncGains();
    }
    if (this.ctx.state === 'suspended' && !this.isTabHidden) {
      void this.ctx.resume().then(() => {
        if (this.bgmEnabled) this.startBgmLoop();
      });
    } else if (this.bgmEnabled && this.bgmTimerId === null) {
      this.startBgmLoop();
    }
  }

  /**
   * Hard 100% mute during Ads or platform pause; restores exact previous state when false.
   */
  public setExternalMute(muted: boolean): void {
    this.isExternallyMuted = muted;
    this.syncGains();
    if (!this.ctx) return;
    if (muted && this.ctx.state === 'running') {
      void this.ctx.suspend();
    } else if (!muted && !this.isTabHidden && (this.sfxEnabled || this.bgmEnabled) && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private syncGains(): void {
    if (!this.ctx || !this.sfxGain || !this.bgmGain) return;
    const now = this.ctx.currentTime;
    const muteAll = this.isExternallyMuted || this.isTabHidden;
    this.sfxGain.gain.setTargetAtTime(!muteAll && this.sfxEnabled ? this.sfxVolume : 0, now, 0.02);
    this.bgmGain.gain.setTargetAtTime(!muteAll && this.bgmEnabled ? this.bgmVolume * 0.32 : 0, now, 0.05);
  }

  /** Temporarily ducks BGM during big fanfare / Game Over */
  private duckBgm(durationSec: number): void {
    if (!this.ctx || !this.bgmGain || !this.bgmEnabled) return;
    const now = this.ctx.currentTime;
    const normal = this.bgmVolume * 0.32;
    this.bgmGain.gain.cancelScheduledValues(now);
    this.bgmGain.gain.setTargetAtTime(normal * 0.28, now, 0.04);
    this.bgmGain.gain.setTargetAtTime(normal, now + durationSec, 0.25);
  }

  private startBgmLoop(): void {
    if (this.bgmTimerId !== null || !this.bgmEnabled || !this.ctx) return;
    const stepMs = this.feverActive ? 195 : 260;
    this.bgmTimerId = window.setInterval(() => {
      if (!this.ctx || !this.bgmGain || this.isTabHidden || !this.bgmEnabled) return;
      if (this.ctx.state !== 'running') return;
      this.playBgmStep();
    }, stepMs);
  }

  private stopBgmLoop(): void {
    if (this.bgmTimerId !== null) {
      window.clearInterval(this.bgmTimerId);
      this.bgmTimerId = null;
    }
  }

  private playBgmStep(): void {
    const ctx = this.ctx!;
    const out = this.bgmGain!;
    const now = ctx.currentTime;
    const idx = this.bgmStep % BGM_MELODY.length;
    this.bgmStep++;

    // Warm marimba/kalimba pluck
    const melHz = BGM_MELODY[idx]!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(melHz, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(out);
    osc.start(now);
    osc.stop(now + 0.26);

    // Soft warm bass pulse
    const bassHz = BGM_BASS[idx]!;
    if (bassHz > 0) {
      const bOsc = ctx.createOscillator();
      const bG = ctx.createGain();
      bOsc.type = 'triangle';
      bOsc.frequency.setValueAtTime(bassHz, now);
      bG.gain.setValueAtTime(0.001, now);
      bG.gain.linearRampToValueAtTime(0.18, now + 0.02);
      bG.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      bOsc.connect(bG);
      bG.connect(out);
      bOsc.start(now);
      bOsc.stop(now + 0.45);
    }

    // Extra sparkly high octave chime layer during Fever Mode!
    if (this.feverActive && idx % 2 === 0) {
      const sp = ctx.createOscillator();
      const spG = ctx.createGain();
      sp.type = 'sine';
      sp.frequency.setValueAtTime(melHz * 2, now + 0.04);
      spG.gain.setValueAtTime(0.001, now + 0.04);
      spG.gain.linearRampToValueAtTime(0.09, now + 0.055);
      spG.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      sp.connect(spG);
      spG.connect(out);
      sp.start(now + 0.04);
      sp.stop(now + 0.2);
    }
  }

  public playDrop(): void {
    if (!this.canPlaySfx()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(185, now + 0.08);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.12, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(g);
    g.connect(this.sfxGain!);
    this.trackVoice(osc);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /** Throttled collision thud scaled by impact speed (Section 4.2) */
  public playImpact(dv: number, tier: number): void {
    if (dv < 1.35 || !this.canPlaySfx()) return;
    const nowMs = performance.now();
    if (nowMs - this.lastImpactMs < 55) return;
    this.lastImpactMs = nowMs;

    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const strength = Math.min(1, (dv - 1.2) / 5.5);
    const freq = Math.max(95, 220 - tier * 10);

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.52, now + 0.065);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.035 + strength * 0.11, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.sfxGain!);
    this.trackVoice(osc);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  public playMerge(tier: number, comboMultiplier: number, isMegaExplode = false): void {
    if (!this.canPlaySfx()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;

    const noteIdx = Math.max(0, Math.min(PENTATONIC_HZ.length - 1, comboMultiplier - 1));
    const baseHz = PENTATONIC_HZ[noteIdx]!;
    const tierPitchFactor = Math.max(0.58, 1.04 - (tier - 1) * 0.042);
    const freq = baseHz * tierPitchFactor;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = tier >= 7 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq * 0.72, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.12, now + 0.045);
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.14);

    const vol = Math.min(0.28, 0.17 + tier * 0.009);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isMegaExplode ? 0.5 : 0.22));
    osc.connect(g);
    g.connect(this.sfxGain!);
    this.trackVoice(osc);
    osc.start(now);
    osc.stop(now + (isMegaExplode ? 0.52 : 0.24));

    if ((comboMultiplier >= 2 || tier >= 6) && this.activeVoices < this.maxVoices) {
      const over = ctx.createOscillator();
      const og = ctx.createGain();
      over.type = 'sine';
      over.frequency.setValueAtTime(freq * 1.5, now + 0.025);
      over.frequency.exponentialRampToValueAtTime(freq * 2.0, now + 0.18);
      og.gain.setValueAtTime(0.001, now + 0.025);
      og.gain.linearRampToValueAtTime(vol * 0.45, now + 0.04);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      over.connect(og);
      og.connect(this.sfxGain!);
      this.trackVoice(over);
      over.start(now + 0.025);
      over.stop(now + 0.26);
    }

    if (isMegaExplode) {
      this.playMegaFanfare();
    }
  }

  public playFeverStart(): void {
    if (!this.canPlaySfx()) return;
    this.duckBgm(0.6);
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.065;
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.2, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain!);
      this.trackVoice(osc);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playMegaFanfare(): void {
    if (!this.canPlaySfx()) return;
    this.duckBgm(1.1);
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    chord.forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(g);
      g.connect(this.sfxGain!);
      this.trackVoice(osc);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }

  public playGameOver(): void {
    if (!this.canPlaySfx()) return;
    this.duckBgm(0.9);
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const notes = [440, 392, 349.23, 293.66];
    notes.forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.13;
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain!);
      this.trackVoice(osc);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playUiClick(): void {
    if (!this.canPlaySfx()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.04);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(g);
    g.connect(this.sfxGain!);
    this.trackVoice(osc);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playShake(): void {
    if (!this.canPlaySfx()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const freqs = [240, 320, 280, 390];
    freqs.forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(hz, t);
      osc.frequency.exponentialRampToValueAtTime(hz * 0.7, t + 0.07);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(g);
      g.connect(this.sfxGain!);
      this.trackVoice(osc);
      osc.start(t);
      osc.stop(t + 0.09);
    });
  }

  public playCoin(): void {
    if (!this.canPlaySfx()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    [987.77, 1318.51].forEach((hz, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.065;
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain!);
      this.trackVoice(osc);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  private canPlaySfx(): boolean {
    if (!this.sfxEnabled || this.isTabHidden || this.isExternallyMuted) return false;
    if (!this.ctx) this.unlock();
    if (!this.ctx || !this.sfxGain || this.ctx.state !== 'running') return false;
    return this.activeVoices < this.maxVoices;
  }

  private trackVoice(osc: OscillatorNode): void {
    this.activeVoices++;
    osc.onended = () => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    };
  }
}
