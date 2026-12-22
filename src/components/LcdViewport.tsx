import React, { useEffect, useRef } from 'react';
import { BALANCE, QUALITY_PRESETS, getRoomTheme } from '../core/BalanceConfig';
import { BehaviorEngine } from '../core/BehaviorEngine';
import type {
  ActiveOverlayEffect,
  BehaviorSnapshot,
  GameState,
  PetData,
  RoomThemeId,
  TrickId,
} from '../core/types';
import {
  drawEgg,
  drawPetBed,
  drawPoop,
  drawRoomBackground,
  drawRoomDecor,
  getTimeOfDayBand,
} from './petRenderer';
import { drawDogSheet, preloadDogSheet } from './DogSheetRenderer';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  kind: 'dust' | 'heart' | 'zzz' | 'confetti' | 'sparkle' | 'note' | 'text';
  size: number;
  color: string;
  glyph?: string;
}

interface ToyBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  bounces: number;
  playedWith: boolean;
}

interface LcdViewportProps {
  gameState: GameState;
  pet: PetData;
  themeId: RoomThemeId;
  activeEffect: ActiveOverlayEffect | null;
  activeTrick?: { id: TrickId; startedAt: number; durationMs: number } | null;
  isMusicPlaying?: boolean;
  musicBeatSignal?: number;
  onTapPet: () => void;
  onTapPoop: () => void;
  onBallPlay?: () => void;
  onDebugState?: (snapshot: BehaviorSnapshot) => void;
  greetSignal: number;
}

