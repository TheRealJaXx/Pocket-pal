import React, { useEffect, useRef } from 'react';
import { loadMascotActionSheets, type MascotActionSheets } from '../core/ExtraSheetsProcessor';
import { renderFoodItemArt } from './FoodArt';

export type CareSceneSpec =
  | { id: string; kind: 'eat' | 'drink'; itemId: string; itemName: string }
  | { id: string; kind: 'injection'; fast: boolean }
  | { id: string; kind: 'clean' }
  | { id: string; kind: 'music'; trackTitle: string }
  | { id: string; kind: 'no'; label?: string };

interface LcdCareSceneProps {
  scene: CareSceneSpec;
  onComplete: (scene: CareSceneSpec) => void;
}

interface FxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'circle' | 'sparkle' | 'note' | 'bubble';
  glyph?: string;
  rot: number;
  vrot: number;
}

const BITE_CLIP_PATHS = [
  'inset(0% 0% 0% 0%)',
  'polygon(34% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 48%, 28% 48%, 34% 26%)',
  'polygon(52% 0%, 100% 0%, 100% 100%, 48% 100%, 48% 58%, 54% 38%)',
  'polygon(62% 48%, 100% 48%, 100% 100%, 58% 100%)',
  'inset(100% 0% 0% 0%)',
];

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function drawSparkleShape(ctx: CanvasRenderingContext2D, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.36;
    const ang = (i * Math.PI) / 4;
    if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
    else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
  }
  ctx.closePath();
  ctx.fill();
}

function drawPoopVector(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, wobble: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(wobble);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#8e5a38';
  ctx.strokeStyle = '#362216';
  ctx.lineWidth = 3.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -32);
  ctx.bezierCurveTo(6, -22, 12, -16, 12, -8);
  ctx.bezierCurveTo(22, -7, 26, 2, 22, 10);
  ctx.bezierCurveTo(30, 13, 32, 24, 16, 26);
  ctx.lineTo(-16, 26);
  ctx.bezierCurveTo(-32, 24, -30, 13, -22, 10);
  ctx.bezierCurveTo(-26, 2, -22, -7, -12, -8);
  ctx.bezierCurveTo(-12, -16, -6, -22, 0, -32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#2c1a10';
  ctx.beginPath();
  ctx.arc(-9, 8, 3.2, 0, Math.PI * 2);
  ctx.arc(9, 8, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2c1a10';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-5, 16);
  ctx.quadraticCurveTo(0, 20, 5, 16);
  ctx.stroke();
  ctx.restore();
}

function drawMopVector(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // Handle
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#3c2617';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(14, -108);
  ctx.lineTo(0, -10);
  ctx.stroke();
  ctx.strokeStyle = '#a67247';
  ctx.lineWidth = 8.5;
  ctx.beginPath();
  ctx.moveTo(14, -108);
  ctx.lineTo(0, -10);
  ctx.stroke();

  // Clamp bar
  ctx.fillStyle = '#d96c45';
  ctx.strokeStyle = '#3c2617';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.roundRect(-34, -18, 68, 16, 6);
  ctx.fill();
  ctx.stroke();

  // Fluffy mop head
  ctx.fillStyle = '#f3ebd4';
  ctx.strokeStyle = '#3c2617';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-38, -2);
  ctx.lineTo(38, -2);
  ctx.lineTo(48, 22);
  ctx.quadraticCurveTo(0, 32, -48, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#cbbba0';
  ctx.lineWidth = 2.8;
  for (const sx of [-24, -8, 8, 24]) {
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx * 1.15, 22);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSyringeVector(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  plungerProgress: number, // smooth 0..1 continuous!
  scale: number,
  angleRad: number
) {
  const p = Math.max(0, Math.min(1, plungerProgress));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleRad);
  ctx.scale(scale, scale);

  const shift = p * 34;

  // Plunger rod
  ctx.fillStyle = '#d2dce4';
  ctx.strokeStyle = '#2d241e';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.roundRect(-6, -44 + shift, 12, 26, 3);
  ctx.fill();
  ctx.stroke();

  // Plunger cap
  ctx.fillStyle = '#e8eff4';
  ctx.beginPath();
  ctx.roundRect(-18, -46 + shift, 36, 8, 4);
  ctx.fill();
  ctx.stroke();

  // Barrel glass
  ctx.fillStyle = '#fffdf7';
  ctx.beginPath();
  ctx.roundRect(-16, -14, 32, 38, 5);
  ctx.fill();
  ctx.stroke();

  // Smoothly draining blue serum
  const serumH = Math.max(0, 32 * (1 - p));
  if (serumH > 0.5) {
    ctx.fillStyle = '#59c2e8';
    ctx.beginPath();
    ctx.roundRect(-13, -11 + (32 - serumH), 26, serumH, 2);
    ctx.fill();
    // Glass highlight stripe
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(-9, -11 + (32 - serumH), 4, serumH);
  }

  // Red stopper sliding down smoothly
  ctx.fillStyle = '#e6535c';
  ctx.strokeStyle = '#2d241e';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(-14, -18 + p * 32, 28, 8, 2);
  ctx.fill();
  ctx.stroke();

  // Finger flange wings
  ctx.fillStyle = '#d2dce4';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.roundRect(-26, -17, 52, 7, 3.5);
  ctx.fill();
  ctx.stroke();

  // Tick marks
  ctx.strokeStyle = 'rgba(45,36,30,0.45)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    const ty = -2 + i * 9;
    ctx.beginPath();
    ctx.moveTo(6, ty);
    ctx.lineTo(13, ty);
    ctx.stroke();
  }

  // Needle hub & needle
  ctx.fillStyle = '#9fb0bd';
  ctx.strokeStyle = '#2d241e';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.roundRect(-6, 24, 12, 7, 2);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 31);
  ctx.lineTo(0, 47);
  ctx.stroke();

  ctx.restore();
}

