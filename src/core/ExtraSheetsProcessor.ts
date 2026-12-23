// Loads and processes the additional uploaded sprite sheets:
// - New 4x4 walk sheet (black BG)
// - New 4x4 jump sheet (black BG)
// - New 4x4 run sheet (black BG)
// - 1x6 Education teacher mascot sheet (black BG)
// - Two 4x3 360° turnaround sheets (white BG)
// Zero artwork redrawn; backgrounds removed strictly via outer-edge flood fill.

import { ALIGNED_H, ALIGNED_W, ANCHOR_X, GROUND_Y } from './DogSheetProcessor';

export const WALK_SHEET_URL = '/assets/aistudio/dog_baby_walk_b3c5f44b.jpg';
export const JUMP_SHEET_URL = '/assets/aistudio/dog_baby_jump_1b2ec385.jpg';
export const RUN_SHEET_URL = '/assets/aistudio/dog_baby_run_673d51b6.jpg';
export const EDUCATION_SHEET_URL = '/assets/aistudio/Education_ca6a0411.jpg';
export const TURN_A_SHEET_URL = '/assets/aistudio/file_0000000035648211a54ab5a76ff0623a_742aefca.png';
export const TURN_B_SHEET_URL = '/assets/aistudio/file_0000000023808211b0ee4134ef19de1c_45d0fbb1.png';

export interface ProcessedExtraFrame {
  canvas: HTMLCanvasElement;
  bodyHeight: number;
  jumpOffsetPx: number;
}

export interface ExtraDogSheets {
  walk: ProcessedExtraFrame[]; // 16 frames (4x4, row-major)
  jump: ProcessedExtraFrame[]; // 16 frames (4x4, row-major)
  run: ProcessedExtraFrame[]; // 16 frames (4x4, row-major)
  turnA: ProcessedExtraFrame[]; // 12 frames (4x3, clockwise 360°)
  turnB: ProcessedExtraFrame[]; // 12 frames (4x3, happy clockwise 360°)
}

export interface EducationSheet {
  frames: HTMLCanvasElement[]; // 6 frames (1x6)
  frameW: number;
  frameH: number;
}

// Target standing dog body height inside the shared 204x224 aligned canvas
// (matches the original 6x5 dog sheet's resting sitting/walking proportions).
const TARGET_DOG_BODY_HEIGHT = 138;

/**
 * Flood-fills opaque white background from the outer edges only,
 * preserving white fur, highlights, eyes, and bell reflections inside outlines.
 */
function removeOuterWhiteBg(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  // Verify outer edges are predominantly white/light
  let lightEdges = 0;
  let checked = 0;
  for (let x = 0; x < w; x += 8) {
    for (const y of [0, h - 1]) {
      const i = (y * w + x) * 4;
      checked++;
      if (d[i + 3] > 200 && d[i] >= 236 && d[i + 1] >= 236 && d[i + 2] >= 236) lightEdges++;
    }
  }
  if (lightEdges / Math.max(1, checked) < 0.4) return;

  const visited = new Uint8Array(w * h);
  const stack: number[] = [];

  const pushIfWhite = (x: number, y: number) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    const p = idx * 4;
    if (d[p + 3] > 16 && d[p] >= 232 && d[p + 1] >= 232 && d[p + 2] >= 232) {
      visited[idx] = 1;
      stack.push(idx);
    }
  };

  for (let x = 0; x < w; x++) {
    pushIfWhite(x, 0);
    pushIfWhite(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    pushIfWhite(0, y);
    pushIfWhite(w - 1, y);
  }

  while (stack.length > 0) {
    const idx = stack.pop()!;
    d[idx * 4 + 3] = 0;
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) pushIfWhite(x - 1, y);
    if (x < w - 1) pushIfWhite(x + 1, y);
    if (y > 0) pushIfWhite(x, y - 1);
    if (y < h - 1) pushIfWhite(x, y + 1);
  }

  ctx.putImageData(img, 0, 0);
}

