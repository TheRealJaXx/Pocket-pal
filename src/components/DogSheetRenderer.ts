// Reusable canvas renderer for the original 1024x1024 (6x5) dog sprite sheet
// plus the new walk, jump, run, and 360° turnaround sprite sheets.
// Zero redrawing, zero cross-fade ghosting, exact paw-center & ground-line anchor.

import {
  ALIGNED_H,
  ALIGNED_W,
  ANCHOR_X,
  DOG_ANIMATIONS,
  GROUND_Y,
  loadPreparedDogSheet,
  type PreparedDogSheet,
} from '../core/DogSheetProcessor';
import {
  loadExtraDogSheets,
  loadTeenDogSheets,
  type ExtraDogSheets,
  type ProcessedExtraFrame,
  type TeenDogSheets,
} from '../core/ExtraSheetsProcessor';
import type { BehaviorSnapshot, EvolutionStage } from '../core/types';

let preparedSheet: PreparedDogSheet | null = null;
let extraSheets: ExtraDogSheets | null = null;
let teenSheets: TeenDogSheets | null = null;
let basePreloadStarted = false;
let extraPreloadStarted = false;
let teenPreloadStarted = false;

export function preloadDogSheet(): void {
  if (!basePreloadStarted) {
    basePreloadStarted = true;
    loadPreparedDogSheet()
      .then((res) => {
        preparedSheet = res;
      })
      .catch(() => {
        basePreloadStarted = false;
      });
  }
  if (!extraPreloadStarted) {
    extraPreloadStarted = true;
    loadExtraDogSheets()
      .then((res) => {
        extraSheets = res;
      })
      .catch(() => {
        extraPreloadStarted = false;
      });
  }
  if (!teenPreloadStarted) {
    teenPreloadStarted = true;
    loadTeenDogSheets()
      .then((res) => {
        teenSheets = res;
      })
      .catch(() => {
        teenPreloadStarted = false;
      });
  }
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
      return 0.86;
    case 'ADULT':
      return 0.98;
    case 'BABY':
    case 'EGG':
    default:
      return 0.62;
  }
}

export type DogOverrideAnim = 'walk' | 'run' | 'jump' | 'lie_down' | 'turnA' | 'turnB';

export interface DrawDogSheetOptions {
  stage: EvolutionStage;
  behavior: BehaviorSnapshot;
  cx: number;
  groundY: number;
  timeSec: number;
  musicBeatPulse?: number;
  scaleMultiplier?: number;
  forceFrame?: { row: number; col: number } | null;
  overrideAnim?: DogOverrideAnim | null;
  overrideFrameIdx?: number | null;
  overrideTurnAngle?: number | null;
  overrideFacing?: 1 | -1 | null;
  overrideOffsetY?: number | null;
}

/**
 * Draws the aligned dog sprite frame centered horizontally on its paws
 * and anchored vertically on the ground line (with zero cross-fade ghosting).
 */
