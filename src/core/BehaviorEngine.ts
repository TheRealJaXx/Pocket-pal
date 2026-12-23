import { BALANCE, QUALITY_PRESETS } from './BalanceConfig';
import { SpeciesRegistry } from './SpeciesRegistry';
import type {
  AnimClipId,
  BehaviorSnapshot,
  BehaviorState,
  MoodTier,
  PetData,
  QualityPreset,
} from './types';

export function computeMoodTier(pet: PetData): MoodTier {
  if (pet.sleeping) return 'SLEEPING';
  if (pet.sick) return 'SICK';
  if (pet.energy < 25) return 'LOW_ENERGY';
  if (pet.happiness < 35 || pet.hunger < BALANCE.LOW_HUNGER_THRESHOLD || pet.poopCount >= 2) {
    return 'UNHAPPY';
  }
  if (pet.happiness >= 72 && pet.hunger >= 60 && pet.energy >= 45 && pet.poopCount === 0) {
    return 'HAPPY';
  }
  return 'NEUTRAL';
}

const MIN_X = 0.09;
const MAX_X = 0.91;
const WALK_SPEED_PER_SEC = 0.115; // Normalized world widths per second (~83px/s in 720px world)

/**
 * Decoupled pet animation & behavioral state machine.
 * Enforces:
 * - Strict locked facing (flip_h) for the entire walk leg (never moonwalks).
 * - WALK plays ONLY while translating horizontally; pauses in IDLE_SITTING at edges.
 * - Sick pets remain COMPLETELY STATIC at center (x = 0.5), playing smooth SICK ping-pong.
 * - Hungry pets (hunger < 40) stay in place and play smooth HUNGRY ping-pong.
 * - Never plays energetic animations (PLAYING, HAPPY_JUMP, GREETING) while sick or sleeping.
 */
export class BehaviorEngine {
  private state: BehaviorState = 'IDLE_SITTING';
  private x = 0.5;
  private facing: 1 | -1 = 1;
  private targetX: number | null = null;
  private stateElapsedSec = 0;
  private stateDurationSec = 3.2;
  private animFrameCursor = 0;
  private frameAccumulator = 0;
  private queuedReaction: 'TAP_REACT' | 'GREETING' | 'PLAYING' | 'HAPPY_JUMP' | null = null;
  private pausedAtEdgeSec = 0;
  private lastPetId = '';

  reset(x = 0.5): void {
    this.state = 'IDLE_SITTING';
    this.x = x;
    this.facing = 1;
    this.targetX = null;
    this.stateElapsedSec = 0;
    this.stateDurationSec = 2.8;
    this.animFrameCursor = 0;
    this.frameAccumulator = 0;
    this.queuedReaction = null;
    this.pausedAtEdgeSec = 0;
  }

  triggerReaction(kind: 'TAP_REACT' | 'GREETING' | 'PLAYING' | 'HAPPY_JUMP', pet: PetData): void {
    // Never play energetic animations while sick or sleeping
    if (pet.sick || pet.sleeping || pet.stage === 'EGG') return;
    if (pet.hunger < BALANCE.LOW_HUNGER_THRESHOLD && kind === 'PLAYING') return;
    this.queuedReaction = kind;
  }

  private pickClip(state: BehaviorState): AnimClipId {
    switch (state) {
      case 'WALK':
        return 'WALK';
      case 'HAPPY_JUMP':
      case 'PLAYING':
      case 'GREETING':
      case 'TAP_REACT':
        return 'HAPPY_JUMP';
      case 'HUNGRY':
        return 'HUNGRY';
      case 'SICK':
        return 'SICK';
      case 'SLEEPING':
        return 'SLEEPING_FRAME';
      case 'LOOK_AROUND':
      case 'STRETCH':
      case 'SCRATCH':
      case 'IDLE_SITTING':
      default:
        return 'IDLE_SITTING';
    }
  }

