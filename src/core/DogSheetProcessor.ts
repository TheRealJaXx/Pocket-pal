// Exact sprite-sheet loader, outer-edge flood-fill background remover,
// paw/body anchor aligner, and per-frame duration animation config
// for the attached 1024x1024 6x5 dog sprite sheet (NO artwork redrawn).

export const DOG_SHEET_URL = '/assets/aistudio/1797837358305_3e4a96a5.png';
export const SHEET_W = 1024;
export const SHEET_H = 1024;
export const SHEET_COLS = 6;
export const SHEET_ROWS = 5;

// Shared aligned frame canvas dimensions (anchor is bottom-center at ground line)
export const ALIGNED_W = 204;
export const ALIGNED_H = 224;
export const ANCHOR_X = Math.floor(ALIGNED_W / 2); // 102
export const GROUND_Y = ALIGNED_H - 14; // 210

export type DogAnimName =
  | 'walk'
  | 'play'
  | 'sit_lick'
  | 'hungry'
  | 'lie_down'
  | 'sleep'
  | 'idle';

export interface CellMetrics {
  row: number;
  col: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  w: number;
  h: number;
  pawCenterX: number; // local to cell
  bodyMeanX: number; // local to cell
  groundBottomY: number; // local to cell
  bodyTopY: number; // local to cell
  bodyHeight: number;
  jumpOffsetPx: number; // preserved vertical lift for row 2 (index 1)
  componentPixels: number;
}

export interface AlignedFrame {
  row: number;
  col: number;
  canvas: HTMLCanvasElement;
  metrics: CellMetrics;
}

export interface PreparedDogSheet {
  frames: AlignedFrame[][]; // [row][col]
  removedWhiteBg: boolean;
  sheetCanvas: HTMLCanvasElement;
  row2GroundY: number;
}

export interface AnimFrameSpec {
  row: number; // 0-based
  col: number; // 0-based
  duration: number; // relative duration multiplier (1.0 = 1 base frame)
}

export interface DogAnimDef {
  name: DogAnimName;
  label: string;
  rowLabel: string;
  baseFps: number;
  loop: boolean;
  nextAnim?: DogAnimName;
  frames: AnimFrameSpec[];
  note: string;
}