/**
 * Flood-fills solid black background from the outer edges only (for JPEG sheets),
 * keeping dark interior features (eyes, nose, graduation cap, outlines) completely intact.
 */
function removeOuterBlackBg(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  maxChannel: number
): void {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const visited = new Uint8Array(w * h);
  const stack: number[] = [];

  const pushIfDark = (x: number, y: number) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    const p = idx * 4;
    if (d[p + 3] > 16 && d[p] <= maxChannel && d[p + 1] <= maxChannel && d[p + 2] <= maxChannel) {
      visited[idx] = 1;
      stack.push(idx);
    }
  };

  for (let x = 0; x < w; x++) {
    pushIfDark(x, 0);
    pushIfDark(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    pushIfDark(0, y);
    pushIfDark(w - 1, y);
  }

  while (stack.length > 0) {
    const idx = stack.pop()!;
    d[idx * 4 + 3] = 0;
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) pushIfDark(x - 1, y);
    if (x < w - 1) pushIfDark(x + 1, y);
    if (y > 0) pushIfDark(x, y - 1);
    if (y < h - 1) pushIfDark(x, y + 1);
  }

  ctx.putImageData(img, 0, 0);
}

/**
 * Adds a crisp subtle comic outline around the transparent cutout silhouette
 * so black-background JPEG sprites retain the exact bold dark contour of the PNG sheets.
 */
function addCrispOutline(
  src: HTMLCanvasElement,
  radius = 2.4,
  color = '#24170e'
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = src.width;
  out.height = src.height;
  const ctx = out.getContext('2d')!;

  const mask = document.createElement('canvas');
  mask.width = src.width;
  mask.height = src.height;
  const mctx = mask.getContext('2d')!;
  mctx.drawImage(src, 0, 0);
  mctx.globalCompositeOperation = 'source-in';
  mctx.fillStyle = color;
  mctx.fillRect(0, 0, mask.width, mask.height);

  const steps = 10;
  for (let i = 0; i < steps; i++) {
    const a = (Math.PI * 2 * i) / steps;
    ctx.drawImage(mask, Math.cos(a) * radius, Math.sin(a) * radius);
  }
  ctx.drawImage(src, 0, 0);
  return out;
}

interface RawCellMeasure {
  canvas: HTMLCanvasElement;
  pawCenterX: number;
  groundBottomY: number;
  bodyTopY: number;
  bodyHeight: number;
}