export const LcdCareScene: React.FC<LcdCareSceneProps> = ({ scene, onComplete }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const foodWrapRef = useRef<HTMLDivElement | null>(null);
  const foodInnerRef = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLParagraphElement | null>(null);
  const mascotRef = useRef<MascotActionSheets | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    let alive = true;
    loadMascotActionSheets()
      .then((s) => {
        if (alive) mascotRef.current = s;
      })
      .catch(() => {
        // Safe fallback
      });
    return () => {
      alive = false;
    };
  }, []);

  // Single 60 FPS requestAnimationFrame engine — ZERO React state updates per frame!
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 360;
    const H = 300;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    const particles: FxParticle[] = [];
    const spawnBurst = (
      x: number,
      y: number,
      count: number,
      color: string,
      kind: FxParticle['kind'] = 'circle',
      speed = 90
    ) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.4 + Math.random() * 0.8);
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 55,
          life: 0,
          maxLife: 0.48 + Math.random() * 0.35,
          size: kind === 'sparkle' ? 7 + Math.random() * 5 : 3.5 + Math.random() * 3.5,
          color,
          kind,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 8,
        });
      }
    };

    // Scene durations with full 24-frame pacing and generous ending celebration holds
    const totalMs =
      scene.kind === 'eat' || scene.kind === 'drink'
        ? 4200 // 2400ms eat/drink + 1800ms happy outro
        : scene.kind === 'injection'
          ? scene.fast
            ? 2380 // 1280ms inject + 1100ms relieved outro
            : 3400 // 2000ms inject + 1400ms relieved outro
          : scene.kind === 'clean'
            ? 3650 // 2300ms slow readable sweep + 1350ms sparkling clean outro
            : scene.kind === 'music'
              ? 3000
              : 2100; // Full 24-frame refusal sequence + brief grumpy hold

    let raf = 0;
    let finished = false;
    const startTs = performance.now();
    let prevTs = startTs;
    let lastBiteFired = -1;
    let lastStepFired = -1;
    let cleanedBurstFired = false;
    let celebrateFired = false;
    let secondSparkleFired = false;
    let trailTimer = 0;
    let noteTimer = 0;

    const loop = (now: number) => {
      if (finished) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTs) / 1000));
      prevTs = now;
      const elapsedMs = now - startTs;
      const elapsedSec = elapsedMs / 1000;
      const remainingMs = Math.max(0, totalMs - elapsedMs);

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Background gradient per scene
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      if (scene.kind === 'music') {
        grad.addColorStop(0, '#f3eef8');
        grad.addColorStop(0.6, '#f8f3ea');
        grad.addColorStop(1, '#e8ddf3');
      } else if (scene.kind === 'clean') {
        grad.addColorStop(0, '#e3f0e7');
        grad.addColorStop(0.68, '#f3f6ec');
        grad.addColorStop(1, '#c8dec2');
      } else if (scene.kind === 'injection') {
        grad.addColorStop(0, '#eaf4f1');
        grad.addColorStop(0.6, '#f7f2e7');
        grad.addColorStop(1, '#e2ece7');
      } else if (scene.kind === 'no') {
        grad.addColorStop(0, '#f8ede8');
        grad.addColorStop(0.6, '#f6f1e4');
        grad.addColorStop(1, '#ece0d6');
      } else {
        grad.addColorStop(0, '#fbf3e0');
        grad.addColorStop(0.6, '#f7f1e3');
        grad.addColorStop(1, '#eedab5');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Subtle warm sunburst shimmer in the center for lively energy
      if (scene.kind === 'eat' || scene.kind === 'drink' || scene.kind === 'music') {
        ctx.save();
        ctx.translate(W / 2, H * 0.46);
        ctx.rotate(elapsedSec * 0.28);
        ctx.fillStyle =
          scene.kind === 'music' ? 'rgba(180, 145, 215, 0.09)' : 'rgba(255, 215, 110, 0.12)';
        for (let r = 0; r < 10; r++) {
          ctx.rotate((Math.PI * 2) / 10);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(-18, -210);
          ctx.lineTo(18, -210);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      const mascot = mascotRef.current;
      const enterScale = easeOutBack(Math.min(1, elapsedMs / 220));
      const exitFade = remainingMs < 220 ? Math.max(0, remainingMs / 220) : 1;

      const drawMascot = (
        frames: HTMLCanvasElement[] | undefined,
        frameIdx: number,
        cx: number,
        cy: number,
        size: number,
        sx: number,
        sy: number,
        rot: number
      ) => {
        if (!frames || frames.length === 0) return;
        const safe = ((Math.floor(frameIdx) % frames.length) + frames.length) % frames.length;
        ctx.save();
        ctx.globalAlpha = exitFade;
        // Soft ground contact shadow synced to vertical lift & horizontal scale
        const shadowScale = Math.max(0.65, 1 - Math.max(0, 138 - cy) / 90);
        ctx.fillStyle = 'rgba(56, 42, 30, 0.14)';
        ctx.beginPath();
        ctx.ellipse(cx, 208, 48 * shadowScale * sx, 9 * shadowScale, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(cx, cy);
        ctx.rotate(rot);
        ctx.scale(sx * enterScale, sy * enterScale);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(frames[safe], -size / 2, -size / 2, size, size);
        ctx.restore();
      };

      // ----------------------------
      // 1) EAT & DRINK (full 24-frame smooth choreography + built-in happy outro)
      // ----------------------------
      if (scene.kind === 'eat' || scene.kind === 'drink') {
        const isDrink = scene.kind === 'drink';
        const chewDurMs = 2400;
        const outroDurMs = totalMs - chewDurMs;
        const isCelebrating = elapsedMs >= chewDurMs;
        const celebElapsed = Math.max(0, elapsedMs - chewDurMs);
        const bitePhase = Math.min(4, (elapsedMs / chewDurMs) * 4);
        const curBite = Math.floor(bitePhase);
        const biteFrac = bitePhase - curBite;

        // Gentle squash-and-stretch chomp/sip wave (60fps!)
        const chompWave = Math.sin(biteFrac * Math.PI * 2);
        const hopY = isCelebrating
          ? -Math.abs(Math.sin(celebElapsed / 145)) * 18
          : -Math.max(0, chompWave) * (isDrink ? 9 : 12);
        const sx = isCelebrating
          ? 1 + Math.sin(elapsedSec * 16) * 0.04
          : 1 + chompWave * (isDrink ? 0.035 : 0.055);
        const sy = isCelebrating
          ? 1 - Math.sin(elapsedSec * 16) * 0.04
          : 1 - chompWave * (isDrink ? 0.035 : 0.055);
        const rot = isCelebrating
          ? Math.sin(elapsedSec * 11) * 0.06
          : Math.sin(elapsedSec * 8.5) * (isDrink ? 0.035 : 0.045);

        // Glide smoothly toward center once eating/drinking finishes (no snap!)
        const baseCx = isDrink ? 226 : 126;
        const glideP = isCelebrating ? easeInOutCubic(Math.min(1, celebElapsed / 380)) : 0;
        const cx = baseCx + (W * 0.5 - baseCx) * glideP;
        const baseCy = isDrink && !isCelebrating ? 124 : 138;
        const cy = baseCy + (138 - baseCy) * glideP + hopY;

        // Play the full 24-frame eat/drink story in exact order:
        // Eat: 0..17 bite/chew/swallow -> 18..23 lick/blush/wink outro
        // Drink: 0..14 sip with straw -> 15..23 swallow/blep/wink/sparkle outro
        const actionFrames = isDrink ? mascot?.drink : mascot?.eat;
        const activeSplit = isDrink ? 15 : 18;
        let frameIdx = 0;
        let drawFrames = actionFrames;
        if (actionFrames && actionFrames.length >= 24) {
          if (!isCelebrating) {
            const p = Math.min(0.999, elapsedMs / chewDurMs);
            frameIdx = Math.floor(p * activeSplit);
          } else {
            const outroCount = actionFrames.length - activeSplit;
            const p = Math.min(0.999, celebElapsed / (outroDurMs * 0.88));
            frameIdx = activeSplit + Math.floor(p * outroCount);
          }
        } else {
          drawFrames = isCelebrating ? mascot?.happy : actionFrames;
          frameIdx = isCelebrating
            ? Math.floor(celebElapsed / 180)
            : Math.floor(elapsedSec * 8.5);
        }

        drawMascot(drawFrames, frameIdx, cx, cy, isDrink ? 154 : 150, sx, sy, rot);

        // Emit crisp crumbs / water splashes on every bite/sip!
        if (!isCelebrating && curBite > lastBiteFired && curBite < 4) {
          lastBiteFired = curBite;
          spawnBurst(
            isDrink ? 152 : 234,
            isDrink ? 168 : 132,
            isDrink ? 7 : 6,
            isDrink ? '#66c2eb' : curBite % 2 === 0 ? '#e08e3f' : '#f5c749',
            isDrink ? 'bubble' : 'circle',
            isDrink ? 76 : 92
          );
        }
        if (isCelebrating && !celebrateFired) {
          celebrateFired = true;
          spawnBurst(W * 0.5, 112, 12, '#f5c542', 'sparkle', 115);
        }
        if (isCelebrating && !secondSparkleFired && celebElapsed >= 780) {
          secondSparkleFired = true;
          spawnBurst(W * 0.5, 108, 10, '#ff8fa3', 'sparkle', 105);
        }

        // Update food DOM transform + clip directly (zero React re-render!)
        const wrap = foodWrapRef.current;
        const inner = foodInnerRef.current;
        if (wrap && inner) {
          if (isCelebrating) {
            wrap.style.opacity = '0';
          } else {
            const foodPop = 1 + Math.max(0, -chompWave) * 0.08;
            const foodShake = Math.max(0, chompWave) * Math.sin(elapsedSec * 38) * 2.5;
            const foodScale = Math.max(0.01, enterScale) * foodPop;
            wrap.style.opacity = '1';
            wrap.style.transform = `translate(${foodShake}px, ${-Math.max(0, -chompWave) * 3.5}px) scale(${foodScale})`;
            if (isDrink) {
              // Silky continuous receding liquid level instead of harsh jumps!
              const drainPct = Math.min(100, (elapsedMs / chewDurMs) * 100);
              inner.style.clipPath = `inset(${drainPct.toFixed(1)}% 0% 0% 0%)`;
            } else {
              inner.style.clipPath = BITE_CLIP_PATHS[Math.min(4, curBite)];
            }
          }
        }
        if (labelRef.current) {
          labelRef.current.textContent = isCelebrating ? (isDrink ? 'Refreshing!' : 'Yum!') : scene.itemName;
        }
      }

      // ----------------------------
      // 2) INJECTION (syringe on LEFT side of mascot + continuous emptying)
      // ----------------------------
      else if (scene.kind === 'injection') {
        const introMs = scene.fast ? 180 : 320;
        const drainMs = scene.fast ? 1100 : 1680;
        const drainP = Math.max(0, Math.min(1, (elapsedMs - introMs) / drainMs));
        const smoothP = easeInOutCubic(drainP);
        const stepNum = Math.min(4, Math.floor(drainP * 4));

        const isDone = elapsedMs >= introMs + drainMs;
        const doneElapsed = Math.max(0, elapsedMs - (introMs + drainMs));
        // Gentle nervous tremble while injecting, flinching slightly right away from the needle
        const tremble = !isDone && drainP > 0 ? Math.sin(elapsedSec * 52) * 2.2 : 0;
        const flinch = !isDone && drainP > 0 ? Math.sin(drainP * Math.PI * 4) * 3 : 0;
        const doneHop = isDone ? -Math.abs(Math.sin(doneElapsed / 120)) * 16 : 0;

        // Smoothly glide mascot from right side to center when relieved
        const glideP = isDone ? easeInOutCubic(Math.min(1, doneElapsed / 360)) : 0;
        const mascotBaseX = 232 + (W * 0.5 - 232) * glideP;

        // Smoothly step through crying frames during injection, then relieved happy frames
        const injFrames = isDone ? mascot?.happy : mascot?.injection;
        const injIdx = isDone
          ? Math.floor(doneElapsed / 185)
          : Math.min(5, Math.floor(drainP * 6));
        drawMascot(
          injFrames,
          injIdx,
          mascotBaseX + tremble + flinch,
          138 + doneHop,
          144,
          isDone ? 1 + Math.sin(elapsedSec * 18) * 0.04 : 1 - Math.abs(flinch) * 0.012,
          isDone ? 1 - Math.sin(elapsedSec * 18) * 0.04 : 1 + Math.abs(flinch) * 0.012,
          isDone ? Math.sin(elapsedSec * 12) * 0.05 : tremble * 0.015
        );

        // Syringe on LEFT side, aimed directly into the yellow mascot's left cheek!
        // With angle = -78°, local +y needle points along (+0.978, +0.208) (right & slightly down).
        const baseAngle = (-78 * Math.PI) / 180;
        const introP = introMs > 0 ? Math.min(1, elapsedMs / introMs) : 1;
        const easedIntro = easeInOutCubic(introP);
        const dirX = -Math.sin(baseAngle); // +0.978
        const dirY = Math.cos(baseAngle);  // +0.208
        const needleLen = 47;

        // Glide smoothly from outside left right into the cheek edge (176, 144)
        const cheekEdgeX = mascotBaseX - 58;
        const pokeDepth = !isDone ? (drainP > 0 ? 10 + Math.sin(drainP * Math.PI) * 3 : 0) : 0;
        const retract = (1 - easedIntro) * 38;
        const tipX = cheekEdgeX + pokeDepth - retract + tremble * 0.35;
        const tipY = 144 + Math.sin(drainP * Math.PI * 2) * 1.5;

        const syrX = tipX - dirX * needleLen;
        const syrY = tipY - dirY * needleLen;
        const syrScale = (0.98 + Math.sin(drainP * Math.PI * 4) * 0.025) * enterScale;

        if (!isDone) {
          // Clip right at the cheek seam so the needle tip visibly sinks INSIDE the yellow face!
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, cheekEdgeX + 7, H);
          ctx.clip();
          drawSyringeVector(
            ctx,
            syrX,
            syrY,
            smoothP,
            syrScale,
            baseAngle + Math.sin(drainP * Math.PI * 2) * 0.025
          );
          ctx.restore();

          // Tiny cheek dimple ring right where the needle enters the face
          if (drainP > 0) {
            ctx.save();
            ctx.fillStyle = 'rgba(166, 86, 18, 0.45)';
            ctx.beginPath();
            ctx.ellipse(cheekEdgeX + 6, tipY, 3.2, 6.2, 0.15, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        if (drainP > 0 && stepNum > lastStepFired && stepNum < 4) {
          lastStepFired = stepNum;
          spawnBurst(cheekEdgeX + 4, tipY, 4, '#59c2e8', 'bubble', 55);
        }
        if (isDone && !celebrateFired) {
          celebrateFired = true;
          spawnBurst(W * 0.5, 112, 10, '#66c28e', 'sparkle', 105);
        }
        if (isDone && !secondSparkleFired && doneElapsed >= 550) {
          secondSparkleFired = true;
          spawnBurst(W * 0.5, 110, 8, '#f5c542', 'sparkle', 95);
        }
        if (labelRef.current) {
          labelRef.current.textContent = isDone ? 'All done!' : 'Medicine time...';
        }
      }

      // ----------------------------
      // 3) CLEAN POOP (slow, readable right-to-left mop sweep + bubbles & sparkle burst)
      // ----------------------------
      else if (scene.kind === 'clean') {
        const sweepDurMs = 2300;
        const sweepP = Math.min(1, elapsedMs / sweepDurMs);
        const easedSweep = easeInOutCubic(sweepP);
        const mopX = W + 64 - easedSweep * (W + 148);
        const mopWipe = sweepP >= 0.5;
        const mopAngle = Math.sin(elapsedSec * 9.5) * 0.16;

        // Draw cozy floor band
        ctx.fillStyle = '#9fc07e';
        ctx.fillRect(0, 212, W, H - 212);
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.fillRect(0, 212, W, 4);

        if (!mopWipe) {
          const wobble = Math.sin(elapsedSec * 7) * 0.05;
          drawPoopVector(ctx, W * 0.5, 206, 1.18, wobble);
        } else if (!cleanedBurstFired) {
          cleanedBurstFired = true;
          spawnBurst(W * 0.5, 194, 14, '#ffe066', 'sparkle', 120);
          spawnBurst(W * 0.5, 200, 10, '#9fd8f0', 'bubble', 90);
        } else if (!secondSparkleFired && elapsedMs >= 2650) {
          secondSparkleFired = true;
          spawnBurst(W * 0.5, 182, 10, '#ffe066', 'sparkle', 105);
          spawnBurst(W * 0.5, 192, 7, '#e6f7ff', 'bubble', 80);
        }

        // Trailing soap bubbles behind mop
        trailTimer += dt;
        if (trailTimer > 0.06 && mopX > -20 && mopX < W + 20) {
          trailTimer = 0;
          particles.push({
            x: mopX + 26,
            y: 214 + (Math.random() - 0.5) * 14,
            vx: 20 + Math.random() * 25,
            vy: -18 - Math.random() * 34,
            life: 0,
            maxLife: 0.72,
            size: 5 + Math.random() * 5,
            color: '#e6f7ff',
            kind: 'bubble',
            rot: 0,
            vrot: 0,
          });
        }

        // Soft sweep shadow under mop
        ctx.fillStyle = 'rgba(40, 56, 36, 0.18)';
        ctx.beginPath();
        ctx.ellipse(mopX, 226, 46, 8, 0, 0, Math.PI * 2);
        ctx.fill();
        drawMopVector(ctx, mopX, 202, mopAngle);

        if (labelRef.current) {
          labelRef.current.textContent = mopWipe ? 'Sparkling clean!' : 'Sweeping up...';
        }
      }

      // ----------------------------
      // 4) MUSIC JAM (smooth dancing headphones mascot + equalizer + notes)
      // ----------------------------
      else if (scene.kind === 'music') {
        const beat = Math.abs(Math.sin(elapsedSec * Math.PI * 2.6));
        const grooveY = -beat * 14;
        const grooveRot = Math.sin(elapsedSec * Math.PI * 1.3) * 0.09;
        const grooveSx = 1 + beat * 0.06;
        const grooveSy = 1 - beat * 0.05;

        // Smooth equalizer bars behind mascot
        const barColors = ['#9c7ac4', '#c97ca8', '#e89566', '#9c7ac4', '#7ea2cf'];
        for (let b = 0; b < 5; b++) {
          const bh = 16 + Math.abs(Math.sin(elapsedSec * 7.5 + b * 0.95)) * 42;
          const bx = W / 2 - 58 + b * 29 - 9;
          ctx.fillStyle = barColors[b];
          ctx.globalAlpha = 0.25;
          ctx.beginPath();
          ctx.roundRect(bx, 198 - bh, 18, bh, 9);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        const mIdx = Math.floor(elapsedSec * 7.5);
        drawMascot(mascot?.music, mIdx, W * 0.5, 136 + grooveY, 152, grooveSx, grooveSy, grooveRot);

        noteTimer += dt;
        if (noteTimer > 0.28) {
          noteTimer = 0;
          const side = Math.random() < 0.5 ? -1 : 1;
          particles.push({
            x: W * 0.5 + side * (54 + Math.random() * 20),
            y: 120 + (Math.random() - 0.5) * 30,
            vx: side * (16 + Math.random() * 14),
            vy: -48 - Math.random() * 24,
            life: 0,
            maxLife: 1.05,
            size: 18,
            color: Math.random() < 0.5 ? '#8c52a8' : '#d96c45',
            kind: 'note',
            glyph: Math.random() < 0.5 ? '♪' : '♫',
            rot: 0,
            vrot: (Math.random() - 0.5) * 1.6,
          });
        }

        if (labelRef.current) {
          labelRef.current.textContent = scene.trackTitle;
        }
      }

      // ----------------------------
      // 5) REFUSAL "NO" (full 24-frame expressive head shake + grumpy pout)
      // ----------------------------
      else if (scene.kind === 'no') {
        const noFrames = mascot?.no;
        const seqP = Math.min(0.999, elapsedMs / Math.max(1, totalMs - 240));
        const noIdx =
          noFrames && noFrames.length > 0 ? Math.floor(seqP * noFrames.length) : 0;

        // Strongest head-shake energy during the scrunched-eye frames (0.15..0.6), settling into grumpy pout
        const shakeEnv =
          seqP < 0.65 ? Math.sin((seqP / 0.65) * Math.PI) : 0;
        const shakeX = Math.sin(elapsedSec * 22) * 14 * shakeEnv;
        const tilt = Math.sin(elapsedSec * 22) * 0.08 * shakeEnv;

        drawMascot(
          noFrames && noFrames.length > 0 ? noFrames : mascot?.injection,
          noIdx,
          W * 0.5 + shakeX,
          138,
          154,
          1,
          1,
          tilt
        );

        // Crisp red X badge popping smoothly
        ctx.save();
        ctx.translate(W * 0.5 + 58 + shakeX * 0.45, 72);
        ctx.scale(enterScale, enterScale);
        ctx.fillStyle = '#c44536';
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-6, -6);
        ctx.lineTo(6, 6);
        ctx.moveTo(6, -6);
        ctx.lineTo(-6, 6);
        ctx.stroke();
        ctx.restore();

        if (labelRef.current) {
          labelRef.current.textContent = scene.label ?? '';
        }
      }

      // Step & draw 60fps particles across all scenes
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.rot += pt.vrot * dt;
        if (pt.kind === 'circle') pt.vy += 260 * dt;
        if (pt.kind === 'bubble') pt.vy -= 18 * dt;

        const alpha = (1 - pt.life / pt.maxLife) * exitFade;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);

        if (pt.kind === 'sparkle') {
          drawSparkleShape(ctx, pt.size * (0.85 - 0.35 * (pt.life / pt.maxLife)), pt.color);
        } else if (pt.kind === 'bubble') {
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.strokeStyle = pt.color;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (pt.kind === 'note') {
          ctx.fillStyle = pt.color;
          ctx.font = `700 ${pt.size}px "Fredoka", sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText(pt.glyph ?? '♪', 0, 6);
        } else {
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.restore();

      if (elapsedMs >= totalMs) {
        finished = true;
        onCompleteRef.current(scene);
        return;
      }
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      finished = true;
      cancelAnimationFrame(raf);
    };
  }, [scene]);

  return (
    <div className="absolute inset-0 overflow-hidden select-none">
      <canvas ref={canvasRef} className="w-full h-full block" />

      {/* Food/drink SVG overlay synced directly via refs inside the 60fps loop (zero re-renders!) */}
      {(scene.kind === 'eat' || scene.kind === 'drink') && (
        <div
          ref={foodWrapRef}
          className="absolute pointer-events-none"
          style={
            scene.kind === 'drink'
              ? { left: '24%', top: '43%', width: '98px', height: '98px' }
              : { left: '53%', top: '28%', width: '98px', height: '98px' }
          }
        >
          <div ref={foodInnerRef} className="w-full h-full flex items-center justify-center">
            {renderFoodItemArt(scene.itemId, 'w-[88px] h-[88px] drop-shadow-sm')}
          </div>
        </div>
      )}

      {/* Scene label synced directly via ref */}
      <p
        ref={labelRef}
        className="absolute bottom-5 inset-x-0 text-center font-display font-bold text-sm text-[#3c3027] pointer-events-none drop-shadow-xs px-4"
      />
    </div>
  );
};
