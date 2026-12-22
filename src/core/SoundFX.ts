import type { MusicTrackId } from './types';

export interface MusicTrackDef {
  id: MusicTrackId;
  title: string;
  mood: string;
  bpm: number;
  notes: number[]; // Frequencies in Hz (0 = rest)
  wave: OscillatorType;
}

export const MUSIC_TRACKS: MusicTrackDef[] = [
  {
    id: 'meadow',
    title: 'Sunny Walk',
    mood: 'Cheerful',
    bpm: 128,
    wave: 'triangle',
    notes: [523.25, 659.25, 783.99, 659.25, 880, 783.99, 659.25, 587.33, 523.25, 0, 587.33, 659.25, 783.99, 0, 659.25, 523.25],
  },
  {
    id: 'lullaby',
    title: 'Star Lullaby',
    mood: 'Calm',
    bpm: 78,
    wave: 'sine',
    notes: [392, 0, 493.88, 587.33, 0, 523.25, 493.88, 440, 392, 0, 329.63, 392, 440, 0, 392, 0],
  },
  {
    id: 'paws',
    title: 'Bouncy Paws',
    mood: 'Playful',
    bpm: 152,
    wave: 'triangle',
    notes: [587.33, 739.99, 880, 739.99, 987.77, 880, 739.99, 659.25, 587.33, 659.25, 739.99, 880, 1174.66, 0, 880, 0],
  },
  {
    id: 'rain',
    title: 'Porch Rain',
    mood: 'Cozy',
    bpm: 96,
    wave: 'sine',
    notes: [440, 523.25, 659.25, 523.25, 493.88, 0, 392, 440, 523.25, 493.88, 440, 0, 392, 440, 523.25, 0],
  },
];

/**
 * Lightweight Web Audio synthesizer for gentle retro handheld sound effects
 * AND a looping cozy music box player that drives live pet dance beats.
 */
class HandheldAudio {
  private ctx: AudioContext | null = null;
  private musicTimer: number | null = null;
  private stepIdx = 0;
  public activeTrack: MusicTrackId | null = null;
  enabled = true;

  private ensureCtx(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, dur: number, type: OscillatorType = 'triangle', gainPeak = 0.08, delay = 0): void {
    const ctx = this.ensureCtx();
    if (!ctx || freq <= 0) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  startMusic(trackId: MusicTrackId, onBeat?: (step: number) => void): void {
    this.stopMusic();
    const track = MUSIC_TRACKS.find((t) => t.id === trackId);
    if (!track) return;
    this.activeTrack = trackId;
    this.stepIdx = 0;
    const intervalMs = Math.round((60 / track.bpm) * 500);

    const tick = () => {
      const idx = this.stepIdx % track.notes.length;
      const freq = track.notes[idx];
      if (freq > 0 && this.enabled) {
        this.tone(freq, (intervalMs / 1000) * 0.9, track.wave, 0.045);
      }
      onBeat?.(idx);
      this.stepIdx += 1;
    };

    tick();
    this.musicTimer = window.setInterval(tick, intervalMs);
  }

  stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.activeTrack = null;
  }

  click(): void {
    this.tone(540, 0.05, 'triangle', 0.05);
  }

  nav(): void {
    this.tone(660, 0.035, 'triangle', 0.038);
  }

  pet(): void {
    this.tone(520, 0.08, 'sine', 0.07, 0);
    this.tone(720, 0.1, 'sine', 0.06, 0.06);
  }

  feed(): void {
    this.tone(360, 0.06, 'square', 0.025, 0);
    this.tone(440, 0.06, 'square', 0.025, 0.08);
    this.tone(587, 0.09, 'triangle', 0.055, 0.16);
  }

  clean(): void {
    this.tone(420, 0.07, 'sine', 0.05, 0);
    this.tone(620, 0.07, 'sine', 0.05, 0.06);
    this.tone(840, 0.12, 'triangle', 0.05, 0.12);
  }

  medicine(): void {
    this.tone(480, 0.09, 'triangle', 0.06, 0);
    this.tone(640, 0.09, 'triangle', 0.06, 0.08);
    this.tone(880, 0.16, 'sine', 0.06, 0.16);
  }

  learn(): void {
    this.tone(523.25, 0.08, 'triangle', 0.06, 0);
    this.tone(659.25, 0.08, 'triangle', 0.06, 0.08);
    this.tone(783.99, 0.14, 'sine', 0.07, 0.16);
  }

  hatch(): void {
    this.tone(392, 0.09, 'triangle', 0.07, 0);
    this.tone(523, 0.09, 'triangle', 0.07, 0.09);
    this.tone(659, 0.1, 'triangle', 0.07, 0.18);
    this.tone(784, 0.25, 'sine', 0.08, 0.27);
  }

  coin(): void {
    this.tone(880, 0.07, 'sine', 0.055, 0);
    this.tone(1174, 0.13, 'sine', 0.055, 0.05);
  }

  jump(): void {
    this.tone(310, 0.06, 'triangle', 0.055, 0);
    this.tone(520, 0.09, 'triangle', 0.05, 0.04);
  }

  error(): void {
    this.tone(220, 0.11, 'sawtooth', 0.032, 0);
    this.tone(180, 0.13, 'sawtooth', 0.028, 0.08);
  }
}

export const SoundFX = new HandheldAudio();