function measureLargestComponent(canvas: HTMLCanvasElement): RawCellMeasure {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  const total = w * h;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let bestCount = 0;
  let bestPixels: Int32Array | null = null;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const start = y * w + x;
      if (visited[start] || d[start * 4 + 3] < 40) continue;
      let head = 0;
      let tail = 0;
      queue[tail++] = start;
      visited[start] = 1;
      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % w;
        const cy = (cur - cx) / w;
        if (cx > 0) {
          const n = cur - 1;
          if (!visited[n] && d[n * 4 + 3] >= 40) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cx < w - 1) {
          const n = cur + 1;
          if (!visited[n] && d[n * 4 + 3] >= 40) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cy > 0) {
          const n = cur - w;
          if (!visited[n] && d[n * 4 + 3] >= 40) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cy < h - 1) {
          const n = cur + w;
          if (!visited[n] && d[n * 4 + 3] >= 40) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
      }
      if (tail > bestCount) {
        bestCount = tail;
        bestPixels = queue.slice(0, tail);
      }
    }
  }

  if (!bestPixels || bestCount === 0) {
    return {
      canvas,
      pawCenterX: w / 2,
      groundBottomY: h - 1,
      bodyTopY: 0,
      bodyHeight: h,
    };
  }

  let bodyTopY = h;
  let groundBottomY = 0;
  for (let i = 0; i < bestCount; i++) {
    const idx = bestPixels[i];
    const py = Math.floor(idx / w);
    if (py < bodyTopY) bodyTopY = py;
    if (py > groundBottomY) groundBottomY = py;
  }

  const bodyHeight = Math.max(1, groundBottomY - bodyTopY + 1);
  const pawBandTop = groundBottomY - Math.max(6, Math.round(bodyHeight * 0.24));
  let pawMinX = w;
  let pawMaxX = 0;
  for (let i = 0; i < bestCount; i++) {
    const idx = bestPixels[i];
    const px = idx % w;
    const py = (idx - px) / w;
    if (py >= pawBandTop) {
      if (px < pawMinX) pawMinX = px;
      if (px > pawMaxX) pawMaxX = px;
    }
  }

  return {
    canvas,
    pawCenterX: (pawMinX + pawMaxX) / 2,
    groundBottomY,
    bodyTopY,
    bodyHeight,
  };
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${url}`));
    img.src = url;
  });
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] || 1;
}

async function processDogGridSheet(
  url: string,
  cols: number,
  rows: number,
  bgMode: 'black' | 'white',
  options?: {
    blackThreshold?: number;
    preserveJumpFromGroundedIndices?: number[];
    targetHeight?: number;
    outlineRadius?: number;
  }
): Promise<ProcessedExtraFrame[]> {
  const img = await loadImage(url);
  const sheetW = img.naturalWidth;
  const sheetH = img.naturalHeight;

  const sheetCanvas = document.createElement('canvas');
  sheetCanvas.width = sheetW;
  sheetCanvas.height = sheetH;
  const sctx = sheetCanvas.getContext('2d', { willReadFrequently: true })!;
  sctx.drawImage(img, 0, 0);

  if (bgMode === 'white') {
    removeOuterWhiteBg(sctx, sheetW, sheetH);
  } else {
    removeOuterBlackBg(sctx, sheetW, sheetH, options?.blackThreshold ?? 22);
  }

  const raw: RawCellMeasure[] = [];
  for (let r = 0; r < rows; r++) {
    const y0 = Math.round((r * sheetH) / rows);
    const y1 = Math.round(((r + 1) * sheetH) / rows);
    const ch = y1 - y0;
    for (let c = 0; c < cols; c++) {
      const x0 = Math.round((c * sheetW) / cols);
      const x1 = Math.round(((c + 1) * sheetW) / cols);
      const cw = x1 - x0;

      const cell = document.createElement('canvas');
      cell.width = cw;
      cell.height = ch;
      const cctx = cell.getContext('2d', { willReadFrequently: true })!;
      cctx.drawImage(sheetCanvas, x0, y0, cw, ch, 0, 0, cw, ch);

      const finalCell =
        bgMode === 'black'
          ? addCrispOutline(cell, options?.outlineRadius ?? 2.4, '#23160d')
          : cell;

      raw.push(measureLargestComponent(finalCell));
    }
  }

  const refIndices = options?.preserveJumpFromGroundedIndices;
  const refHeights = refIndices
    ? refIndices.map((idx) => raw[idx]?.bodyHeight ?? raw[0].bodyHeight)
    : raw.map((m) => m.bodyHeight);
  const refBodyH = median(refHeights);
  const scale = (options?.targetHeight ?? TARGET_DOG_BODY_HEIGHT) / Math.max(1, refBodyH);

  return raw.map((m) => {
    const aligned = document.createElement('canvas');
    aligned.width = ALIGNED_W;
    aligned.height = ALIGNED_H;
    const actx = aligned.getContext('2d')!;
    actx.imageSmoothingEnabled = true;
    actx.imageSmoothingQuality = 'high';

    const drawW = m.canvas.width * scale;
    const drawH = m.canvas.height * scale;
    const drawX = Math.round(ANCHOR_X - m.pawCenterX * scale);
    const drawY = Math.round(GROUND_Y - m.groundBottomY * scale);

    actx.drawImage(m.canvas, drawX, drawY, drawW, drawH);

    return {
      canvas: aligned,
      bodyHeight: m.bodyHeight * scale,
      jumpOffsetPx: 0,
    };
  });
}

let extraSheetsPromise: Promise<ExtraDogSheets> | null = null;

export function loadExtraDogSheets(): Promise<ExtraDogSheets> {
  if (extraSheetsPromise) return extraSheetsPromise;

  extraSheetsPromise = Promise.all([
    processDogGridSheet(WALK_SHEET_URL, 4, 4, 'black', {
      blackThreshold: 24,
      targetHeight: 132,
      outlineRadius: 2.3,
    }),
    processDogGridSheet(JUMP_SHEET_URL, 4, 4, 'black', {
      blackThreshold: 24,
      preserveJumpFromGroundedIndices: [0, 1, 2, 11, 12, 13, 14, 15],
      targetHeight: 132,
      outlineRadius: 2.3,
    }),
    processDogGridSheet(RUN_SHEET_URL, 4, 4, 'black', {
      blackThreshold: 24,
      targetHeight: 132,
      outlineRadius: 2.3,
    }),
    processDogGridSheet(TURN_A_SHEET_URL, 4, 3, 'white', {
      targetHeight: 136,
    }),
    processDogGridSheet(TURN_B_SHEET_URL, 4, 3, 'white', {
      targetHeight: 136,
    }),
  ]).then(([walk, jump, run, turnA, turnB]) => ({
    walk,
    jump,
    run,
    turnA,
    turnB,
  }));

  return extraSheetsPromise;
}

let educationSheetPromise: Promise<EducationSheet> | null = null;

export function loadEducationSheet(): Promise<EducationSheet> {
  if (educationSheetPromise) return educationSheetPromise;

  educationSheetPromise = loadImage(EDUCATION_SHEET_URL).then((img) => {
    const W = img.naturalWidth;
    const H = img.naturalHeight;
    const cols = 6;

    const full = document.createElement('canvas');
    full.width = W;
    full.height = H;
    const fctx = full.getContext('2d', { willReadFrequently: true })!;
    fctx.drawImage(img, 0, 0);
    // Tight threshold preserves the dark charcoal graduation cap cleanly!
    removeOuterBlackBg(fctx, W, H, 14);

    // Measure tight vertical bounds across all 6 frames so teacher stands consistently
    const rawCells: HTMLCanvasElement[] = [];
    let minTop = H;
    let maxBot = 0;

    for (let c = 0; c < cols; c++) {
      const x0 = Math.round((c * W) / cols);
      const x1 = Math.round(((c + 1) * W) / cols);
      const cw = x1 - x0;

      const cell = document.createElement('canvas');
      cell.width = cw;
      cell.height = H;
      const cctx = cell.getContext('2d', { willReadFrequently: true })!;
      cctx.drawImage(full, x0, 0, cw, H, 0, 0, cw, H);

      const d = cctx.getImageData(0, 0, cw, H).data;
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < cw; x++) {
          if (d[(y * cw + x) * 4 + 3] > 32) {
            if (y < minTop) minTop = y;
            if (y > maxBot) maxBot = y;
          }
        }
      }
      rawCells.push(cell);
    }

    const pad = 12;
    const cropTop = Math.max(0, minTop - pad);
    const cropH = Math.min(H - cropTop, maxBot - minTop + 1 + pad * 2);
    const outW = 180;
    const outH = 180;

    const frames = rawCells.map((cell) => {
      const trimmed = document.createElement('canvas');
      trimmed.width = cell.width;
      trimmed.height = cropH;
      trimmed.getContext('2d')!.drawImage(cell, 0, cropTop, cell.width, cropH, 0, 0, cell.width, cropH);

      const outlined = addCrispOutline(trimmed, 2.0, '#1e1610');
      const m = measureLargestComponent(outlined);

      const fit = Math.min((outW - 18) / trimmed.width, (outH - 18) / cropH);
      const out = document.createElement('canvas');
      out.width = outW;
      out.height = outH;
      const octx = out.getContext('2d')!;
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = 'high';

      const drawW = outlined.width * fit;
      const drawH = outlined.height * fit;
      const drawX = Math.round(outW / 2 - m.pawCenterX * fit);
      const drawY = Math.round(outH - 10 - m.groundBottomY * fit);
      octx.drawImage(outlined, drawX, drawY, drawW, drawH);
      return out;
    });

    return { frames, frameW: outW, frameH: outH };
  });

  return educationSheetPromise;
}

export const ACTION_MASCOT_SHEET_URL = '/assets/aistudio/1798008330863_8a78e21a.png';
export const HAPPY_MASCOT_SHEET_URL = '/assets/aistudio/1798008551862_d08db9b2.png';
export const EAT_MASCOT_SHEET_URL = '/assets/aistudio/1798023652319_d5db738c.png';
export const DRINK_MASCOT_SHEET_URL = '/assets/aistudio/1798023646386_4489f720.png';
export const NO_MASCOT_SHEET_URL = '/assets/aistudio/1798023601002_3935798c.png';

export interface MascotActionSheets {
  eat: HTMLCanvasElement[];       // 24 frames (4x6 of 319.png)
  drink: HTMLCanvasElement[];     // 24 frames (4x6 of 386.png)
  no: HTMLCanvasElement[];        // 24 frames (4x6 of 002.png)
  injection: HTMLCanvasElement[]; // 6 frames (row 2 of 863.png)
  music: HTMLCanvasElement[];     // 6 frames (row 3 of 863.png)
  happy: HTMLCanvasElement[];     // 6 frames (row 0 of 862.png)
}

/**
 * Finds contiguous horizontal bands of visible sprite content (handles sheets
 * with extra empty padding below the populated rows without mis-slicing).
 */
function detectHorizontalBands(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  expectedMinBands: number
): Array<{ y0: number; y1: number }> {
  const data = ctx.getImageData(0, 0, w, h).data;
  const rowHasInk = new Uint8Array(h);
  for (let y = 0; y < h; y++) {
    let count = 0;
    const base = y * w * 4;
    for (let x = 0; x < w; x++) {
      const a = data[base + x * 4 + 3];
      if (a > 40) {
        count++;
        if (count > 8) {
          rowHasInk[y] = 1;
          break;
        }
      }
    }
  }

  const rawBands: Array<{ y0: number; y1: number }> = [];
  let inBand = false;
  let start = 0;
  for (let y = 0; y < h; y++) {
    if (rowHasInk[y] && !inBand) {
      inBand = true;
      start = y;
    } else if (!rowHasInk[y] && inBand) {
      inBand = false;
      if (y - start >= 24) rawBands.push({ y0: start, y1: y });
    }
  }
  if (inBand && h - start >= 24) {
    rawBands.push({ y0: start, y1: h });
  }

  if (rawBands.length >= expectedMinBands) {
    return rawBands.slice(0, expectedMinBands);
  }
  // Safe fallback: slice equally into expectedMinBands rows
  return Array.from({ length: expectedMinBands }, (_, r) => ({
    y0: Math.round((r * h) / expectedMinBands),
    y1: Math.round(((r + 1) * h) / expectedMinBands),
  }));
}

function sliceNormalizedRow(
  sheetCanvas: HTMLCanvasElement,
  y0: number,
  y1: number,
  cols: number,
  outSize = 160
): HTMLCanvasElement[] {
  const sheetW = sheetCanvas.width;
  const rawH = Math.max(1, y1 - y0);
  const pad = 4;
  const sy = Math.max(0, y0 - pad);
  const sh = Math.min(sheetCanvas.height - sy, rawH + pad * 2);

  const frames: HTMLCanvasElement[] = [];
  for (let c = 0; c < cols; c++) {
    const x0 = Math.round((c * sheetW) / cols);
    const x1 = Math.round(((c + 1) * sheetW) / cols);
    const cw = Math.max(1, x1 - x0);

    const cell = document.createElement('canvas');
    cell.width = cw;
    cell.height = sh;
    const cctx = cell.getContext('2d', { willReadFrequently: true })!;
    cctx.drawImage(sheetCanvas, x0, sy, cw, sh, 0, 0, cw, sh);

    // Measure tight alpha bbox so floating mascot stays centered and consistent
    const d = cctx.getImageData(0, 0, cw, sh).data;
    let minX = cw;
    let maxX = 0;
    let minY = sh;
    let maxY = 0;
    let found = false;
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < cw; x++) {
        if (d[(y * cw + x) * 4 + 3] > 32) {
          found = true;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    const out = document.createElement('canvas');
    out.width = outSize;
    out.height = outSize;
    const octx = out.getContext('2d')!;
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';

    if (found) {
      const bw = Math.max(1, maxX - minX + 1);
      const bh = Math.max(1, maxY - minY + 1);
      const fit = Math.min((outSize - 14) / bw, (outSize - 14) / bh);
      const dw = bw * fit;
      const dh = bh * fit;
      octx.drawImage(
        cell,
        minX,
        minY,
        bw,
        bh,
        (outSize - dw) / 2,
        (outSize - dh) / 2,
        dw,
        dh
      );
    }
    frames.push(out);
  }
  return frames;
}

/**
 * Slices a uniform cols x rows sprite sheet using a single shared scale across
 * all frames so round-body characters never pulse or jitter when sparkles,
 * straws, or motion lines appear in individual frames.
 */
function sliceUniformGrid(
  sheetCanvas: HTMLCanvasElement,
  cols: number,
  rows: number,
  outSize = 192
): HTMLCanvasElement[] {
  const sheetW = sheetCanvas.width;
  const sheetH = sheetCanvas.height;
  const cellW = sheetW / cols;
  const cellH = sheetH / rows;
  const fit = Math.min((outSize - 8) / cellW, (outSize - 8) / cellH);
  const dw = cellW * fit;
  const dh = cellH * fit;
  const dx = (outSize - dw) / 2;
  const dy = (outSize - dh) / 2;

  const frames: HTMLCanvasElement[] = [];
  for (let r = 0; r < rows; r++) {
    const y0 = Math.round(r * cellH);
    const ch = Math.round((r + 1) * cellH) - y0;
    for (let c = 0; c < cols; c++) {
      const x0 = Math.round(c * cellW);
      const cw = Math.round((c + 1) * cellW) - x0;

      const out = document.createElement('canvas');
      out.width = outSize;
      out.height = outSize;
      const octx = out.getContext('2d')!;
      octx.imageSmoothingEnabled = true;
      octx.imageSmoothingQuality = 'high';
      octx.drawImage(sheetCanvas, x0, y0, cw, ch, dx, dy, dw, dh);
      frames.push(out);
    }
  }
  return frames;
}

function loadTransparentSheetCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  removeOuterWhiteBg(ctx, canvas.width, canvas.height);
  return canvas;
}

let mascotActionPromise: Promise<MascotActionSheets> | null = null;

export function loadMascotActionSheets(): Promise<MascotActionSheets> {
  if (mascotActionPromise) return mascotActionPromise;

  mascotActionPromise = Promise.all([
    loadImage(ACTION_MASCOT_SHEET_URL),
    loadImage(HAPPY_MASCOT_SHEET_URL),
    loadImage(EAT_MASCOT_SHEET_URL),
    loadImage(DRINK_MASCOT_SHEET_URL),
    loadImage(NO_MASCOT_SHEET_URL),
  ]).then(([actionImg, happyImg, eatImg, drinkImg, noImg]) => {
    const aCanvas = loadTransparentSheetCanvas(actionImg);
    const actx = aCanvas.getContext('2d', { willReadFrequently: true })!;
    const bands = detectHorizontalBands(actx, aCanvas.width, aCanvas.height, 4);
    const injection = sliceNormalizedRow(aCanvas, bands[2].y0, bands[2].y1, 6);
    const music = sliceNormalizedRow(aCanvas, bands[3].y0, bands[3].y1, 6);

    const hCanvas = loadTransparentSheetCanvas(happyImg);
    const hctx = hCanvas.getContext('2d', { willReadFrequently: true })!;
    const hBands = detectHorizontalBands(hctx, hCanvas.width, hCanvas.height, 1);
    const happy = sliceNormalizedRow(hCanvas, hBands[0].y0, hBands[0].y1, 6);

    const eat = sliceUniformGrid(loadTransparentSheetCanvas(eatImg), 6, 4);
    const drink = sliceUniformGrid(loadTransparentSheetCanvas(drinkImg), 6, 4);
    const no = sliceUniformGrid(loadTransparentSheetCanvas(noImg), 6, 4);

    return { eat, drink, no, injection, music, happy };
  });

  return mascotActionPromise;
}

/* -------------------------------------------------------------------------- */
/* TEENAGE DOG SPRITE SHEET (2112x1056 transparent RGBA, 6 rows)              */
/* Row 0: Walk (6f)                                                           */
/* Row 1: Run (6f)                                                            */
/* Row 2: Jump (12f, arc preserved via shared row baseline)                   */
/* Row 3: Turnaround 360° (8f: front, 3/4R, profR, rearR, back, rearL, profL, 3/4L) */
/* Row 4: Sleeping (8f, breathing loop facing right)                          */
/* Row 5: Sick (6f, droopy panting loop facing right)                         */
/* -------------------------------------------------------------------------- */

export const TEEN_DOG_SHEET_URL = '/assets/aistudio/teendogsheetfixed_36fc3e7c.png';

export interface TeenDogSheets {
  walk: ProcessedExtraFrame[];  // 6 frames
  run: ProcessedExtraFrame[];   // 6 frames
  jump: ProcessedExtraFrame[];  // 12 frames
  turn: ProcessedExtraFrame[];  // 8 frames
  sleep: ProcessedExtraFrame[]; // 8 frames
  sick: ProcessedExtraFrame[];  // 6 frames
}

interface TeenFrameBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  pawCenterX: number;
}

function detectAlphaSpans(
  flags: Uint8Array,
  minSpan: number
): Array<{ start: number; end: number }> {
  const spans: Array<{ start: number; end: number }> = [];
  let inSpan = false;
  let start = 0;
  for (let i = 0; i < flags.length; i++) {
    if (flags[i] && !inSpan) {
      inSpan = true;
      start = i;
    } else if (!flags[i] && inSpan) {
      inSpan = false;
      if (i - start >= minSpan) spans.push({ start, end: i });
    }
  }
  if (inSpan && flags.length - start >= minSpan) {
    spans.push({ start, end: flags.length });
  }
  return spans;
}

function sliceTeenRow(
  sheetCanvas: HTMLCanvasElement,
  data: Uint8ClampedArray,
  sheetW: number,
  y0: number,
  y1: number,
  scale: number,
  options?: {
    preserveBaselineFraction?: number;
    anchorByBottomBand?: boolean;
  }
): ProcessedExtraFrame[] {
  const colHas = new Uint8Array(sheetW);
  for (let y = y0; y < y1; y++) {
    const base = y * sheetW * 4;
    for (let x = 0; x < sheetW; x++) {
      if (data[base + x * 4 + 3] > 20) colHas[x] = 1;
    }
  }

  const colSpans = detectAlphaSpans(colHas, 12);
  const bounds: TeenFrameBounds[] = colSpans.map(({ start, end }) => {
    let minX = end;
    let maxX = start;
    let minY = y1;
    let maxY = y0;
    for (let y = y0; y < y1; y++) {
      const base = y * sheetW * 4;
      for (let x = start; x < end; x++) {
        if (data[base + x * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    let anchorX = (minX + maxX) / 2;
    if (options?.anchorByBottomBand) {
      const fh = Math.max(1, maxY - minY + 1);
      const bandTop = maxY - Math.max(6, Math.round(fh * 0.24));
      let pMinX = maxX;
      let pMaxX = minX;
      for (let y = Math.max(minY, bandTop); y <= maxY; y++) {
        const base = y * sheetW * 4;
        for (let x = minX; x <= maxX; x++) {
          if (data[base + x * 4 + 3] > 20) {
            if (x < pMinX) pMinX = x;
            if (x > pMaxX) pMaxX = x;
          }
        }
      }
      anchorX = (pMinX + pMaxX) / 2;
    }

    return { minX, maxX, minY, maxY, pawCenterX: anchorX };
  });

  const groundFixedY =
    options?.preserveBaselineFraction !== undefined
      ? y0 + (y1 - y0) * options.preserveBaselineFraction
      : null;

  return bounds.map((b) => {
    const bw = Math.max(1, b.maxX - b.minX + 1);
    const bh = Math.max(1, b.maxY - b.minY + 1);
    const dw = bw * scale;
    const dh = bh * scale;
    const dx = Math.round(ANCHOR_X - (b.pawCenterX - b.minX) * scale);

    let dy: number;
    let jumpOffsetPx = 0;
    if (groundFixedY !== null) {
      const lift = (groundFixedY - b.maxY) * scale;
      dy = Math.round(GROUND_Y - lift - dh);
      jumpOffsetPx = Math.max(0, lift);
    } else {
      dy = Math.round(GROUND_Y - dh);
    }

    const out = document.createElement('canvas');
    out.width = ALIGNED_W;
    out.height = ALIGNED_H;
    const octx = out.getContext('2d')!;
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(sheetCanvas, b.minX, b.minY, bw, bh, dx, dy, dw, dh);

    return {
      canvas: out,
      bodyHeight: dh,
      jumpOffsetPx,
    };
  });
}

let teenDogSheetsPromise: Promise<TeenDogSheets> | null = null;

export function loadTeenDogSheets(): Promise<TeenDogSheets> {
  if (teenDogSheetsPromise) return teenDogSheetsPromise;

  teenDogSheetsPromise = loadImage(TEEN_DOG_SHEET_URL).then((img) => {
    const W = img.naturalWidth;
    const H = img.naturalHeight;

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0);

    const data = ctx.getImageData(0, 0, W, H).data;
    const rowHas = new Uint8Array(H);
    for (let y = 0; y < H; y++) {
      const base = y * W * 4;
      for (let x = 0; x < W; x++) {
        if (data[base + x * 4 + 3] > 20) {
          rowHas[y] = 1;
          break;
        }
      }
    }

    const rowSpans = detectAlphaSpans(rowHas, 24);
    const getRow = (idx: number, fallbackRows = 6) => {
      if (rowSpans.length >= 6 && rowSpans[idx]) {
        return { y0: rowSpans[idx].start, y1: rowSpans[idx].end };
      }
      return {
        y0: Math.round((idx * H) / fallbackRows),
        y1: Math.round(((idx + 1) * H) / fallbackRows),
      };
    };

    const rWalk = getRow(0);
    const rRun = getRow(1);
    const rJump = getRow(2);
    const rTurn = getRow(3);
    const rSleep = getRow(4);
    const rSick = getRow(5);

    // Body-size-matched per-row scales so every action shares identical proportions
    // inside the 204x224 aligned frame (no shrinking/growing between rows).
    const walk = sliceTeenRow(canvas, data, W, rWalk.y0, rWalk.y1, 1.34);
    const run = sliceTeenRow(canvas, data, W, rRun.y0, rRun.y1, 1.65);
    const jump = sliceTeenRow(canvas, data, W, rJump.y0, rJump.y1, 1.42, {
      preserveBaselineFraction: 0.99,
    });
    const turn = sliceTeenRow(canvas, data, W, rTurn.y0, rTurn.y1, 0.94, {
      anchorByBottomBand: true,
    });
    const sleep = sliceTeenRow(canvas, data, W, rSleep.y0, rSleep.y1, 1.08);
    const sick = sliceTeenRow(canvas, data, W, rSick.y0, rSick.y1, 1.08);

    return { walk, run, jump, turn, sleep, sick };
  });

  return teenDogSheetsPromise;
}
