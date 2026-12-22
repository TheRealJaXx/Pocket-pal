import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Crosshair,
  Download,
  FlipHorizontal2,
  Footprints,
  Grid3X3,
  Play,
} from 'lucide-react';
import {
  ALIGNED_H,
  ALIGNED_W,
  ANCHOR_X,
  DOG_ANIMATIONS,
  DOG_ANIM_ORDER,
  DOG_SHEET_URL,
  GROUND_Y,
  SHEET_COLS,
  SHEET_ROWS,
  loadPreparedDogSheet,
  type DogAnimName,
  type PreparedDogSheet,
} from '../core/DogSheetProcessor';
import {
  GODOT_DOG_ANIMATOR_GD,
  GODOT_TEST_SCENE_GD,
  GODOT_TEST_SCENE_TSCN,
} from '../core/godotExportFiles';

type ViewTab = 'stage' | 'sheet' | 'code';

interface LiveReadout {
  anim: DogAnimName;
  row: number; // 1-based
  col: number; // 1-based
  frameDurationSec: number;
  jumpPx: number;
  facing: 1 | -1;
}

function easeOutQuad(x: number): number {
  return 1 - (1 - x) * (1 - x);
}

function easeInQuad(x: number): number {
  return x * x;
}

function easeInOutSine(x: number): number {
  return -(Math.cos(Math.PI * x) - 1) / 2;
}