export function drawDogSheet(
  ctx: CanvasRenderingContext2D,
  opts: DrawDogSheetOptions
): { jumpLiftPx: number } {
  if (!preparedSheet && !(opts.stage === 'TEEN' && teenSheets)) {
    preloadDogSheet();
    return { jumpLiftPx: 0 };
  }
  if (!extraSheets || !teenSheets) {
    preloadDogSheet();
  }

  const {
    stage,
    behavior,
    cx,
    groundY,
    timeSec,
    musicBeatPulse = 0,
    scaleMultiplier = 1.0,
    forceFrame = null,
    overrideAnim = null,
    overrideFrameIdx = null,
    overrideTurnAngle = null,
    overrideFacing = null,
    overrideOffsetY = null,
  } = opts;

  let facing: 1 | -1 = overrideFacing ?? behavior.facing;
  let offsetY = overrideOffsetY ?? behavior.bobY + behavior.jumpOffsetY;
  let sx = behavior.scaleX;
  let sy = behavior.scaleY;

  let chosenCanvas: HTMLCanvasElement | null = null;
  let nativeLiftRaw = 0;

  let row = 4;
  let col = 0;

  const pickExtra = (list: ProcessedExtraFrame[], idx: number): ProcessedExtraFrame => {
    const safeIdx = ((Math.floor(idx) % list.length) + list.length) % list.length;
    return list[safeIdx];
  };

  // Dedicated teenage dog sprite sheet path (walk, run, jump, turnaround, sleep, sick)
  if (stage === 'TEEN' && teenSheets) {
    if (overrideAnim === 'turnA' || overrideAnim === 'turnB') {
      // 360° turnaround frames carry exact facing angles — never mirror!
      facing = 1;
      sx = 1;
      sy = 1;
      let idx: number;
      if (overrideTurnAngle !== null) {
        // Teen row order: f0=front(pi/2), f1=3/4R, f2=profR(0), f3=rearR, f4=back, f5=rearL, f6=profL, f7=3/4L
        idx = ((Math.round(2 - (overrideTurnAngle / (Math.PI * 2)) * 8) % 8) + 8) % 8;
      } else {
        idx = overrideFrameIdx ?? Math.floor(timeSec * 6);
      }
      const frame = pickExtra(teenSheets.turn, idx);
      chosenCanvas = frame.canvas;
      nativeLiftRaw = frame.jumpOffsetPx;
    } else if (overrideAnim === 'lie_down') {
      facing = 1;
      sx = 1;
      sy = 1;
      offsetY = overrideOffsetY ?? 0;
      const step = Math.max(0, Math.min(3, Math.floor(overrideFrameIdx ?? 0)));
      const seq: ProcessedExtraFrame[] = [
        teenSheets.jump[teenSheets.jump.length - 1] ?? teenSheets.sleep[0],
        teenSheets.sleep[0],
        teenSheets.sleep[1] ?? teenSheets.sleep[0],
        teenSheets.sleep[2] ?? teenSheets.sleep[0],
      ];
      const frame = seq[step];
      chosenCanvas = frame.canvas;
      nativeLiftRaw = frame.jumpOffsetPx;
    } else if (overrideAnim === 'run') {
      const idx =
        overrideFrameIdx !== null
          ? overrideFrameIdx
          : Math.floor(behavior.stateElapsedSec * 12);
      const frame = pickExtra(teenSheets.run, idx);
      chosenCanvas = frame.canvas;
      nativeLiftRaw = frame.jumpOffsetPx;
    } else if (overrideAnim === 'walk') {
      const idx =
        overrideFrameIdx !== null
          ? overrideFrameIdx
          : Math.floor(behavior.stateElapsedSec * 9);
      const frame = pickExtra(teenSheets.walk, idx);
      chosenCanvas = frame.canvas;
      nativeLiftRaw = frame.jumpOffsetPx;
    } else if (overrideAnim === 'jump') {
      const idx =
        overrideFrameIdx !== null
          ? Math.max(0, Math.min(teenSheets.jump.length - 1, Math.floor(overrideFrameIdx)))
          : Math.floor(behavior.stateElapsedSec * 12);
      const frame = teenSheets.jump[idx] ?? teenSheets.jump[3];
      chosenCanvas = frame.canvas;
      nativeLiftRaw = frame.jumpOffsetPx;
    } else {
      switch (behavior.clip) {
        case 'WALK': {
          const frame = pickExtra(teenSheets.walk, Math.floor(behavior.stateElapsedSec * 9));
          chosenCanvas = frame.canvas;
          nativeLiftRaw = frame.jumpOffsetPx;
          break;
        }
        case 'HAPPY_JUMP': {
          const frame = pickExtra(teenSheets.jump, Math.floor(behavior.stateElapsedSec * 12));
          chosenCanvas = frame.canvas;
          nativeLiftRaw = frame.jumpOffsetPx;
          break;
        }
        case 'SICK': {
          const frame = pickExtra(teenSheets.sick, Math.floor(behavior.stateElapsedSec * 2.8));
          chosenCanvas = frame.canvas;
          nativeLiftRaw = frame.jumpOffsetPx;
          facing = 1;
          offsetY = 0;
          break;
        }
        case 'SLEEPING_FRAME': {
          const frame = pickExtra(teenSheets.sleep, Math.floor(timeSec * 2.2));
          chosenCanvas = frame.canvas;
          nativeLiftRaw = frame.jumpOffsetPx;
          facing = 1;
          offsetY = 0;
          break;
        }
        case 'HUNGRY': {
          // Cute attentive front pose with gentle eager bounce
          const frame = teenSheets.turn[0];
          chosenCanvas = frame.canvas;
          nativeLiftRaw = frame.jumpOffsetPx;
          facing = 1;
          const b = Math.abs(Math.sin(timeSec * 4.2));
          sx *= 1 + b * 0.025;
          sy *= 1 - b * 0.02;
          break;
        }
        case 'IDLE_SITTING':
        default: {
          // Front-facing happy teen dog with occasional gentle 3/4 glance left/right
          const cycle = timeSec % 9.0;
          let idleIdx = 0;
          if (cycle > 4.2 && cycle < 5.0) idleIdx = 1;
          else if (cycle > 7.4 && cycle < 8.2) idleIdx = 7;
          const frame = teenSheets.turn[idleIdx] ?? teenSheets.turn[0];
          chosenCanvas = frame.canvas;
          nativeLiftRaw = frame.jumpOffsetPx;
          facing = 1;
          const breathe = Math.sin(timeSec * 2.4) * 0.015;
          sx *= 1 - breathe * 0.5;
          sy *= 1 + breathe;
          break;
        }
      }
    }
  } else if (overrideAnim === 'turnA' || overrideAnim === 'turnB') {
    // 360° turnaround frames already carry true facing directions — never mirror!
    facing = 1;
    sx = 1;
    sy = 1;
    if (extraSheets) {
      const list = overrideAnim === 'turnA' ? extraSheets.turnA : extraSheets.turnB;
      const idx =
        overrideTurnAngle !== null
          ? Math.floor((((overrideTurnAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * list.length) % list.length
          : overrideFrameIdx ?? Math.floor(timeSec * 8);
      const frame = pickExtra(list, idx);
      chosenCanvas = frame.canvas;
      nativeLiftRaw = frame.jumpOffsetPx;
    } else {
      row = 4;
      col = 0;
    }
  } else if (overrideAnim === 'lie_down') {
    facing = 1;
    sx = 1;
    sy = 1;
    offsetY = overrideOffsetY ?? 0;
    row = 3;
    col = Math.max(0, Math.min(3, Math.floor(overrideFrameIdx ?? 0)));
  } else if (overrideAnim === 'run' && extraSheets) {
    const idx =
      overrideFrameIdx !== null
        ? overrideFrameIdx
        : Math.floor(behavior.stateElapsedSec * 16);
    const frame = pickExtra(extraSheets.run, idx);
    chosenCanvas = frame.canvas;
    nativeLiftRaw = frame.jumpOffsetPx;
  } else if (overrideAnim === 'walk' && extraSheets) {
    const idx =
      overrideFrameIdx !== null
        ? overrideFrameIdx
        : Math.floor(behavior.stateElapsedSec * 14);
    const frame = pickExtra(extraSheets.walk, idx);
    chosenCanvas = frame.canvas;
    nativeLiftRaw = frame.jumpOffsetPx;
  } else if (overrideAnim === 'jump' && extraSheets) {
    const idx =
      overrideFrameIdx !== null
        ? Math.max(0, Math.min(extraSheets.jump.length - 1, Math.floor(overrideFrameIdx)))
        : Math.floor(behavior.stateElapsedSec * 14);
    const frame = extraSheets.jump[idx] ?? extraSheets.jump[5];
    chosenCanvas = frame.canvas;
    nativeLiftRaw = frame.jumpOffsetPx;
  } else if (forceFrame) {
    row = forceFrame.row;
    col = forceFrame.col;
  } else {
    switch (behavior.clip) {
      case 'WALK': {
        if (extraSheets) {
          const frame = pickExtra(extraSheets.walk, Math.floor(behavior.stateElapsedSec * 14));
          chosenCanvas = frame.canvas;
          nativeLiftRaw = frame.jumpOffsetPx;
        } else {
          const picked = pickWeightedCol('walk', behavior.stateElapsedSec, true);
          row = picked.row;
          col = picked.col;
        }
        break;
      }
      case 'HAPPY_JUMP': {
        if (extraSheets) {
          const frame = pickExtra(extraSheets.jump, Math.floor(behavior.stateElapsedSec * 14));
          chosenCanvas = frame.canvas;
          nativeLiftRaw = frame.jumpOffsetPx;
        } else {
          const picked = pickWeightedCol('play', behavior.stateElapsedSec, true);
          row = picked.row;
          col = picked.col;
        }
        break;
      }
      case 'HUNGRY': {
        const picked = pickWeightedCol('hungry', behavior.stateElapsedSec, true);
        row = picked.row;
        col = picked.col;
        break;
      }
      case 'SICK': {
        const seq = [0, 1, 2, 3, 4, 5, 4, 3, 2, 1];
        const idx = Math.floor(behavior.stateElapsedSec * 1.4) % seq.length;
        row = 3;
        col = seq[idx];
        facing = 1;
        offsetY = 0;
        break;
      }
      case 'SLEEPING_FRAME': {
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

  // Subtle music beat groove (only when healthy, awake, and not turning/lying down)
  if (
    musicBeatPulse > 0.01 &&
    behavior.clip !== 'SICK' &&
    behavior.clip !== 'SLEEPING_FRAME' &&
    overrideAnim !== 'turnA' &&
    overrideAnim !== 'turnB' &&
    overrideAnim !== 'lie_down'
  ) {
    offsetY -= musicBeatPulse * 5;
    sx *= 1 + musicBeatPulse * 0.03;
    sy *= 1 - musicBeatPulse * 0.03;
  }

  if (!chosenCanvas && preparedSheet) {
    const frameObj = preparedSheet.frames[row]?.[col] ?? preparedSheet.frames[4][0];
    chosenCanvas = frameObj.canvas;
    nativeLiftRaw = frameObj.metrics.jumpOffsetPx;
  }
  if (!chosenCanvas) {
    return { jumpLiftPx: 0 };
  }

  const drawScale = getStageScale(stage) * scaleMultiplier;

  ctx.save();
  ctx.translate(cx, groundY + offsetY);
  ctx.scale(facing * sx, sy);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    chosenCanvas,
    -ANCHOR_X * drawScale,
    -GROUND_Y * drawScale,
    ALIGNED_W * drawScale,
    ALIGNED_H * drawScale
  );
  ctx.restore();

  const nativeLift = nativeLiftRaw * drawScale;
  return { jumpLiftPx: Math.max(0, -offsetY + nativeLift) };
}