export const LcdViewport: React.FC<LcdViewportProps> = ({
  gameState,
  pet,
  themeId,
  activeEffect,
  activeTrick = null,
  isMusicPlaying = false,
  musicBeatSignal = 0,
  onTapPet,
  onTapPoop,
  onBallPlay,
  onDebugState,
  greetSignal,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BehaviorEngine>(new BehaviorEngine());
  const particlesRef = useRef<Particle[]>([]);
  const ballRef = useRef<ToyBall | null>(null);
  const lastPetPosRef = useRef<{ x: number; y: number }>({ x: 0.5, y: 0.72 });
  const beatPulseRef = useRef<number>(0);

  const latestPropsRef = useRef({
    gameState,
    pet,
    themeId,
    activeEffect,
    activeTrick,
    isMusicPlaying,
    onBallPlay,
    onDebugState,
  });
  latestPropsRef.current = {
    gameState,
    pet,
    themeId,
    activeEffect,
    activeTrick,
    isMusicPlaying,
    onBallPlay,
    onDebugState,
  };

  // Preload original sprite sheet immediately on mount
  useEffect(() => {
    preloadDogSheet();
  }, []);

  // Trigger cheerful greeting on return (safely ignored if sick or sleeping)
  useEffect(() => {
    if (greetSignal > 0) {
      engineRef.current.triggerReaction('GREETING', pet);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [greetSignal]);

  // Spawn musical notes & groove pulse on music beats
  useEffect(() => {
    if (musicBeatSignal <= 0 || !isMusicPlaying) return;
    beatPulseRef.current = 1.0;
    if (musicBeatSignal % 2 === 0 && !pet.sleeping && !pet.sick) {
      const px = lastPetPosRef.current.x * 360;
      const glyphs = ['♪', '♫'];
      particlesRef.current.push({
        x: px + (Math.random() - 0.5) * 60,
        y: 160,
        vx: (Math.random() - 0.5) * 20,
        vy: -32 - Math.random() * 14,
        life: 0,
        maxLife: 1.35,
        kind: 'note',
        size: 15,
        color: '#b4502d',
        glyph: glyphs[musicBeatSignal % glyphs.length],
      });
    }
  }, [musicBeatSignal, isMusicPlaying, pet.sleeping, pet.sick]);

  // Spawn burst particles when overlay effect changes
  useEffect(() => {
    if (!activeEffect) return;
    const preset = QUALITY_PRESETS[gameState.settings.quality];
    const count = Math.max(2, Math.round(10 * preset.particleMultiplier));
    const px = lastPetPosRef.current.x * 360;
    const py = 205;

    if (activeEffect.type === 'heart') {
      for (let i = 0; i < Math.max(1, Math.round(4 * preset.particleMultiplier)); i++) {
        particlesRef.current.push({
          x: px + (Math.random() - 0.5) * 44,
          y: py - 38 + (Math.random() - 0.5) * 16,
          vx: (Math.random() - 0.5) * 22,
          vy: -38 - Math.random() * 24,
          life: 0,
          maxLife: 1.0 + Math.random() * 0.4,
          kind: 'heart',
          size: 7 + Math.random() * 3,
          color: '#e05a52',
        });
      }
    } else if (activeEffect.type === 'hatch_burst' || activeEffect.type === 'level_up') {
      const colors = ['#f4c542', '#d96c45', '#5b8259', '#e77e56', '#fff5dc'];
      for (let i = 0; i < count + 10; i++) {
        const angle = (Math.PI * 2 * i) / (count + 10) + Math.random() * 0.25;
        const speed = 55 + Math.random() * 90;
        particlesRef.current.push({
          x: px,
          y: py - 12,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40,
          life: 0,
          maxLife: 1.2 + Math.random() * 0.5,
          kind: 'confetti',
          size: 5 + Math.random() * 4,
          color: colors[i % colors.length],
        });
      }
    } else if (activeEffect.type === 'syringe' || activeEffect.type === 'mop') {
      for (let i = 0; i < count; i++) {
        particlesRef.current.push({
          x: px + (Math.random() - 0.5) * 90,
          y: activeEffect.type === 'mop' ? 232 : py - 10 + (Math.random() - 0.5) * 40,
          vx: (Math.random() - 0.5) * 45,
          vy: -35 - Math.random() * 40,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.35,
          kind: 'sparkle',
          size: 5 + Math.random() * 4,
          color: activeEffect.type === 'syringe' ? '#66c28e' : '#f7e9a8',
        });
      }
      particlesRef.current.push({
        x: px,
        y: py - 58,
        vx: 0,
        vy: -26,
        life: 0,
        maxLife: 1.05,
        kind: 'text',
        size: 13,
        color: activeEffect.type === 'syringe' ? '#2d6e4a' : '#8c5a18',
        glyph: activeEffect.type === 'syringe' ? '+25 HP' : 'Spotless!',
      });
    } else if (activeEffect.type === 'food') {
      particlesRef.current.push({
        x: px,
        y: py - 54,
        vx: 0,
        vy: -26,
        life: 0,
        maxLife: 1.05,
        kind: 'text',
        size: 13,
        color: '#b4502d',
        glyph: activeEffect.label ?? 'Yum!',
      });
    }
  }, [activeEffect, gameState.settings.quality]);

  // Smooth 60 FPS loop honoring Quality Preset FPS caps
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const LOGICAL_W = 360;
    const LOGICAL_H = 300;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = LOGICAL_W * dpr;
    canvas.height = LOGICAL_H * dpr;

    let rafId = 0;
    let lastTs = performance.now();
    let lastDrawTs = 0;
    let dustTimer = 0;
    let zzzTimer = 0;
    let lastDebugPush = 0;

    const renderFrame = (nowTs: number) => {
      rafId = requestAnimationFrame(renderFrame);
      const {
        gameState: gs,
        pet: currentPet,
        themeId: tId,
        activeEffect: effect,
        activeTrick: trick,
        onDebugState: pushDebug,
      } = latestPropsRef.current;

      const preset = QUALITY_PRESETS[gs.settings.quality];
      const minFrameMs = 1000 / preset.canvasFpsCap;
      if (nowTs - lastDrawTs < minFrameMs - 2) return;

      const dt = Math.min(0.1, (nowTs - lastTs) / 1000);
      lastTs = nowTs;
      lastDrawTs = nowTs;
      const timeSec = nowTs / 1000;

      // Decay beat groove pulse smoothly
      beatPulseRef.current = Math.max(0, beatPulseRef.current - dt * 3.8);

      // Step Behavior Engine state machine
      const snapshot = engineRef.current.step(
        dt,
        currentPet,
        gs.settings.reducedMotion ? 'LOW' : gs.settings.quality
      );

      // Keep pet centered when performing a trick
      const activeTrickValid = trick && Date.now() - trick.startedAt < trick.durationMs;
      const trickProgress = activeTrickValid
        ? Math.min(1, (Date.now() - trick.startedAt) / trick.durationMs)
        : 0;
      const renderX = activeTrickValid ? 0.5 : snapshot.x;
      lastPetPosRef.current = { x: renderX, y: 0.72 };

      if (pushDebug && nowTs - lastDebugPush > 240) {
        lastDebugPush = nowTs;
        pushDebug(snapshot);
      }

      // Ambient particles
      if (preset.enableDust && snapshot.isMoving && currentPet.stage !== 'EGG' && !activeTrickValid) {
        dustTimer += dt;
        if (dustTimer > 0.22) {
          dustTimer = 0;
          particlesRef.current.push({
            x: renderX * LOGICAL_W - snapshot.facing * 24,
            y: LOGICAL_H * 0.77,
            vx: -snapshot.facing * (14 + Math.random() * 14),
            vy: -10 - Math.random() * 12,
            life: 0,
            maxLife: 0.55,
            kind: 'dust',
            size: 4 + Math.random() * 3.5,
            color: 'rgba(255,255,255,0.62)',
          });
        }
      }

      if (currentPet.sleeping) {
        zzzTimer += dt;
        if (zzzTimer > 1.2) {
          zzzTimer = 0;
          particlesRef.current.push({
            x: renderX * LOGICAL_W + 30,
            y: LOGICAL_H * 0.61,
            vx: 10,
            vy: -20,
            life: 0,
            maxLife: 2.1,
            kind: 'zzz',
            size: 13,
            color: '#f6eccd',
          });
        }
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const theme = getRoomTheme(tId);
      drawRoomBackground(ctx, LOGICAL_W, LOGICAL_H, theme, currentPet.sleeping, timeSec);

      // Ambient drifting meadow pollen / night fireflies (respects quality preset)
      if (preset.enableDust) {
        const hr = new Date().getHours();
        const isEvening = currentPet.sleeping || hr >= 19 || hr < 5;
        const count = isEvening ? 5 : 4;
        for (let i = 0; i < count; i++) {
          const ax = ((timeSec * (isEvening ? 9 : 14) + i * 97) % (LOGICAL_W + 24)) - 12;
          const ay = 65 + (i * 31) % 130 + Math.sin(timeSec * (1.2 + i * 0.2) + i) * 14;
          const pulse = 0.35 + 0.45 * Math.sin(timeSec * 2.4 + i * 1.9);
          ctx.fillStyle = isEvening
            ? `rgba(255, 240, 148, ${pulse.toFixed(2)})`
            : `rgba(255, 255, 245, ${(pulse * 0.65).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(ax, ay, isEvening ? 2.4 : 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const floorY = LOGICAL_H * 0.72;
      const groundY = LOGICAL_H * 0.78;
      const petX = renderX * LOGICAL_W;
      const band = currentPet.sleeping ? 'night' : getTimeOfDayBand();
      const isWarmNight = currentPet.sleeping || band === 'night' || band === 'dusk';

      // Room corner decor (Floor Lamp glows softly at dusk/night or sleep!)
      drawRoomDecor(ctx, gs.activeDecor ?? 'none', 302, floorY + 12, isWarmNight, timeSec);

      // Pet bed centered on the floor behind the dog so the pup sits comfortably inside it
      drawPetBed(ctx, gs.activeBed ?? 'none', LOGICAL_W * 0.5, groundY, isWarmNight);

      // Draw poops behind / beside pet
      for (let i = 0; i < currentPet.poopCount; i++) {
        const px = (currentPet.poopPositions[i] ?? 0.2 + i * 0.14) * LOGICAL_W;
        drawPoop(ctx, px, groundY + 4, timeSec);
      }

      // Ground contact shadow
      const shadowScale = Math.max(0.58, 1 + snapshot.jumpOffsetY / 58);
      ctx.fillStyle = currentPet.sleeping ? 'rgba(15, 22, 18, 0.35)' : 'rgba(42, 36, 26, 0.22)';
      ctx.beginPath();
      ctx.ellipse(
        petX,
        groundY + 3,
        (currentPet.stage === 'EGG' ? 30 : 42) * shadowScale,
        8.5 * shadowScale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      // Render Egg OR the exact original 6x5 dog sprite sheet
      if (currentPet.stage === 'EGG') {
        drawEgg(ctx, petX, groundY, currentPet.eggElapsedSec, timeSec);
        const remaining = Math.max(0, Math.ceil(BALANCE.EGG_TOTAL_SECONDS - currentPet.eggElapsedSec));
        ctx.fillStyle = 'rgba(44, 37, 32, 0.8)';
        ctx.font = '600 12px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          currentPet.eggElapsedSec >= 10 ? 'Hatching!' : `Hatching in ${remaining}s`,
          petX,
          groundY - 102
        );
      } else {
        drawDogSheet(ctx, {
          stage: currentPet.stage,
          behavior: snapshot,
          cx: petX,
          groundY,
          timeSec,
          activeTrick: activeTrickValid ? trick.id : null,
          trickProgress,
          musicBeatPulse: beatPulseRef.current,
          scaleMultiplier: 1.0,
        });
      }

      // Active care overlays (Mop sweep, Syringe, Food bite)
      if (effect) {
        const ageMs = Date.now() - effect.startedAt;
        const p = Math.min(1, ageMs / effect.durationMs);
        if (p < 1) {
          if (effect.type === 'mop') {
            const mopX = 60 + Math.sin(p * Math.PI * 3) * 110 + p * 120;
            const mopY = groundY - 12;
            ctx.save();
            ctx.translate(mopX, mopY);
            ctx.rotate(Math.sin(p * Math.PI * 6) * 0.25);
            ctx.strokeStyle = '#8b5e3c';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(18, -56);
            ctx.stroke();
            ctx.fillStyle = '#e6dec8';
            ctx.strokeStyle = '#4e4236';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(-20, -4, 40, 14, 6);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          } else if (effect.type === 'syringe') {
            const syrX = petX + 58 - p * 28;
            const syrY = groundY - 76 + Math.sin(p * Math.PI) * 14;
            ctx.save();
            ctx.translate(syrX, syrY);
            ctx.rotate(-0.65);
            ctx.fillStyle = '#eaf8f0';
            ctx.strokeStyle = '#2d4a3a';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.roundRect(-18, -7, 36, 14, 3);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#5ec289';
            ctx.fillRect(-14, -4, 20 * (1 - p), 8);
            ctx.strokeStyle = '#6c7c75';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(-18, 0);
            ctx.lineTo(-32, 0);
            ctx.stroke();
            ctx.restore();
          } else if (effect.type === 'food') {
            const fy = groundY - 82 + Math.sin(p * Math.PI) * 28;
            ctx.save();
            ctx.translate(petX + snapshot.facing * 26, fy);
            ctx.fillStyle = '#d96c45';
            ctx.strokeStyle = '#2d2118';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(-12, -8, 24, 16, 6);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fff5e0';
            ctx.font = '700 10px "Fredoka", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(effect.label ? effect.label.slice(0, 1) : '•', 0, 4);
            ctx.restore();
          }
        }
      }

      // Interactive bouncing toy ball (tap empty space to toss!)
      const ball = ballRef.current;
      if (ball) {
        ball.life += dt;
        ball.vy += 420 * dt;
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;

        if (ball.x < 16) {
          ball.x = 16;
          ball.vx = Math.abs(ball.vx) * 0.78;
        } else if (ball.x > LOGICAL_W - 16) {
          ball.x = LOGICAL_W - 16;
          ball.vx = -Math.abs(ball.vx) * 0.78;
        }

        if (ball.y > groundY - 9) {
          ball.y = groundY - 9;
          ball.vy = -Math.abs(ball.vy) * 0.62;
          ball.vx *= 0.88;
          ball.bounces++;
        }

        // Pet bounces the ball when nearby!
        if (!ball.playedWith && !currentPet.sick && !currentPet.sleeping && currentPet.stage !== 'EGG') {
          if (Math.abs(ball.x - petX) < 38 && Math.abs(ball.y - (groundY - 22)) < 46) {
            ball.playedWith = true;
            ball.vy = -215;
            ball.vx = (ball.x >= petX ? 1 : -1) * 95;
            engineRef.current.triggerReaction('HAPPY_JUMP', currentPet);
            latestPropsRef.current.onBallPlay?.();
            particlesRef.current.push({
              x: petX,
              y: groundY - 82,
              vx: 0,
              vy: -28,
              life: 0,
              maxLife: 1.05,
              kind: 'text',
              size: 12.5,
              color: '#5b8259',
              glyph: 'Boing! +1c',
            });
          }
        }

        // Ball contact shadow & crisp striped rubber ball
        const ballHeight = Math.max(0, groundY - 9 - ball.y);
        const bShadow = Math.max(0.35, 1 - ballHeight / 140);
        ctx.fillStyle = 'rgba(42, 36, 26, 0.22)';
        ctx.beginPath();
        ctx.ellipse(ball.x, groundY + 3, 10 * bShadow, 3.2 * bShadow, 0, 0, Math.PI * 2);
        ctx.fill();

        const alpha = ball.life > 3.6 ? Math.max(0, 1 - (ball.life - 3.6) / 0.8) : 1;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(ball.x, ball.y);
        ctx.rotate(ball.life * (ball.vx >= 0 ? 5 : -5));
        ctx.fillStyle = '#e05344';
        ctx.strokeStyle = '#2d1e14';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff5dc';
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI);
        ctx.fill();
        ctx.restore();

        if (ball.life > 4.4) ballRef.current = null;
      }

      // Draw & step particles
      const alive: Particle[] = [];
      for (const pt of particlesRef.current) {
        pt.life += dt;
        if (pt.life >= pt.maxLife) continue;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.kind === 'confetti') pt.vy += 150 * dt;
        const alpha = 1 - pt.life / pt.maxLife;
        ctx.save();
        ctx.globalAlpha = Math.max(0, alpha);
        if (pt.kind === 'dust') {
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size * (0.8 + pt.life), 0, Math.PI * 2);
          ctx.fill();
        } else if (pt.kind === 'heart') {
          ctx.fillStyle = pt.color;
          ctx.translate(pt.x, pt.y);
          const s = pt.size / 10;
          ctx.scale(s, s);
          ctx.beginPath();
          ctx.moveTo(0, 4);
          ctx.bezierCurveTo(-10, -4, -10, -12, 0, -6);
          ctx.bezierCurveTo(10, -12, 10, -4, 0, 4);
          ctx.fill();
        } else if (pt.kind === 'zzz') {
          ctx.fillStyle = pt.color;
          ctx.font = `700 ${pt.size}px "Fredoka", sans-serif`;
          ctx.fillText('z', pt.x, pt.y);
        } else if (pt.kind === 'note') {
          ctx.fillStyle = pt.color;
          ctx.font = `700 ${pt.size}px "Fredoka", sans-serif`;
          ctx.fillText(pt.glyph ?? '♪', pt.x, pt.y);
        } else if (pt.kind === 'text') {
          ctx.font = `700 ${pt.size}px "Fredoka", sans-serif`;
          ctx.textAlign = 'center';
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(255, 252, 244, 0.92)';
          ctx.strokeText(pt.glyph ?? '', pt.x, pt.y);
          ctx.fillStyle = pt.color;
          ctx.fillText(pt.glyph ?? '', pt.x, pt.y);
        } else if (pt.kind === 'confetti') {
          ctx.fillStyle = pt.color;
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.life * 6);
          ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size * 0.65);
        } else if (pt.kind === 'sparkle') {
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        alive.push(pt);
      }
      particlesRef.current = alive;

      if (currentPet.sleeping) {
        ctx.fillStyle = 'rgba(14, 20, 26, 0.2)';
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      }

      // Quiet thought bubble top-left (never over the pet)
      if (
        gs.settings.showThoughtBubbles &&
        currentPet.currentWant &&
        currentPet.stage !== 'EGG' &&
        !currentPet.sleeping &&
        snapshot.clip !== 'HUNGRY'
      ) {
        const bubbleText = currentPet.currentWant.label;
        ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
        const tw = ctx.measureText(bubbleText).width;
        const bw = Math.min(180, tw + 22);
        ctx.fillStyle = 'rgba(255, 252, 244, 0.92)';
        ctx.strokeStyle = '#3c332c';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(12, 12, bw, 25, 11);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = currentPet.sick ? '#b83b2f' : '#3c332c';
        ctx.textAlign = 'left';
        ctx.fillText(bubbleText, 23, 28);
      }

      // Sitter quiet badge top-right
      if (gs.sitter.activeUntilMs && gs.sitter.activeUntilMs > Date.now()) {
        ctx.fillStyle = 'rgba(91, 130, 89, 0.92)';
        ctx.beginPath();
        ctx.roundRect(LOGICAL_W - 96, 12, 84, 23, 10);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Sitter active', LOGICAL_W - 54, 27);
      }

      ctx.restore();
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    if (pet.poopCount > 0 && ny > 0.62) {
      for (const px of pet.poopPositions) {
        if (Math.abs(nx - px) < 0.09) {
          onTapPoop();
          return;
        }
      }
    }

    // Tapping near the pet pats it; tapping open space drops a bouncing toy ball!
    const distFromPet = Math.abs(nx - lastPetPosRef.current.x);
    if (distFromPet > 0.16 && pet.stage !== 'EGG' && !pet.sleeping && !pet.sick) {
      const clickX = nx * 360;
      const clickY = ny * 300;
      const targetDir = lastPetPosRef.current.x * 360 >= clickX ? 1 : -1;
      ballRef.current = {
        x: clickX,
        y: Math.min(200, Math.max(40, clickY)),
        vx: targetDir * (58 + Math.random() * 28),
        vy: -115,
        life: 0,
        bounces: 0,
        playedWith: false,
      };
      return;
    }

    engineRef.current.triggerReaction('TAP_REACT', pet);
    onTapPet();
    if (!pet.sleeping && pet.stage !== 'EGG') {
      particlesRef.current.push({
        x: lastPetPosRef.current.x * 360,
        y: 162,
        vx: (Math.random() - 0.5) * 14,
        vy: -28,
        life: 0,
        maxLife: 0.9,
        kind: 'text',
        size: 12,
        color: '#b4502d',
        glyph: '+1c',
      });
    }
  };

  return (
    <canvas
      ref={canvasRef}
      onClick={handleCanvasClick}
      className="w-full h-full block cursor-pointer touch-manipulation"
      aria-label={`${pet.name} virtual pet viewport`}
    />
  );
};