export const DogSheetTestScene: React.FC = () => {
  const [sheet, setSheet] = useState<PreparedDogSheet | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<ViewTab>('stage');

  const [activeAnim, setActiveAnim] = useState<DogAnimName>('idle');
  const [speedScale, setSpeedScale] = useState<number>(1.0);
  const [showGuides, setShowGuides] = useState<boolean>(false);
  const [paceWalk, setPaceWalk] = useState<boolean>(true);
  const [manualFlip, setManualFlip] = useState<boolean>(false);
  const [readout, setReadout] = useState<LiveReadout>({
    anim: 'idle',
    row: 5,
    col: 1,
    frameDurationSec: 0.16,
    jumpPx: 0,
    facing: 1,
  });

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedCodeFile, setSelectedCodeFile] = useState<'animator' | 'test' | 'tscn'>('animator');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sheetCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Shared mutable animation runtime refs (zero React re-renders per frame)
  const animStateRef = useRef({
    anim: 'idle' as DogAnimName,
    frameIdx: 0,
    frameTimer: 0,
    animElapsed: 0,
    totalPlayDur: 0.65,
    x: 0, // offset from center in logical px
    facing: 1 as 1 | -1,
    walkBobPhase: 0,
    idleMode: 'hold' as 'hold' | 'blink' | 'pant',
    idleHoldTimer: 1.9,
    idleSeq: [] as number[],
    idleSeqIdx: 0,
    idleSeqTimer: 0,
    breathTime: 0,
    lastReadoutTs: 0,
    finishedHold: false,
  });

  const propsRef = useRef({
    sheet,
    speedScale,
    showGuides,
    paceWalk,
    manualFlip,
  });
  propsRef.current = { sheet, speedScale, showGuides, paceWalk, manualFlip };

  useEffect(() => {
    let alive = true;
    loadPreparedDogSheet()
      .then((res) => {
        if (alive) setSheet(res);
      })
      .catch((err) => {
        if (alive) setLoadError(err instanceof Error ? err.message : 'Failed to load sprite sheet');
      });
    return () => {
      alive = false;
    };
  }, []);

  const triggerAnimation = (name: DogAnimName) => {
    const def = DOG_ANIMATIONS[name];
    const totalWeights = def.frames.reduce((acc, f) => acc + f.duration, 0);
    const totalDur = totalWeights / def.baseFps;
    const st = animStateRef.current;

    st.anim = name;
    st.frameIdx = 0;
    st.frameTimer = 0;
    st.animElapsed = 0;
    st.totalPlayDur = totalDur;
    st.walkBobPhase = 0;
    st.finishedHold = false;
    if (name === 'idle') {
      st.idleMode = 'hold';
      st.idleHoldTimer = 1.6 + Math.random() * 1.5;
      st.idleSeq = [];
      st.idleSeqIdx = 0;
      st.idleSeqTimer = 0;
    }
    setActiveAnim(name);
  };

  // Main 60 FPS canvas loop for the live test stage (ZERO cross-fading between frames)
  useEffect(() => {
    if (tab !== 'stage') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 560;
    const H = 340;
    const groundLineY = 278;
    const drawScale = 1.12;
    const walkBound = 175;
    // Step-matched walk velocity (px/sec at 1.0x speed, calibrated to 10 fps 6-frame cycle)
    const walkSpeed = 104;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const rawDt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const {
        sheet: prep,
        speedScale: spd,
        showGuides: guides,
        paceWalk: pace,
        manualFlip: mFlip,
      } = propsRef.current;

      const dt = rawDt * spd;
      const st = animStateRef.current;
      const def = DOG_ANIMATIONS[st.anim];

      st.breathTime += rawDt; // breathing feels natural regardless of small speed changes
      st.animElapsed += dt;

      let activeRow = def.frames[0].row;
      let activeCol = def.frames[0].col;
      let currentFrameDurSec = def.frames[0].duration / def.baseFps;

      // Step frame playback
      if (st.anim === 'idle') {
        activeRow = 4;
        if (st.idleMode === 'hold') {
          activeCol = 0;
          currentFrameDurSec = 1.0 / def.baseFps;
          st.idleHoldTimer -= dt;
          if (st.idleHoldTimer <= 0) {
            if (Math.random() < 0.65) {
              st.idleMode = 'blink';
              st.idleSeq = [1, 2, 1, 0];
            } else {
              st.idleMode = 'pant';
              st.idleSeq = [3, 4, 5, 0];
            }
            st.idleSeqIdx = 0;
            st.idleSeqTimer = 0.14;
          }
        } else {
          activeCol = st.idleSeq[st.idleSeqIdx] ?? 0;
          currentFrameDurSec = st.idleMode === 'blink' ? 0.14 : 0.2;
          st.idleSeqTimer -= dt;
          if (st.idleSeqTimer <= 0) {
            st.idleSeqIdx++;
            if (st.idleSeqIdx >= st.idleSeq.length) {
              st.idleMode = 'hold';
              st.idleHoldTimer = 1.7 + Math.random() * 1.9;
              activeCol = 0;
            } else {
              st.idleSeqTimer = st.idleMode === 'blink' ? 0.15 : 0.21;
            }
          }
        }
      } else {
        const curSpec = def.frames[st.frameIdx] ?? def.frames[0];
        activeRow = curSpec.row;
        activeCol = curSpec.col;
        currentFrameDurSec = curSpec.duration / def.baseFps;

        if (!st.finishedHold) {
          st.frameTimer += dt;
          while (st.frameTimer >= currentFrameDurSec) {
            st.frameTimer -= currentFrameDurSec;
            if (st.frameIdx + 1 < def.frames.length) {
              st.frameIdx++;
            } else if (def.loop) {
              st.frameIdx = 0;
            } else if (def.nextAnim) {
              // play -> idle, lie_down -> sleep
              const next = def.nextAnim;
              const nextDef = DOG_ANIMATIONS[next];
              st.anim = next;
              st.frameIdx = 0;
              st.frameTimer = 0;
              st.animElapsed = 0;
              st.totalPlayDur =
                nextDef.frames.reduce((a, f) => a + f.duration, 0) / nextDef.baseFps;
              if (next === 'idle') {
                st.idleMode = 'hold';
                st.idleHoldTimer = 1.8 + Math.random() * 1.4;
              }
              setActiveAnim(next);
              break;
            } else {
              st.finishedHold = true;
              break;
            }
          }
        }

        const updatedDef = DOG_ANIMATIONS[st.anim];
        const updatedSpec = updatedDef.frames[st.frameIdx] ?? updatedDef.frames[0];
        activeRow = updatedSpec.row;
        activeCol = updatedSpec.col;
        currentFrameDurSec = updatedSpec.duration / updatedDef.baseFps;
      }

      // Compute procedural smoothness transforms (pivoting strictly at the feet!)
      let offsetY = 0;
      let scaleX = 1;
      let scaleY = 1;
      let shadowScale = 1;

      if (st.anim === 'walk') {
        if (pace) {
          st.x += st.facing * walkSpeed * dt;
          if (st.x >= walkBound) {
            st.x = walkBound;
            st.facing = -1;
          } else if (st.x <= -walkBound) {
            st.x = -walkBound;
            st.facing = 1;
          }
        } else {
          // Ease smoothly back near center when pacing is turned off
          st.x += (0 - st.x) * Math.min(1, rawDt * 6);
        }
        // Subtle bob locked to the two strides per 6-frame cycle
        st.walkBobPhase += dt * ((10 * Math.PI) / 3);
        const bob = Math.abs(Math.sin(st.walkBobPhase));
        offsetY = -bob * 4.5;
        shadowScale = 1 - bob * 0.08;
      } else {
        // Gently keep dog near last spot unless walking
        if (pace && Math.abs(st.x) > walkBound) {
          st.x = Math.sign(st.x) * walkBound;
        }
      }

      if (st.anim === 'play') {
        // Eased jump arc + squash on take-off & landing + shadow shrinking with height
        const p = Math.min(1, st.animElapsed / Math.max(0.15, st.totalPlayDur));
        const jumpPeak = 56;
        if (p < 0.17) {
          // Take-off squash
          const k = easeInOutSine(p / 0.17);
          scaleX = 1 + 0.11 * k;
          scaleY = 1 - 0.13 * k;
          offsetY = 0;
        } else if (p < 0.5) {
          // Launch upward (easeOutQuad)
          const k = easeOutQuad((p - 0.17) / 0.33);
          offsetY = -jumpPeak * k;
          scaleX = 0.93 + 0.04 * k;
          scaleY = 1.09 - 0.05 * k;
        } else if (p < 0.8) {
          // Descending (easeInQuad)
          const k = easeInQuad((p - 0.5) / 0.3);
          offsetY = -jumpPeak * (1 - k);
          scaleX = 0.97 - 0.03 * Math.sin(k * Math.PI);
          scaleY = 1.04 + 0.04 * Math.sin(k * Math.PI);
        } else if (p < 0.9) {
          // Landing squash
          const k = (p - 0.8) / 0.1;
          offsetY = 0;
          scaleX = 1 + 0.12 * Math.sin(k * Math.PI);
          scaleY = 1 - 0.14 * Math.sin(k * Math.PI);
        } else {
          // Quick crisp settle
          const k = (p - 0.9) / 0.1;
          offsetY = 0;
          scaleX = 1 + 0.02 * (1 - k);
          scaleY = 1 - 0.02 * (1 - k);
        }

        const nativeJump = prep ? prep.frames[activeRow][activeCol].metrics.jumpOffsetPx : 0;
        const totalLift = -offsetY + nativeJump * drawScale;
        shadowScale = Math.max(0.46, 1 - totalLift / 155);
      } else if (st.anim === 'idle' || st.anim === 'sit_lick' || st.anim === 'hungry') {
        const b = Math.sin((st.breathTime * Math.PI * 2) / 2.4);
        scaleX = 1 + b * 0.014;
        scaleY = 1 - b * 0.024;
      } else if (st.anim === 'sleep') {
        const b = Math.sin((st.breathTime * Math.PI * 2) / 3.4);
        scaleX = 1 + b * 0.022;
        scaleY = 1 - b * 0.038;
      }

      // Render stage
      ctx.save();
      ctx.scale(dpr, dpr);

      // Cozy studio-meadow backdrop
      const sky = ctx.createLinearGradient(0, 0, 0, groundLineY - 22);
      sky.addColorStop(0, '#eef3e7');
      sky.addColorStop(1, '#f8f5ec');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, groundLineY - 22);

      // Soft horizon hills
      ctx.fillStyle = '#dce6cd';
      ctx.beginPath();
      ctx.moveTo(0, groundLineY - 12);
      ctx.quadraticCurveTo(W * 0.24, groundLineY - 58, W * 0.56, groundLineY - 24);
      ctx.quadraticCurveTo(W * 0.82, groundLineY - 52, W, groundLineY - 18);
      ctx.lineTo(W, groundLineY);
      ctx.lineTo(0, groundLineY);
      ctx.closePath();
      ctx.fill();

      // Grass floor
      const grass = ctx.createLinearGradient(0, groundLineY - 6, 0, H);
      grass.addColorStop(0, '#a3c37f');
      grass.addColorStop(0.28, '#8fae6d');
      grass.addColorStop(1, '#7c9b5c');
      ctx.fillStyle = grass;
      ctx.fillRect(0, groundLineY - 6, W, H - (groundLineY - 6));

      // Subtle grass blades & ground horizon line
      ctx.strokeStyle = 'rgba(72, 92, 50, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, groundLineY);
      ctx.lineTo(W, groundLineY);
      ctx.stroke();

      // Walk turn boundary ticks when pacing
      if (pace && st.anim === 'walk') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        for (const bx of [W / 2 - walkBound, W / 2 + walkBound]) {
          ctx.beginPath();
          ctx.moveTo(bx, groundLineY - 14);
          ctx.lineTo(bx, groundLineY + 14);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      }

      const drawX = W / 2 + st.x;
      const effectiveFlip = (st.anim === 'walk' && pace ? st.facing : 1) * (mFlip ? -1 : 1);

      // Dynamic contact shadow (shrinks with jump height)
      const baseShadowW = st.anim === 'sleep' || st.anim === 'lie_down' ? 66 : 50;
      ctx.fillStyle = 'rgba(38, 46, 26, 0.26)';
      ctx.beginPath();
      ctx.ellipse(
        drawX,
        groundLineY + 2,
        baseShadowW * shadowScale,
        10.5 * shadowScale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Draw exact original sprite frame (no cross-fading / zero ghosting)
      if (prep) {
        const frameObj = prep.frames[activeRow][activeCol];
        ctx.save();
        ctx.translate(drawX, groundLineY + offsetY);
        ctx.scale(effectiveFlip * scaleX, scaleY);
        // Keep outlines crisp while scaling cleanly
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

        // Optional alignment guide overlay
        if (guides) {
          ctx.save();
          ctx.strokeStyle = 'rgba(209, 66, 44, 0.85)';
          ctx.lineWidth = 1.25;
          ctx.setLineDash([4, 3]);
          // Ground line
          ctx.beginPath();
          ctx.moveTo(drawX - 95, groundLineY);
          ctx.lineTo(drawX + 95, groundLineY);
          ctx.stroke();
          // Paw center X axis
          ctx.beginPath();
          ctx.moveTo(drawX, groundLineY - 210);
          ctx.lineTo(drawX, groundLineY + 22);
          ctx.stroke();
          ctx.setLineDash([]);
          // Anchor pivot dot
          ctx.fillStyle = '#d1422c';
          ctx.beginPath();
          ctx.arc(drawX, groundLineY, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else {
        ctx.fillStyle = '#5f554b';
        ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Preparing sprite sheet...', W / 2, H / 2);
      }

      // Soft bottom caption inside stage when guides are enabled
      if (guides && prep) {
        const m = prep.frames[activeRow][activeCol].metrics;
        ctx.fillStyle = 'rgba(44, 37, 32, 0.84)';
        ctx.beginPath();
        ctx.roundRect(12, 12, 260, 26, 8);
        ctx.fill();
        ctx.fillStyle = '#faf6ee';
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'left';
        ctx.fillText(
          `R${activeRow + 1} C${activeCol + 1} · cell(${m.x0},${m.y0}) ${m.w}×${m.h} · j+${m.jumpOffsetPx}px`,
          22,
          29
        );
      }

      ctx.restore();

      if (now - st.lastReadoutTs > 120) {
        st.lastReadoutTs = now;
        const m = prep ? prep.frames[activeRow][activeCol].metrics : null;
        setReadout({
          anim: st.anim,
          row: activeRow + 1,
          col: activeCol + 1,
          frameDurationSec: currentFrameDurSec / Math.max(0.25, spd),
          jumpPx: m ? Math.round(m.jumpOffsetPx + Math.max(0, -offsetY)) : 0,
          facing: effectiveFlip >= 0 ? 1 : -1,
        });
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [tab]);

  // Draw the Sheet Anchors inspection view when tab === 'sheet'
  useEffect(() => {
    if (tab !== 'sheet' || !sheet) return;
    const canvas = sheetCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sw = sheet.sheetCanvas.width;
    const sh = sheet.sheetCanvas.height;
    canvas.width = sw;
    canvas.height = sh;

    ctx.clearRect(0, 0, sw, sh);
    // Subtle checkerboard so transparency is clearly visible
    const tile = 24;
    for (let y = 0; y < sh; y += tile) {
      for (let x = 0; x < sw; x += tile) {
        ctx.fillStyle = ((x / tile + y / tile) % 2 === 0) ? '#f2efe9' : '#e5e0d6';
        ctx.fillRect(x, y, tile, tile);
      }
    }

    ctx.drawImage(sheet.sheetCanvas, 0, 0);

    // Draw exact round(col*W/6) & round(row*H/5) cell lines
    ctx.strokeStyle = 'rgba(44, 37, 32, 0.35)';
    ctx.lineWidth = 2;
    for (let c = 0; c <= SHEET_COLS; c++) {
      const x = Math.round((c * sw) / SHEET_COLS);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, sh);
      ctx.stroke();
    }
    for (let r = 0; r <= SHEET_ROWS; r++) {
      const y = Math.round((r * sh) / SHEET_ROWS);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(sw, y);
      ctx.stroke();
    }

    // Draw detected paw-center X & ground line Y per frame
    for (let r = 0; r < SHEET_ROWS; r++) {
      for (let c = 0; c < SHEET_COLS; c++) {
        const m = sheet.frames[r][c].metrics;
        const ax = m.x0 + m.pawCenterX;
        const ay = m.y0 + (r === 1 ? sheet.row2GroundY : m.groundBottomY);

        ctx.strokeStyle = '#d1422c';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(m.x0 + 18, ay);
        ctx.lineTo(m.x1 - 18, ay);
        ctx.stroke();

        ctx.strokeStyle = '#2563eb';
        ctx.beginPath();
        ctx.moveTo(ax, ay - 22);
        ctx.lineTo(ax, ay + 12);
        ctx.stroke();

        ctx.fillStyle = '#d1422c';
        ctx.beginPath();
        ctx.arc(ax, ay, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, [tab, sheet]);

  const codeBundle = {
    animator: { filename: 'dog_animator.gd', content: GODOT_DOG_ANIMATOR_GD },
    test: { filename: 'dog_test_scene.gd', content: GODOT_TEST_SCENE_GD },
    tscn: { filename: 'dog_test_scene.tscn', content: GODOT_TEST_SCENE_TSCN },
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Fallback ignored cleanly
    }
  };

  const handleDownloadText = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const currentDef = DOG_ANIMATIONS[activeAnim];

  return (
    <div className="min-h-screen bg-[#ece6da] text-[#2c2520] flex flex-col">
      {/* Compact Header */}
      <header className="w-full max-w-[780px] mx-auto px-4 sm:px-6 pt-5 pb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#2c2520] leading-none">
            PocketPal · Dog Animator
          </h1>
          <p className="text-xs text-[#6c6157] mt-1">
            Original 1024×1024 6×5 sheet · zero redraw · paw-centered anchor
          </p>
        </div>

        <nav className="flex items-center gap-1 p-1 rounded-2xl bg-[#e0d8c8] border border-[#d2c8b4]">
          {[
            { id: 'stage' as const, label: 'Test Stage', icon: Play },
            { id: 'sheet' as const, label: 'Sheet Grid', icon: Grid3X3 },
            { id: 'code' as const, label: 'Godot 4 Code', icon: Code2 },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                tab === id
                  ? 'bg-[#2c2520] text-[#faf6ee]'
                  : 'text-[#5b5248] hover:text-[#2c2520]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="flex-1 w-full max-w-[780px] mx-auto px-4 sm:px-6 pb-8 space-y-4">
        {loadError && (
          <div className="p-4 rounded-2xl bg-[#fbeae7] border border-[#e3b2a8] text-sm text-[#8a2e22]">
            {loadError}
          </div>
        )}

        {tab === 'stage' && (
          <section className="rounded-[28px] bg-[#f8f4eb] border border-[#d8cebd] p-4 sm:p-5 shadow-sm space-y-4">
            {/* Live Animation Stage */}
            <div className="relative rounded-2xl overflow-hidden border-2 border-[#3a3129] bg-[#eef3e7] aspect-[560/340]">
              <canvas
                ref={canvasRef}
                className="w-full h-full block"
                aria-label="Original dog sprite sheet animation test stage"
              />
            </div>

            {/* Quiet status row */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6c6157] px-0.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono font-semibold text-[#2c2520]">{currentDef.label}</span>
                <span>·</span>
                <span className="truncate">{currentDef.note}</span>
              </div>
              <span className="font-mono tabular-nums text-[11px] shrink-0">
                R{readout.row} F{readout.col} · {(readout.frameDurationSec * 1000).toFixed(0)}ms
                {readout.jumpPx > 0 ? ` · h+${readout.jumpPx}px` : ''}
              </span>
            </div>

            {/* One Button Per Animation */}
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
              {DOG_ANIM_ORDER.map((name) => {
                const isActive = activeAnim === name;
                return (
                  <button
                    key={name}
                    onClick={() => triggerAnimation(name)}
                    className={`px-3 py-2.5 rounded-xl text-xs font-mono font-semibold transition-all cursor-pointer border whitespace-nowrap ${
                      isActive
                        ? 'bg-[#d96c45] text-white border-[#b4502d] shadow-sm'
                        : 'bg-[#efe9dc] text-[#3a3129] border-[#d6c9b4] hover:bg-[#e7dfd0]'
                    }`}
                  >
                    {name}
                  </button>
                );
              })}
            </div>

            {/* Speed Slider & Stage Toggles */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-[#e4dac7]">
              <label className="flex items-center gap-3 flex-1 min-w-[220px]">
                <span className="text-xs font-semibold text-[#3f3630] shrink-0">Speed</span>
                <input
                  type="range"
                  min={0.25}
                  max={2.5}
                  step={0.05}
                  value={speedScale}
                  onChange={(e) => setSpeedScale(parseFloat(e.target.value))}
                  className="flex-1 accent-[#d96c45] cursor-pointer"
                  aria-label="Animation speed slider"
                />
                <span className="font-mono tabular-nums text-xs font-semibold text-[#2c2520] w-11 text-right">
                  {speedScale.toFixed(2)}×
                </span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPaceWalk((v) => !v)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border cursor-pointer ${
                    paceWalk
                      ? 'bg-[#2c2520] text-[#faf6ee] border-[#2c2520]'
                      : 'bg-[#efe9dc] text-[#554c43] border-[#d6c9b4]'
                  }`}
                >
                  <Footprints className="w-3.5 h-3.5" />
                  Pace
                </button>
                <button
                  onClick={() => setManualFlip((v) => !v)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border cursor-pointer ${
                    manualFlip
                      ? 'bg-[#2c2520] text-[#faf6ee] border-[#2c2520]'
                      : 'bg-[#efe9dc] text-[#554c43] border-[#d6c9b4]'
                  }`}
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" />
                  Flip
                </button>
                <button
                  onClick={() => setShowGuides((v) => !v)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border cursor-pointer ${
                    showGuides
                      ? 'bg-[#2c2520] text-[#faf6ee] border-[#2c2520]'
                      : 'bg-[#efe9dc] text-[#554c43] border-[#d6c9b4]'
                  }`}
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  Guides
                </button>
              </div>
            </div>
          </section>
        )}

        {tab === 'sheet' && (
          <section className="rounded-[28px] bg-[#f8f4eb] border border-[#d8cebd] p-4 sm:p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display font-bold text-base text-[#2c2520]">
                  Slicing & Anchor Map (1024×1024 · 6×5)
                </h2>
                <p className="text-xs text-[#6c6157]">
                  Red line = ground baseline (Row 2 preserves jump height). Blue tick = paw-band horizontal center (bubbles & tail ignored).
                </p>
              </div>
              <span className="text-xs font-mono text-[#5b8259]">
                {sheet?.removedWhiteBg ? 'White BG flood-filled' : 'Native RGBA alpha kept'}
              </span>
            </div>

            <div className="rounded-2xl overflow-hidden border border-[#d2c8b4] bg-white">
              <canvas
                ref={sheetCanvasRef}
                className="w-full h-auto block"
                aria-label="Sprite sheet cell grid and detected anchor overlay"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-[#6c6157]">
              <span>Cell bounds use round(col × 1024 / 6) and round(row × 1024 / 5).</span>
              <a
                href={DOG_SHEET_URL}
                download="dog_sheet.png"
                className="font-semibold text-[#b4502d] hover:underline flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" />
                Save dog_sheet.png
              </a>
            </div>
          </section>
        )}

        {tab === 'code' && (
          <section className="rounded-[28px] bg-[#f8f4eb] border border-[#d8cebd] p-4 sm:p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display font-bold text-base text-[#2c2520]">
                  Godot 4 GDScript Export
                </h2>
                <p className="text-xs text-[#6c6157]">
                  Save the sprite sheet to <code className="font-mono text-[#2c2520]">res://assets/dog_sheet.png</code>, then drop these 3 files into your Godot 4 project root.
                </p>
              </div>
              <a
                href={DOG_SHEET_URL}
                download="dog_sheet.png"
                className="px-3 py-1.5 rounded-xl bg-[#d96c45] text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-[#c65d37]"
              >
                <Download className="w-3.5 h-3.5" />
                dog_sheet.png
              </a>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                {(['animator', 'test', 'tscn'] as const).map((k) => (
                  <button
                    key={k}
                    onClick={() => setSelectedCodeFile(k)}
                    className={`px-3 py-1.5 rounded-xl font-mono text-xs font-semibold border cursor-pointer ${
                      selectedCodeFile === k
                        ? 'bg-[#2c2520] text-[#faf6ee] border-[#2c2520]'
                        : 'bg-[#efe9dc] text-[#4a4138] border-[#d6c9b4]'
                    }`}
                  >
                    {codeBundle[k].filename}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() =>
                    handleCopy(selectedCodeFile, codeBundle[selectedCodeFile].content)
                  }
                  className="px-3 py-1.5 rounded-xl bg-[#efe9dc] hover:bg-[#e5ddd0] text-[#2c2520] border border-[#d6c9b4] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedKey === selectedCodeFile ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#5b8259]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </>
                  )}
                </button>
                <button
                  onClick={() =>
                    handleDownloadText(
                      codeBundle[selectedCodeFile].filename,
                      codeBundle[selectedCodeFile].content
                    )
                  }
                  className="px-3 py-1.5 rounded-xl bg-[#2c2520] text-[#faf6ee] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
              </div>
            </div>

            <pre className="w-full max-h-[420px] overflow-auto rounded-2xl bg-[#231e1b] text-[#efe8dc] p-4 text-[11.5px] leading-relaxed font-mono border border-[#3a3129]">
              <code>{codeBundle[selectedCodeFile].content}</code>
            </pre>
          </section>
        )}
      </main>
    </div>
  );
};
