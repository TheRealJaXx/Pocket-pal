// Reusable canvas renderer for the exact original 1024x1024 (6x5) dog sprite sheet.
// Zero redrawing, zero cross-fade ghosting, exact paw-center & ground-line anchor.
// When a new walking animation sheet is provided later, swap only the `walk` source here.

import {
  ALIGNED_H,
  ALIGNED_W,
  ANCHOR_X,
  DOG_ANIMATIONS,
  GROUND_Y,
  loadPreparedDogSheet,
  type PreparedDogSheet,
} from '../core/DogSheetProcessor';
import type { BehaviorSnapshot, EvolutionStage, TrickId } from '../core/types';

let preparedSheet: PreparedDogSheet | null = null;
let preloadStarted = false;

export function preloadDogSheet(): void {
  if (preloadStarted) return;
  preloadStarted = true;
  loadPreparedDogSheet()
    .then((res) => {
      preparedSheet = res;
    })
    .catch(() => {
      preloadStarted = false;
    });
}

// Per-instance idle blink/pant state so the sitting dog feels alive on the console
const idleController = {
  mode: 'hold' as 'hold' | 'blink' | 'pant',
  holdTimer: 2.0,
  seq: [] as number[],
  seqIdx: 0,
  seqTimer: 0,
  lastTimeSec: -1,
};

function stepIdleCol(timeSec: number): number {
  const dt =
    idleController.lastTimeSec < 0
      ? 0
      : Math.min(0.1, Math.max(0, timeSec - idleController.lastTimeSec));
  idleController.lastTimeSec = timeSec;

  if (idleController.mode === 'hold') {
    idleController.holdTimer -= dt;
    if (idleController.holdTimer <= 0) {
      if (Math.random() < 0.65) {
        idleController.mode = 'blink';
        idleController.seq = [1, 2, 1, 0];
      } else {
        idleController.mode = 'pant';
        idleController.seq = [3, 4, 5, 0];
      }
      idleController.seqIdx = 0;
      idleController.seqTimer = 0.14;
      return idleController.seq[0];
    }
    return 0;
  }

  idleController.seqTimer -= dt;
  if (idleController.seqTimer <= 0) {
    idleController.seqIdx++;
    if (idleController.seqIdx >= idleController.seq.length) {
      idleController.mode = 'hold';
      idleController.holdTimer = 1.8 + Math.random() * 2.1;
      return 0;
    }
    idleController.seqTimer = idleController.mode === 'blink' ? 0.15 : 0.21;
  }
  return idleController.seq[idleController.seqIdx] ?? 0;
}

/**
 * Picks a weighted frame index using per-frame durations so key poses hold longer
 * and transitions move faster (matching the approved Godot 4 sprite-sheet timing).
 */
function pickWeightedCol(
  animName: keyof typeof DOG_ANIMATIONS,
  elapsedSec: number,
  loop: boolean
): { row: number; col: number } {
  const def = DOG_ANIMATIONS[animName];
  const weights = def.frames.map((f) => f.duration / def.baseFps);
  const totalDur = weights.reduce((a, b) => a + b, 0);
  if (totalDur <= 0) return { row: def.frames[0].row, col: def.frames[0].col };

  const t = loop ? elapsedSec % totalDur : Math.min(totalDur - 0.0001, Math.max(0, elapsedSec));
  let acc = 0;
  for (let i = 0; i < def.frames.length; i++) {
    acc += weights[i];
    if (t < acc) {
      return { row: def.frames[i].row, col: def.frames[i].col };
    }
  }
  const last = def.frames[def.frames.length - 1];
  return { row: last.row, col: last.col };
}

function getStageScale(stage: EvolutionStage): number {
  switch (stage) {
    case 'TEEN':
      return 0.84;
    case 'ADULT':
      return 0.94;
    case 'BABY':
    case 'EGG':
    default:
      return 0.72;
  }
}

export interface DrawDogSheetOptions {
  stage: EvolutionStage;
  behavior: BehaviorSnapshot;
  cx: number;
  groundY: number;
  timeSec: number;
  activeTrick?: TrickId | null;
  trickProgress?: number;
  musicBeatPulse?: number;
  scaleMultiplier?: number;
  forceFrame?: { row: number; col: number } | null;
}

/**
 * Draws the exact original dog sprite frame centered horizontally on its paws
 * and anchored vertically on the ground line (with zero cross-fade ghosting).
 */