  step(dtRaw: number, pet: PetData, quality: QualityPreset): BehaviorSnapshot {
    const dt = Math.min(0.1, Math.max(0, dtRaw));
    if (this.lastPetId !== pet.id) {
      this.lastPetId = pet.id;
      this.reset(0.5);
    }

    const mood = computeMoodTier(pet);
    const preset = QUALITY_PRESETS[quality];
    const species = SpeciesRegistry.get(pet.speciesId);

    // Highest priority overrides — strict rules!
    if (pet.stage === 'EGG') {
      this.state = 'IDLE_SITTING';
      this.x = 0.5;
      this.facing = 1;
      this.targetX = null;
      this.queuedReaction = null;
    } else if (pet.sleeping) {
      this.state = 'SLEEPING';
      // Gently stay where sleeping, no energetic motion or flipping
      this.targetX = null;
      this.queuedReaction = null;
    } else if (pet.sick) {
      // STRICT RULE: Sick pets stay completely static at the center!
      // No walking, no pacing, no shivering, no flipping, no sliding.
      this.state = 'SICK';
      this.x = 0.5;
      this.facing = 1;
      this.targetX = null;
      this.queuedReaction = null;
    } else if (this.queuedReaction) {
      this.state = this.queuedReaction;
      this.queuedReaction = null;
      this.stateElapsedSec = 0;
      this.stateDurationSec = this.state === 'HAPPY_JUMP' || this.state === 'PLAYING' ? 2.1 : 1.45;
      this.targetX = null;
      this.animFrameCursor = 0;
    } else if (pet.hunger < BALANCE.LOW_HUNGER_THRESHOLD) {
      // STRICT RULE: Hungry pets stay in place and play ping-pong HUNGRY
      if (this.state !== 'HUNGRY' && this.state !== 'TAP_REACT') {
        this.state = 'HUNGRY';
        this.targetX = null;
        this.stateElapsedSec = 0;
        this.stateDurationSec = 4.0;
        this.animFrameCursor = 0;
      }
    }

    this.stateElapsedSec += dt;

    // Handle active movement ONLY during WALK state and when neither sick, sleeping, nor hungry
    let isMoving = false;
    if (this.state === 'WALK' && !pet.sick && !pet.sleeping && pet.hunger >= BALANCE.LOW_HUNGER_THRESHOLD && pet.stage !== 'EGG') {
      if (this.targetX === null) {
        // Choose a new horizontal destination across the wide scrollable room
        const distance = 0.14 + Math.random() * 0.28;
        let candidate = this.x + (Math.random() < 0.5 ? -1 : 1) * distance;
        if (candidate < MIN_X) candidate = Math.min(MAX_X, this.x + distance);
        if (candidate > MAX_X) candidate = Math.max(MIN_X, this.x - distance);
        this.targetX = candidate;
        // Lock facing direction for the ENTIRE walk leg (no moonwalking!)
        this.facing = candidate >= this.x ? 1 : -1;
      }

      const delta = this.targetX - this.x;
      const stepDist = WALK_SPEED_PER_SEC * dt * (pet.stage === 'BABY' ? 0.95 : pet.stage === 'TEEN' ? 1.12 : 1.05);

      if (Math.abs(delta) <= stepDist + 0.004) {
        this.x = Math.max(MIN_X, Math.min(MAX_X, this.targetX));
        this.targetX = null;
        // Immediately pause in IDLE_SITTING at destination / edge
        this.state = 'IDLE_SITTING';
        this.stateElapsedSec = 0;
        this.pausedAtEdgeSec = 0.5;
        this.stateDurationSec = mood === 'HAPPY' ? 1.8 + Math.random() * 1.8 : 2.8 + Math.random() * 2.5;
        this.animFrameCursor = 0;
      } else {
        // Move strictly in the locked facing direction
        this.x = Math.max(MIN_X, Math.min(MAX_X, this.x + this.facing * stepDist));
        isMoving = true;
      }
    } else if (
      !pet.sick &&
      !pet.sleeping &&
      pet.stage !== 'EGG' &&
      this.stateElapsedSec >= this.stateDurationSec
    ) {
      this.chooseNextState(mood, pet);
    }

    // Clamp edge safety pause
    if (this.pausedAtEdgeSec > 0) this.pausedAtEdgeSec = Math.max(0, this.pausedAtEdgeSec - dt);

    // Pick clip based on active state (if not moving in WALK, fall back to IDLE_SITTING)
    const clipId = this.state === 'WALK' && !isMoving ? 'IDLE_SITTING' : this.pickClip(this.state);
    const clip = species.clips[clipId];

    // Advance frame cursor based on quality preset sprite FPS
    const targetFps = Math.max(1.5, preset.spriteFps * clip.fpsScale);
    const frameDur = 1 / targetFps;
    this.frameAccumulator += dt;
    while (this.frameAccumulator >= frameDur) {
      this.frameAccumulator -= frameDur;
      if (clip.sequence.length > 1) {
        this.animFrameCursor = (this.animFrameCursor + 1) % clip.sequence.length;
      } else {
        this.animFrameCursor = 0;
      }
    }

    const safeCursor = this.animFrameCursor % clip.sequence.length;
    const colIndex = clip.sequence[safeCursor];
    const rowIndex = clip.row;

    // Secondary motion (smooth walk bob, parabolic jump arc with crouch/land squash, gentle breathing)
    let bobY = 0;
    let jumpOffsetY = 0;
    let scaleX = 1;
    let scaleY = 1;

    if (pet.sick) {
      // Strictly NO shivering, NO bouncing, NO sliding; only ultra-gentle breathing if enabled
      if (preset.enableBreathing) {
        const breath = Math.sin(this.stateElapsedSec * 2.1);
        scaleY = 1 + breath * 0.018;
        scaleX = 1 - breath * 0.012;
      }
    } else if (pet.sleeping) {
      if (preset.enableBreathing) {
        const breath = Math.sin(this.stateElapsedSec * 1.45);
        scaleY = 1 + breath * 0.024;
        scaleX = 1 - breath * 0.014;
      }
    } else if (this.state === 'WALK' && isMoving && preset.enableBounce) {
      const cycle = Math.abs(Math.sin(this.stateElapsedSec * 10.5));
      bobY = -cycle * 4.2;
      scaleY = 1 + cycle * 0.032;
      scaleX = 1 - cycle * 0.022;
    } else if (
      (this.state === 'HAPPY_JUMP' || this.state === 'PLAYING' || this.state === 'GREETING' || this.state === 'TAP_REACT') &&
      preset.enableBounce
    ) {
      const period = 0.85;
      const p = (this.stateElapsedSec % period) / period;
      if (p < 0.16) {
        // Crouch anticipation
        const t = p / 0.16;
        scaleX = 1 + t * 0.09;
        scaleY = 1 - t * 0.08;
      } else if (p < 0.8) {
        // Parabolic jump arc
        const t = (p - 0.16) / 0.64;
        const arc = 4 * t * (1 - t);
        jumpOffsetY = -arc * 24;
        scaleX = 1 - arc * 0.05;
        scaleY = 1 + arc * 0.06;
      } else {
        // Soft landing squash
        const t = (p - 0.8) / 0.2;
        const squash = Math.sin(t * Math.PI);
        scaleX = 1 + squash * 0.08;
        scaleY = 1 - squash * 0.07;
      }
    } else if (this.state === 'STRETCH' && preset.enableBreathing) {
      const stretch = Math.sin(Math.min(1, this.stateElapsedSec / Math.max(0.1, this.stateDurationSec)) * Math.PI);
      scaleX = 1 + stretch * 0.065;
      scaleY = 1 - stretch * 0.035;
    } else if (preset.enableBreathing) {
      const breath = Math.sin(this.stateElapsedSec * 2.5);
      scaleY = 1 + breath * 0.019;
      scaleX = 1 - breath * 0.01;
    }

    return {
      state: this.state,
      clip: clipId,
      frameIndex: safeCursor,
      colIndex,
      rowIndex,
      x: this.x,
      facing: this.facing,
      bobY,
      jumpOffsetY,
      scaleX,
      scaleY,
      mood,
      isMoving,
      stateElapsedSec: this.stateElapsedSec,
    };
  }