// Per-frame durations: hold key poses longer, move through transitions faster.
export const DOG_ANIMATIONS: Record<DogAnimName, DogAnimDef> = {
  walk: {
    name: 'walk',
    label: 'walk',
    rowLabel: 'Row 1 (1–6)',
    baseFps: 10,
    loop: true,
    note: 'Loop · 10 fps · step-locked speed & bob',
    frames: [
      { row: 0, col: 0, duration: 1.25 }, // contact hold
      { row: 0, col: 1, duration: 0.85 }, // passing
      { row: 0, col: 2, duration: 1.15 }, // stride peak
      { row: 0, col: 3, duration: 1.25 }, // contact hold
      { row: 0, col: 4, duration: 0.85 }, // passing
      { row: 0, col: 5, duration: 1.15 }, // stride peak
    ],
  },
  play: {
    name: 'play',
    label: 'play',
    rowLabel: 'Row 2 (1–6)',
    baseFps: 10,
    loop: false,
    nextAnim: 'idle',
    note: 'Once · 10 fps → idle · eased arc & squash',
    frames: [
      { row: 1, col: 0, duration: 1.1 }, // crouch ready
      { row: 1, col: 1, duration: 0.85 }, // launch transition
      { row: 1, col: 2, duration: 1.0 }, // ascending
      { row: 1, col: 3, duration: 1.55 }, // apex hold
      { row: 1, col: 4, duration: 0.9 }, // descending
      { row: 1, col: 5, duration: 1.3 }, // landing hold
    ],
  },
  sit_lick: {
    name: 'sit_lick',
    label: 'sit_lick',
    rowLabel: 'Row 3 (1–3)',
    baseFps: 4.5,
    loop: false,
    note: 'Once · frames 1–3 · subtle breathing',
    frames: [
      { row: 2, col: 0, duration: 1.25 },
      { row: 2, col: 1, duration: 1.65 }, // hold lick pose
      { row: 2, col: 2, duration: 1.2 },
    ],
  },
  hungry: {
    name: 'hungry',
    label: 'hungry',
    rowLabel: 'Row 3 (4–6)',
    baseFps: 4,
    loop: true,
    note: 'Ping-pong loop · 4 fps · bone bubble',
    frames: [
      { row: 2, col: 3, duration: 1.3 }, // key pose
      { row: 2, col: 4, duration: 0.9 }, // transition
      { row: 2, col: 5, duration: 1.45 }, // key pose
      { row: 2, col: 4, duration: 0.9 }, // transition back
    ],
  },
  lie_down: {
    name: 'lie_down',
    label: 'lie_down',
    rowLabel: 'Row 4 (1–4)',
    baseFps: 4,
    loop: false,
    nextAnim: 'sleep',
    note: 'Once · 4 fps → sleep',
    frames: [
      { row: 3, col: 0, duration: 1.25 },
      { row: 3, col: 1, duration: 0.95 },
      { row: 3, col: 2, duration: 1.05 },
      { row: 3, col: 3, duration: 1.6 }, // settled down
    ],
  },
  sleep: {
    name: 'sleep',
    label: 'sleep',
    rowLabel: 'Row 4 (5–6)',
    baseFps: 1.5,
    loop: true,
    note: 'Loop · 1.5 fps · slow breathing',
    frames: [
      { row: 3, col: 4, duration: 1.1 },
      { row: 3, col: 5, duration: 0.95 },
    ],
  },
  idle: {
    name: 'idle',
    label: 'idle',
    rowLabel: 'Row 5 (1–6)',
    baseFps: 6,
    loop: true,
    note: 'Holds frame 1 · random blink & pant',
    frames: [
      { row: 4, col: 0, duration: 1.0 },
      { row: 4, col: 1, duration: 0.7 },
      { row: 4, col: 2, duration: 1.1 },
      { row: 4, col: 3, duration: 1.0 },
      { row: 4, col: 4, duration: 0.9 },
      { row: 4, col: 5, duration: 1.0 },
    ],
  },
};

export const DOG_ANIM_ORDER: DogAnimName[] = [
  'walk',
  'play',
  'sit_lick',
  'hungry',
  'lie_down',
  'sleep',
  'idle',
];

function isOpaqueWhite(r: number, g: number, b: number, a: number): boolean {
  return a > 220 && r >= 242 && g >= 242 && b >= 242;
}

/**
 * Removes opaque white background ONLY via flood fill starting from the outer edges,
 * so white fur, highlights, and speech bubbles inside outlines survive completely untouched.
 */
function removeOuterWhiteBackground(ctx: CanvasRenderingContext2D, w: number, h: number): boolean {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;

  // Detect if outer corners/edges are opaque white
  let opaqueWhiteEdges = 0;
  let totalChecked = 0;
  for (let x = 0; x < w; x += 8) {
    for (const y of [0, h - 1]) {
      const i = (y * w + x) * 4;
      totalChecked++;
      if (isOpaqueWhite(d[i], d[i + 1], d[i + 2], d[i + 3])) opaqueWhiteEdges++;
    }
  }
  for (let y = 0; y < h; y += 8) {
    for (const x of [0, w - 1]) {
      const i = (y * w + x) * 4;
      totalChecked++;
      if (isOpaqueWhite(d[i], d[i + 1], d[i + 2], d[i + 3])) opaqueWhiteEdges++;
    }
  }

  if (opaqueWhiteEdges / Math.max(1, totalChecked) < 0.5) {
    return false;
  }

  const visited = new Uint8Array(w * h);
  const stack: number[] = [];

  const pushIfWhite = (x: number, y: number) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    const p = idx * 4;
    if (d[p + 3] > 20 && d[p] >= 235 && d[p + 1] >= 235 && d[p + 2] >= 235) {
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
    const p = idx * 4;
    d[p + 3] = 0;

    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) pushIfWhite(x - 1, y);
    if (x < w - 1) pushIfWhite(x + 1, y);
    if (y > 0) pushIfWhite(x, y - 1);
    if (y < h - 1) pushIfWhite(x, y + 1);
  }

  ctx.putImageData(img, 0, 0);
  return true;
}