export function drawDogSheet(
  ctx: CanvasRenderingContext2D,
  opts: DrawDogSheetOptions
): { jumpLiftPx: number } {
  if (!preparedSheet) {
    preloadDogSheet();
    return { jumpLiftPx: 0 };
  }

  const {
    stage,
    behavior,
    cx,
    groundY,
    timeSec,
    activeTrick = null,
    trickProgress = 0,
    musicBeatPulse = 0,
    scaleMultiplier = 1.0,
    forceFrame = null,
  } = opts;

  let row = 4;
  let col = 0;
  let facing = behavior.facing;
  let offsetY = behavior.bobY + behavior.jumpOffsetY;
  let sx = behavior.scaleX;
  let sy = behavior.scaleY;

  // Map BehaviorSnapshot -> exact approved sprite-sheet frames
  if (forceFrame) {
    row = forceFrame.row;
    col = forceFrame.col;
  } else if (activeTrick) {
    facing = 1;
    if (activeTrick === 'sit') {
      // Row 3 frames 1-3 (sit_lick)
      const picked = pickWeightedCol('sit_lick', trickProgress * 0.95, false);
      row = picked.row;
      col = picked.col;
    } else if (activeTrick === 'wave') {
      // Friendly raised-paw peak frame from Row 2 with cheerful hop
      row = 1;
      col = 3;
      offsetY = -Math.sin(trickProgress * Math.PI) * 14;
      sx = 1 + Math.sin(trickProgress * Math.PI * 2) * 0.04;
      sy = 1 - Math.sin(trickProgress * Math.PI * 2) * 0.04;
    } else if (activeTrick === 'spin') {
      // Playful spin using flipX across Row 2 happy pose
      row = 1;
      col = 2;
      facing = Math.cos(trickProgress * Math.PI * 4) >= 0 ? 1 : -1;
      offsetY = -Math.sin(trickProgress * Math.PI) * 20;
    } else if (activeTrick === 'bow') {
      // Low bow pose using Row 4 frame 1 stretched gently
      row = 3;
      col = 0;
      const bow = Math.sin(trickProgress * Math.PI);
      sx = 1 + bow * 0.07;
      sy = 1 - bow * 0.06;
    }
  } else {
    switch (behavior.clip) {
      case 'WALK': {
        const picked = pickWeightedCol('walk', behavior.stateElapsedSec, true);
        row = picked.row;
        col = picked.col;
        break;
      }
      case 'HAPPY_JUMP': {
        const picked = pickWeightedCol('play', behavior.stateElapsedSec, true);
        row = picked.row;
        col = picked.col;
        break;
      }
      case 'HUNGRY': {
        // Ping-pong frames 4-6 with bone bubble intact
        const picked = pickWeightedCol('hungry', behavior.stateElapsedSec, true);
        row = picked.row;
        col = picked.col;
        break;
      }
      case 'SICK': {
        // Static at center, cycling Row 4 (clean frames + swirl) slowly
        const seq = [0, 1, 2, 3, 4, 5, 4, 3, 2, 1];
        const idx = Math.floor(behavior.stateElapsedSec * 1.4) % seq.length;
        row = 3;
        col = seq[idx];
        facing = 1;
        offsetY = 0;
        break;
      }
      case 'SLEEPING_FRAME': {
        // Clean eyes-closed sleeping pose (Row 4, column 4 / index 3) — NO scribble!
        row = 3;
        col = 3;
        offsetY = 0;
        break;
      }
      case 'IDLE_SITTING':
      default: {
        row = 4;
        col = stepIdleCol(timeSec);
        break;
      }
    }
  }

  // Subtle music beat groove (only when healthy & awake)
  if (musicBeatPulse > 0.01 && behavior.clip !== 'SICK' && behavior.clip !== 'SLEEPING_FRAME') {
    offsetY -= musicBeatPulse * 5;
    sx *= 1 + musicBeatPulse * 0.03;
    sy *= 1 - musicBeatPulse * 0.03;
  }

  const frameObj = preparedSheet.frames[row]?.[col] ?? preparedSheet.frames[4][0];
  const drawScale = getStageScale(stage) * scaleMultiplier;

  ctx.save();
  ctx.translate(cx, groundY + offsetY);
  ctx.scale(facing * sx, sy);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    frameObj.canvas,
    -ANCHOR_X * drawScale,
    -GROUND_Y * drawScale,
    ALIGNED_W * drawScale,
    ALIGNED_H * drawScale
  );
  ctx.restore();

  const nativeLift = frameObj.metrics.jumpOffsetPx * drawScale;
  return { jumpLiftPx: Math.max(0, -offsetY + nativeLift) };
}