  private chooseNextState(mood: MoodTier, pet: PetData): void {
    this.stateElapsedSec = 0;
    this.animFrameCursor = 0;

    if (pet.hunger < BALANCE.LOW_HUNGER_THRESHOLD) {
      this.state = 'HUNGRY';
      this.stateDurationSec = 4.0;
      this.targetX = null;
      return;
    }

    const roll = Math.random();

    if (mood === 'LOW_ENERGY') {
      this.state = roll < 0.7 ? 'IDLE_SITTING' : 'STRETCH';
      this.stateDurationSec = 3.5 + Math.random() * 2.5;
      this.targetX = null;
      return;
    }

    if (mood === 'UNHAPPY') {
      if (roll < 0.65) {
        this.state = 'IDLE_SITTING';
        this.stateDurationSec = 3.0 + Math.random() * 2.0;
      } else {
        this.beginWalkLeg();
      }
      return;
    }

    if (mood === 'HAPPY') {
      if (roll < 0.42) {
        this.beginWalkLeg();
      } else if (roll < 0.66) {
        this.state = 'HAPPY_JUMP';
        this.stateDurationSec = 1.75;
        this.targetX = null;
      } else if (roll < 0.8) {
        this.state = 'STRETCH';
        this.stateDurationSec = 1.8;
        this.targetX = null;
      } else if (roll < 0.9) {
        this.state = 'LOOK_AROUND';
        this.facing = this.facing === 1 ? -1 : 1; // Only flips while stationary!
        this.stateDurationSec = 2.0;
        this.targetX = null;
      } else {
        this.state = 'IDLE_SITTING';
        this.stateDurationSec = 2.4;
        this.targetX = null;
      }
      return;
    }

    // NEUTRAL
    if (roll < 0.42) {
      this.beginWalkLeg();
    } else if (roll < 0.56) {
      this.state = 'LOOK_AROUND';
      this.facing = this.facing === 1 ? -1 : 1;
      this.stateDurationSec = 1.9;
      this.targetX = null;
    } else if (roll < 0.68) {
      this.state = 'STRETCH';
      this.stateDurationSec = 1.7;
      this.targetX = null;
    } else {
      this.state = 'IDLE_SITTING';
      this.stateDurationSec = 2.6 + Math.random() * 2.2;
      this.targetX = null;
    }
  }

  private beginWalkLeg(): void {
    const distance = 0.16 + Math.random() * 0.3;
    let candidate = this.x + (Math.random() < 0.5 ? -1 : 1) * distance;
    if (candidate < MIN_X + 0.02) candidate = Math.min(MAX_X, this.x + distance);
    if (candidate > MAX_X - 0.02) candidate = Math.max(MIN_X, this.x - distance);
    this.targetX = candidate;
    // Lock facing direction for the entire walk leg!
    this.facing = candidate >= this.x ? 1 : -1;
    this.state = 'WALK';
    this.stateElapsedSec = 0;
    this.stateDurationSec = 6.0;
  }
}