/**
 * Finds the largest opaque connected component in a cell (the dog's body),
 * ignoring detached speech bubbles, bone icons, and dizzy swirls so they never
 * distort the horizontal paw-center or ground-line anchor.
 */
function measureCellBody(
  data: Uint8ClampedArray,
  cellW: number,
  cellH: number
): {
  pawCenterX: number;
  bodyMeanX: number;
  groundBottomY: number;
  bodyTopY: number;
  bodyHeight: number;
  componentPixels: number;
} {
  const total = cellW * cellH;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);

  let bestCount = 0;
  let bestPixels: number[] = [];

  for (let y = 0; y < cellH; y++) {
    for (let x = 0; x < cellW; x++) {
      const start = y * cellW + x;
      if (visited[start] || data[start * 4 + 3] < 32) continue;

      let head = 0;
      let tail = 0;
      queue[tail++] = start;
      visited[start] = 1;

      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % cellW;
        const cy = (cur - cx) / cellW;

        if (cx > 0) {
          const n = cur - 1;
          if (!visited[n] && data[n * 4 + 3] >= 32) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cx < cellW - 1) {
          const n = cur + 1;
          if (!visited[n] && data[n * 4 + 3] >= 32) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cy > 0) {
          const n = cur - cellW;
          if (!visited[n] && data[n * 4 + 3] >= 32) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cy < cellH - 1) {
          const n = cur + cellW;
          if (!visited[n] && data[n * 4 + 3] >= 32) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
      }

      if (tail > bestCount) {
        bestCount = tail;
        bestPixels = Array.from(queue.subarray(0, tail));
      }
    }
  }

  if (bestCount === 0) {
    return {
      pawCenterX: cellW / 2,
      bodyMeanX: cellW / 2,
      groundBottomY: cellH - 1,
      bodyTopY: 0,
      bodyHeight: cellH,
      componentPixels: 0,
    };
  }

  let bodyTopY = cellH;
  let groundBottomY = 0;
  for (let i = 0; i < bestCount; i++) {
    const idx = bestPixels[i];
    const py = Math.floor(idx / cellW);
    if (py < bodyTopY) bodyTopY = py;
    if (py > groundBottomY) groundBottomY = py;
  }

  const bodyHeight = groundBottomY - bodyTopY + 1;
  // Horizontal anchor: centre of the paws/lower body band (bottom 22%),
  // which naturally ignores the protruding tail and floating speech bubbles.
  const pawBandTop = groundBottomY - Math.max(6, Math.round(bodyHeight * 0.22));
  let pawMinX = cellW;
  let pawMaxX = 0;
  let massSumX = 0;
  let massCount = 0;
  const bodyBandTop = bodyTopY + bodyHeight * 0.25;

  for (let i = 0; i < bestCount; i++) {
    const idx = bestPixels[i];
    const px = idx % cellW;
    const py = (idx - px) / cellW;
    if (py >= pawBandTop) {
      if (px < pawMinX) pawMinX = px;
      if (px > pawMaxX) pawMaxX = px;
    }
    if (py >= bodyBandTop) {
      massSumX += px;
      massCount++;
    }
  }

  return {
    pawCenterX: (pawMinX + pawMaxX) / 2,
    bodyMeanX: massCount > 0 ? massSumX / massCount : cellW / 2,
    groundBottomY,
    bodyTopY,
    bodyHeight,
    componentPixels: bestCount,
  };
}

let cachedPromise: Promise<PreparedDogSheet> | null = null;

export function loadPreparedDogSheet(): Promise<PreparedDogSheet> {
  if (cachedPromise) return cachedPromise;

  cachedPromise = new Promise<PreparedDogSheet>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const sheetCanvas = document.createElement('canvas');
      sheetCanvas.width = img.naturalWidth || SHEET_W;
      sheetCanvas.height = img.naturalHeight || SHEET_H;
      const sctx = sheetCanvas.getContext('2d', { willReadFrequently: true });
      if (!sctx) {
        reject(new Error('Could not create 2D context for sprite sheet.'));
        return;
      }

      sctx.drawImage(img, 0, 0);
      const removedWhiteBg = removeOuterWhiteBackground(
        sctx,
        sheetCanvas.width,
        sheetCanvas.height
      );

      const rawMetrics: CellMetrics[][] = [];
      const rawCells: HTMLCanvasElement[][] = [];

      // Pass 1: Slice exact non-integer cells via round(col * W / 6), round(row * H / 5)
      for (let r = 0; r < SHEET_ROWS; r++) {
        const y0 = Math.round((r * sheetCanvas.height) / SHEET_ROWS);
        const y1 = Math.round(((r + 1) * sheetCanvas.height) / SHEET_ROWS);
        const ch = y1 - y0;

        rawMetrics[r] = [];
        rawCells[r] = [];

        for (let c = 0; c < SHEET_COLS; c++) {
          const x0 = Math.round((c * sheetCanvas.width) / SHEET_COLS);
          const x1 = Math.round(((c + 1) * sheetCanvas.width) / SHEET_COLS);
          const cw = x1 - x0;

          const cellCanvas = document.createElement('canvas');
          cellCanvas.width = cw;
          cellCanvas.height = ch;
          const cctx = cellCanvas.getContext('2d', { willReadFrequently: true })!;
          cctx.drawImage(sheetCanvas, x0, y0, cw, ch, 0, 0, cw, ch);

          const cellData = cctx.getImageData(0, 0, cw, ch).data;
          const m = measureCellBody(cellData, cw, ch);

          rawCells[r][c] = cellCanvas;
          rawMetrics[r][c] = {
            row: r,
            col: c,
            x0,
            y0,
            x1,
            y1,
            w: cw,
            h: ch,
            pawCenterX: m.pawCenterX,
            bodyMeanX: m.bodyMeanX,
            groundBottomY: m.groundBottomY,
            bodyTopY: m.bodyTopY,
            bodyHeight: m.bodyHeight,
            jumpOffsetPx: 0,
            componentPixels: m.componentPixels,
          };
        }
      }

      // Row 2 (index 1, play) ground baseline from grounded poses (frames 1, 2, 6 -> indices 0, 1, 5)
      const row2GroundY = Math.max(
        rawMetrics[1][0].groundBottomY,
        rawMetrics[1][1].groundBottomY,
        rawMetrics[1][5].groundBottomY
      );

      // Pass 2: Align every frame onto the shared anchor canvas
      const frames: AlignedFrame[][] = [];
      for (let r = 0; r < SHEET_ROWS; r++) {
        frames[r] = [];
        for (let c = 0; c < SHEET_COLS; c++) {
          const m = rawMetrics[r][c];
          const src = rawCells[r][c];

          const targetBottom = r === 1 ? row2GroundY : m.groundBottomY;
          m.jumpOffsetPx = r === 1 ? Math.max(0, row2GroundY - m.groundBottomY) : 0;

          const drawX = Math.round(ANCHOR_X - m.pawCenterX);
          const drawY = Math.round(GROUND_Y - targetBottom);

          const aligned = document.createElement('canvas');
          aligned.width = ALIGNED_W;
          aligned.height = ALIGNED_H;
          const actx = aligned.getContext('2d')!;
          actx.imageSmoothingEnabled = false;
          actx.drawImage(src, drawX, drawY);

          frames[r][c] = {
            row: r,
            col: c,
            canvas: aligned,
            metrics: m,
          };
        }
      }

      resolve({
        frames,
        removedWhiteBg,
        sheetCanvas,
        row2GroundY,
      });
    };
    img.onerror = () => reject(new Error(`Failed to load ${DOG_SHEET_URL}`));
    img.src = DOG_SHEET_URL;
  });

  return cachedPromise;
}
