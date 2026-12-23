import React, { useEffect, useRef } from 'react';
import { BALANCE, QUALITY_PRESETS, getRoomTheme } from '../core/BalanceConfig';
import { BehaviorEngine } from '../core/BehaviorEngine';
import type {
  ActiveOverlayEffect,
  BehaviorSnapshot,
  GameState,
  PetData,
  RoomThemeId,
} from '../core/types';
import {
  drawEgg,
  drawPetBed,
  drawPoop,
  drawRoomBackground,
  drawRoomDecor,
  getTimeOfDayBand,
} from './petRenderer';
import { loadMascotActionSheets, type MascotActionSheets } from '../core/ExtraSheetsProcessor';
import { drawDogSheet, preloadDogSheet, type DogOverrideAnim } from './DogSheetRenderer';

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
  isMusicPlaying?: boolean;
  musicBeatSignal?: number;
  sitterLocked?: boolean;
  onTapPet: () => void;
  onTapPoop: () => void;
  onBallPlay?: () => void;
  onScreenTap?: () => void;
  onSitterBlocked?: () => void;
  greetSignal: number;
}

const VIEW_W = 360;
const VIEW_H = 300;
const WORLD_W = 720;
const MAX_CAM_X = WORLD_W - VIEW_W;
const DECOR_SLOT_XS = [496, 224, 612, 112];

export const LcdViewport: React.FC<LcdViewportProps> = ({
  gameState,
  pet,
  themeId,
  activeEffect,
  isMusicPlaying = false,
  musicBeatSignal = 0,
  sitterLocked = false,
  onTapPet,
  onTapPoop,
  onBallPlay,
  onScreenTap,
  onSitterBlocked,
  greetSignal,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BehaviorEngine>(new BehaviorEngine());
  const particlesRef = useRef<Particle[]>([]);
  const ballRef = useRef<ToyBall | null>(null);
  const mascotRef = useRef<MascotActionSheets | null>(null);
  const lastPetPosRef = useRef<{ x: number; y: number }>({ x: WORLD_W * 0.5, y: 0.72 });
  const beatPulseRef = useRef<number>(0);
  const camXRef = useRef<number>(MAX_CAM_X * 0.5);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startClientX: number;
    startCamX: number;
    movedPx: number;
    manualUntilTs: number;
  }>({
    active: false,
    pointerId: null,
    startClientX: 0,
    startCamX: MAX_CAM_X * 0.5,
    movedPx: 0,
    manualUntilTs: 0,
  });
  const sleepRitualRef = useRef<{
    initialized: boolean;
    wasSleeping: boolean;
    phase: 'walk_to_bed' | 'circle' | 'lie_down' | null;
    startedAt: number;
    startX: number;
    walkX: number;
    bedEntryX: number;
    circleStartAngle: number;
  }>({
    initialized: false,
    wasSleeping: false,
    phase: null,
    startedAt: 0,
    startX: WORLD_W * 0.5,
    walkX: WORLD_W * 0.5,
    bedEntryX: WORLD_W * 0.5,
    circleStartAngle: 0,
  });
  const chaseXRef = useRef<number | null>(null);

  const latestPropsRef = useRef({
    gameState,
    pet,
    themeId,
    activeEffect,
    isMusicPlaying,
    onBallPlay,
  });
  latestPropsRef.current = {
    gameState,
    pet,
    themeId,
    activeEffect,
    isMusicPlaying,
    onBallPlay,
  };

  // Preload original and mascot sprite sheets immediately on mount
  useEffect(() => {
    preloadDogSheet();
    let mounted = true;
    loadMascotActionSheets()
      .then((res) => {
        if (mounted) mascotRef.current = res;
      })
      .catch(() => {
        // Ignore if extra mascot sheet fails to load
      });
    return () => {
      mounted = false;
    };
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
      const px = lastPetPosRef.current.x;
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
    const px = lastPetPosRef.current.x;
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

    const LOGICAL_W = VIEW_W;
    const LOGICAL_H = VIEW_H;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = LOGICAL_W * dpr;
    canvas.height = LOGICAL_H * dpr;

    let rafId = 0;
    let lastTs = performance.now();
    let lastDrawTs = 0;
    let dustTimer = 0;

    const renderFrame = (nowTs: number) => {
      rafId = requestAnimationFrame(renderFrame);
      const {
        gameState: gs,
        pet: currentPet,
        themeId: tId,
        activeEffect: effect,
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

      const floorY = LOGICAL_H * 0.67;
      const groundY = LOGICAL_H * 0.86;
      const bedX = WORLD_W * 0.5;
      // Keep real local time of day so daytime naps stay bright and sunny!
      const band = getTimeOfDayBand();
      const isWarmNight = band === 'night' || band === 'dusk';

      // Track awake -> sleeping transition: walk across the room to the bed, circle, lie down!
      const ritual = sleepRitualRef.current;
      const CIRCLE_RX = 48;
      const CIRCLE_RY = 14;
      const CIRCLE_MS = 2200;
      const LIE_DOWN_MS = 850;
      const WALK_TO_BED_SPEED = 118;

      if (!ritual.initialized) {
        ritual.initialized = true;
        ritual.wasSleeping = currentPet.sleeping;
      } else if (!currentPet.sleeping) {
        ritual.phase = null;
        ritual.wasSleeping = false;
      } else if (!ritual.wasSleeping && currentPet.sleeping && currentPet.stage !== 'EGG') {
        ritual.wasSleeping = true;
        dragRef.current.manualUntilTs = 0;
        const startX = chaseXRef.current ?? snapshot.x * WORLD_W;
        chaseXRef.current = null;
        ritual.startX = startX;
        ritual.walkX = startX;
        const approachFromLeft = startX < bedX;
        ritual.bedEntryX = approachFromLeft ? bedX - CIRCLE_RX : bedX + CIRCLE_RX;
        ritual.circleStartAngle = approachFromLeft ? Math.PI : 0;
        if (Math.abs(startX - bedX) > CIRCLE_RX + 14) {
          ritual.phase = 'walk_to_bed';
        } else {
          ritual.phase = 'circle';
          ritual.startedAt = nowTs;
        }
      }

      let petX = snapshot.x * WORLD_W;
      let petGroundY = groundY;
      let dogOverrideAnim: DogOverrideAnim | null = null;
      let dogOverrideFrameIdx: number | null = null;
      let dogOverrideTurnAngle: number | null = null;
      let dogOverrideFacing: 1 | -1 | null = null;
      let dogOverrideOffsetY: number | null = null;
      let dogBehindBed = false;
      // Only dim softly at real night/dusk — sunny daytime naps stay bright!
      const targetSleepDim = isWarmNight ? 0.14 : 0;
      let sleepDimAlpha = currentPet.sleeping ? targetSleepDim : 0;

      const sitterActiveNow =
        gs.sitter.activeUntilMs !== null && gs.sitter.activeUntilMs > Date.now();
      const activeBall = ballRef.current;

      if (ritual.phase !== null && currentPet.sleeping && currentPet.stage !== 'EGG') {
        if (ritual.phase === 'walk_to_bed') {
          const dx = ritual.bedEntryX - ritual.walkX;
          if (Math.abs(dx) <= 3) {
            ritual.walkX = ritual.bedEntryX;
            ritual.startX = ritual.bedEntryX;
            ritual.phase = 'circle';
            ritual.startedAt = nowTs;
            petX = ritual.bedEntryX;
          } else {
            const dir: 1 | -1 = dx >= 0 ? 1 : -1;
            const step = dir * Math.min(Math.abs(dx), WALK_TO_BED_SPEED * dt);
            ritual.walkX += step;
            petX = ritual.walkX;
            dogOverrideAnim = 'walk';
            dogOverrideFacing = dir;
            dogOverrideOffsetY = 0;
            sleepDimAlpha = 0;
            dustTimer += dt;
            if (preset.enableDust && dustTimer > 0.2) {
              dustTimer = 0;
              particlesRef.current.push({
                x: petX - dir * 24,
                y: groundY - 4,
                vx: -dir * (14 + Math.random() * 14),
                vy: -10 - Math.random() * 10,
                life: 0,
                maxLife: 0.45,
                kind: 'dust',
                size: 4 + Math.random() * 3.5,
                color: 'rgba(255,255,255,0.62)',
              });
            }
          }
        } else {
          const elapsedMs = nowTs - ritual.startedAt;
          if (elapsedMs < CIRCLE_MS) {
            ritual.phase = 'circle';
            const p = elapsedMs / CIRCLE_MS;
            const theta = ritual.circleStartAngle + p * Math.PI * 2;
            const circleX = bedX + Math.cos(theta) * CIRCLE_RX;
            const circleY = groundY + Math.sin(theta) * CIRCLE_RY;

            // Smoothly blend from starting X into the circle at start, and onto bed center at end
            const enterT = Math.min(1, elapsedMs / 240);
            const exitT = elapsedMs > CIRCLE_MS - 260 ? (elapsedMs - (CIRCLE_MS - 260)) / 260 : 0;
            const easedEnter = 1 - Math.pow(1 - enterT, 2);
            let bx = ritual.startX + (circleX - ritual.startX) * easedEnter;
            let by = groundY + (circleY - groundY) * easedEnter;
            if (exitT > 0) {
              bx = bx + (bedX - bx) * exitT;
              by = by + (groundY - by) * exitT;
            }

            petX = bx;
            petGroundY = by;
            dogBehindBed = Math.sin(theta) < 0;

            // Map ellipse tangent direction to clockwise turnA frame 0..11
            const vx = -Math.sin(theta) * CIRCLE_RX;
            const vy = Math.cos(theta) * CIRCLE_RY;
            const tangAngle = ((Math.atan2(vy, vx) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
            dogOverrideAnim = 'turnA';
            dogOverrideTurnAngle = tangAngle;
            dogOverrideFrameIdx = Math.floor((tangAngle / (Math.PI * 2)) * 12) % 12;
            dogOverrideOffsetY = 0;
            sleepDimAlpha = targetSleepDim * 0.2;
          } else if (elapsedMs < CIRCLE_MS + LIE_DOWN_MS) {
            ritual.phase = 'lie_down';
            const lp = (elapsedMs - CIRCLE_MS) / LIE_DOWN_MS;
            petX = bedX;
            petGroundY = groundY;
            dogOverrideAnim = 'lie_down';
            dogOverrideFrameIdx = Math.min(3, Math.floor(lp * 4));
            dogOverrideOffsetY = 0;
            sleepDimAlpha = targetSleepDim * (0.2 + lp * 0.8);
          } else {
            ritual.phase = null;
            petX = bedX;
            petGroundY = groundY;
            sleepDimAlpha = targetSleepDim;
          }
        }
      } else if (currentPet.sleeping && currentPet.stage !== 'EGG') {
        petX = bedX;
      } else if (
        activeBall &&
        !activeBall.playedWith &&
        !sitterActiveNow &&
        !currentPet.sick &&
        !currentPet.sleeping &&
        currentPet.stage !== 'EGG'
      ) {
        // Actively run to chase the tossed toy ball!
        const curX = chaseXRef.current ?? snapshot.x * WORLD_W;
        const dx = activeBall.x - curX;
        if (Math.abs(dx) > 10) {
          const step = Math.sign(dx) * Math.min(Math.abs(dx), 190 * dt);
          const nextX = Math.max(40, Math.min(WORLD_W - 40, curX + step));
          chaseXRef.current = nextX;
          petX = nextX;
          dogOverrideAnim = 'run';
          dogOverrideFacing = dx >= 0 ? 1 : -1;
          dogOverrideOffsetY = -Math.abs(Math.sin(timeSec * 16)) * 3;
          dustTimer += dt;
          if (preset.enableDust && dustTimer > 0.14) {
            dustTimer = 0;
            particlesRef.current.push({
              x: nextX - (dx >= 0 ? 1 : -1) * 24,
              y: groundY - 4,
              vx: -(dx >= 0 ? 1 : -1) * (20 + Math.random() * 14),
              vy: -10 - Math.random() * 10,
              life: 0,
              maxLife: 0.45,
              kind: 'dust',
              size: 4 + Math.random() * 3.5,
              color: 'rgba(255,255,255,0.68)',
            });
          }
        } else {
          chaseXRef.current = curX;
          petX = curX;
        }
      } else if (chaseXRef.current !== null && !currentPet.sleeping && !currentPet.sick && currentPet.stage !== 'EGG') {
        // Smoothly walk back to BehaviorEngine X after chasing the ball
        const targetX = snapshot.x * WORLD_W;
        const dx = targetX - chaseXRef.current;
        if (Math.abs(dx) <= 4) {
          chaseXRef.current = null;
          petX = targetX;
        } else {
          const step = Math.sign(dx) * Math.min(Math.abs(dx), 110 * dt);
          chaseXRef.current += step;
          petX = chaseXRef.current;
          if (snapshot.clip !== 'HAPPY_JUMP') {
            dogOverrideAnim = 'walk';
            dogOverrideFacing = dx >= 0 ? 1 : -1;
          }
        }
      } else {
        chaseXRef.current = null;
      }

      lastPetPosRef.current = { x: petX, y: 0.72 };

      // Smooth scrollable camera following the pet (pauses briefly while user drags/peeks)
      if (!dragRef.current.active && nowTs > dragRef.current.manualUntilTs) {
        const targetCamX = Math.max(0, Math.min(MAX_CAM_X, petX - LOGICAL_W * 0.5));
        const followRate = 1 - Math.exp(-3.6 * dt);
        camXRef.current += (targetCamX - camXRef.current) * followRate;
      }
      const camX = Math.max(0, Math.min(MAX_CAM_X, camXRef.current));
      camXRef.current = camX;

      // Ambient footsteps dust while strolling
      if (preset.enableDust && snapshot.isMoving && currentPet.stage !== 'EGG' && !currentPet.sleeping && dogOverrideAnim === null) {
        dustTimer += dt;
        if (dustTimer > 0.22) {
          dustTimer = 0;
          particlesRef.current.push({
            x: petX - snapshot.facing * 24,
            y: groundY - 4,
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

      ctx.save();
      ctx.scale(dpr, dpr);

      const theme = getRoomTheme(tId);
      drawRoomBackground(ctx, LOGICAL_W, LOGICAL_H, theme, currentPet.sleeping, timeSec, WORLD_W, camX);

      // Ambient drifting meadow pollen / night fireflies (world-space, outdoor themes only for fireflies)
      const isOutdoorTheme = theme.id === 'meadow' || theme.id === 'park';
      ctx.save();
      ctx.translate(-camX, 0);

      if (preset.enableDust && (isOutdoorTheme || !isWarmNight)) {
        const isEvening = isOutdoorTheme && isWarmNight;
        const count = isEvening ? 8 : 6;
        for (let i = 0; i < count; i++) {
          const ax = ((timeSec * (isEvening ? 9 : 14) + i * 117) % (WORLD_W + 24)) - 12;
          const ay = 65 + (i * 31) % 130 + Math.sin(timeSec * (1.2 + i * 0.2) + i) * 14;
          const pulse = 0.35 + 0.45 * Math.sin(timeSec * 2.4 + i * 1.9);
          ctx.fillStyle = isEvening
            ? `rgba(255, 240, 148, ${pulse.toFixed(2)})`
            : `rgba(255, 255, 245, ${(pulse * 0.5).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(ax, ay, isEvening ? 2.4 : 1.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw active decor + all unlocked decor items neatly against the back wall!
      const orderedDecor: GameState['activeDecor'][] = [];
      if (gs.activeDecor && gs.activeDecor !== 'none') orderedDecor.push(gs.activeDecor);
      for (const d of gs.inventory.unlockedDecor ?? []) {
        if (d !== 'none' && !orderedDecor.includes(d)) orderedDecor.push(d);
      }
      orderedDecor.forEach((decorId, idx) => {
        const dx = DECOR_SLOT_XS[idx] ?? 100 + idx * 130;
        drawRoomDecor(ctx, decorId, dx, floorY + 8, isWarmNight, timeSec);
      });

      // Helper to render the pet shadow + sprite/egg at current depth layer
      const drawPetEntity = () => {
        const shadowScale =
          dogOverrideAnim === 'turnA' || dogOverrideAnim === 'lie_down'
            ? 0.96
            : Math.max(0.58, 1 + snapshot.jumpOffsetY / 58);
        ctx.fillStyle = currentPet.sleeping ? 'rgba(15, 22, 18, 0.35)' : 'rgba(42, 36, 26, 0.22)';
        ctx.beginPath();
        ctx.ellipse(
          petX,
          petGroundY + 3,
          (currentPet.stage === 'EGG'
            ? 30
            : currentPet.stage === 'BABY'
              ? 35
              : currentPet.stage === 'TEEN'
                ? 48
                : 54) * shadowScale,
          (currentPet.stage === 'BABY' ? 7.5 : currentPet.stage === 'TEEN' ? 9.5 : 10.5) * shadowScale,
          0,
          0,
          Math.PI * 2
        );
        ctx.fill();

        if (currentPet.stage === 'EGG') {
          drawEgg(ctx, petX, petGroundY, currentPet.eggElapsedSec, timeSec);
          const remaining = Math.max(0, Math.ceil(BALANCE.EGG_TOTAL_SECONDS - currentPet.eggElapsedSec));
          ctx.fillStyle = 'rgba(44, 37, 32, 0.8)';
          ctx.font = '600 12px "Fredoka", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(
            currentPet.eggElapsedSec >= 10 ? 'Hatching!' : `Hatching in ${remaining}s`,
            petX,
            petGroundY - 102
          );
        } else {
          drawDogSheet(ctx, {
            stage: currentPet.stage,
            behavior: snapshot,
            cx: petX,
            groundY: petGroundY,
            timeSec,
            musicBeatPulse: beatPulseRef.current,
            scaleMultiplier: 1.06,
            overrideAnim: dogOverrideAnim,
            overrideFrameIdx: dogOverrideFrameIdx,
            overrideTurnAngle: dogOverrideTurnAngle,
            overrideFacing: dogOverrideFacing,
            overrideOffsetY: dogOverrideOffsetY,
          });
        }
      };

      // Draw poops behind / beside pet across the scrollable world
      for (let i = 0; i < currentPet.poopCount; i++) {
        const px = (currentPet.poopPositions[i] ?? 0.2 + i * 0.14) * WORLD_W;
        drawPoop(ctx, px, groundY + 4, timeSec);
      }

      // Depth-sort bed and dog during bed-circle sleep ritual
      if (dogBehindBed) {
        drawPetEntity();
        drawPetBed(ctx, gs.activeBed ?? 'none', bedX, groundY, isWarmNight);
      } else {
        drawPetBed(ctx, gs.activeBed ?? 'none', bedX, groundY, isWarmNight);
        drawPetEntity();
      }

      // Helper to render a crisp floating mascot badge with soft warm glow
      const drawMascotFrame = (
        frames: HTMLCanvasElement[] | undefined,
        frameIdx: number,
        cx: number,
        cy: number,
        size: number,
        alpha = 1
      ) => {
        if (!frames || frames.length === 0) return;
        const safeIdx = ((Math.floor(frameIdx) % frames.length) + frames.length) % frames.length;
        const frame = frames[safeIdx];
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = 'rgba(255, 251, 240, 0.88)';
        ctx.strokeStyle = 'rgba(56, 44, 34, 0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.54, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(frame, cx - size / 2, cy - size / 2, size, size);
        ctx.restore();
      };

      const mascot = mascotRef.current;

      // Celebratory happy reaction mascot above pet for pats, hatching, and birthdays (world-space)
      if (effect && mascot && (effect.type === 'heart' || effect.type === 'hatch_burst' || effect.type === 'level_up')) {
        const ageMs = Date.now() - effect.startedAt;
        const p = Math.min(1, ageMs / effect.durationMs);
        if (p < 1) {
          const fade = p > 0.85 ? Math.max(0, (1 - p) / 0.15) : Math.min(1, p / 0.12);
          const bubbleX = Math.max(camX + 54, Math.min(camX + LOGICAL_W - 54, petX));
          const bubbleY = 92 - Math.sin(p * Math.PI) * 6;
          const idx = Math.floor((ageMs / 1000) * 5.5) % mascot.happy.length;
          drawMascotFrame(mascot.happy, idx, bubbleX, bubbleY, 80, fade);
        }
      }

      // Interactive bouncing toy ball (tap empty space to toss!)
      const ball = ballRef.current;
      if (ball) {
        ball.life += dt;
        ball.vy += 420 * dt;
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;

        if (ball.x < 24) {
          ball.x = 24;
          ball.vx = Math.abs(ball.vx) * 0.78;
        } else if (ball.x > WORLD_W - 24) {
          ball.x = WORLD_W - 24;
          ball.vx = -Math.abs(ball.vx) * 0.78;
        }

        if (ball.y > groundY - 9) {
          ball.y = groundY - 9;
          ball.vy = -Math.abs(ball.vy) * 0.62;
          ball.vx *= 0.88;
          ball.bounces++;
        }

        // Pet bounces the ball when nearby (disabled when sitter is active)!
        const sitterActiveNow =
          gs.sitter.activeUntilMs !== null && gs.sitter.activeUntilMs > Date.now();
        if (
          !sitterActiveNow &&
          !ball.playedWith &&
          !currentPet.sick &&
          !currentPet.sleeping &&
          currentPet.stage !== 'EGG'
        ) {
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

      // End world-space camera transform!
      ctx.restore();

      if (sleepDimAlpha > 0.005) {
        ctx.fillStyle = `rgba(14, 20, 26, ${sleepDimAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      }

      // BIG unmistakable outlined "Zzz" floating above the sleeping pet (drawn ABOVE dim overlay!)
      if (currentPet.sleeping && ritual.phase === null && currentPet.stage !== 'EGG') {
        const petScreenX = petX - camX;
        const zStageShift =
          currentPet.stage === 'BABY' ? 10 : currentPet.stage === 'TEEN' ? -8 : -16;
        const zLetters = [
          { size: 22, dx: 24, dy: -74 + zStageShift, phase: 0.0 },
          { size: 30, dx: 46, dy: -102 + zStageShift, phase: 0.33 },
          { size: 40, dx: 72, dy: -136 + zStageShift, phase: 0.66 },
        ];
        ctx.save();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        for (const z of zLetters) {
          const cycle = (timeSec * 0.55 + z.phase) % 1;
          const floatY = -cycle * 24;
          const floatX = Math.sin(timeSec * 1.9 + z.phase * 6) * 4 + cycle * 6;
          const alpha =
            cycle < 0.18
              ? cycle / 0.18
              : cycle > 0.78
                ? Math.max(0, (1 - cycle) / 0.22)
                : 1;
          const popScale = 0.88 + 0.18 * Math.sin(cycle * Math.PI);
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(petScreenX + z.dx + floatX, groundY + z.dy + floatY);
          ctx.rotate(-0.14 + Math.sin(timeSec * 1.4 + z.phase * 5) * 0.08);
          ctx.scale(popScale, popScale);
          ctx.font = `700 ${z.size}px "Fredoka", sans-serif`;
          ctx.lineWidth = Math.max(4.5, z.size * 0.17);
          ctx.strokeStyle = '#241b14';
          ctx.strokeText('Z', 0, 0);
          ctx.fillStyle = '#fff6cf';
          ctx.fillText('Z', 0, 0);
          ctx.restore();
        }
        ctx.restore();
      }

      // Continuous headphones music mascot badge pinned to screen corner while a track plays
      if (
        mascot &&
        latestPropsRef.current.isMusicPlaying &&
        !currentPet.sleeping &&
        !currentPet.sick &&
        !sitterActiveNow &&
        !(effect && Date.now() - effect.startedAt < effect.durationMs)
      ) {
        const mx = LOGICAL_W - 56;
        const my = 72 - beatPulseRef.current * 4;
        const mIdx = Math.floor(timeSec * 5) % mascot.music.length;
        drawMascotFrame(mascot.music, mIdx, mx, my, 68, 0.98);
      }

      // Subtle scroll position indicator at the bottom edge while user scrolls or explores
      const showScrollBar =
        dragRef.current.active || nowTs < dragRef.current.manualUntilTs;
      if (showScrollBar) {
        const trackW = 68;
        const trackX = (LOGICAL_W - trackW) / 2;
        const trackY = LOGICAL_H - 11;
        ctx.save();
        ctx.fillStyle = 'rgba(30, 24, 20, 0.25)';
        ctx.beginPath();
        ctx.roundRect(trackX, trackY, trackW, 4, 2);
        ctx.fill();
        const thumbW = trackW * (LOGICAL_W / WORLD_W);
        const thumbX = trackX + (camX / MAX_CAM_X) * (trackW - thumbW);
        ctx.fillStyle = 'rgba(255, 250, 238, 0.88)';
        ctx.beginPath();
        ctx.roundRect(thumbX, trackY, thumbW, 4, 2);
        ctx.fill();
        ctx.restore();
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

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startCamX: camXRef.current,
      movedPx: 0,
      manualUntilTs: dragRef.current.manualUntilTs,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = VIEW_W / Math.max(1, rect.width);
    const deltaClientX = e.clientX - drag.startClientX;
    drag.movedPx = Math.max(drag.movedPx, Math.abs(deltaClientX));
    if (drag.movedPx > 4) {
      camXRef.current = Math.max(
        0,
        Math.min(MAX_CAM_X, drag.startCamX - deltaClientX * scaleX)
      );
      drag.manualUntilTs = performance.now() + 3200;
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    const wasSwipe = drag.movedPx > 8;
    drag.active = false;
    drag.pointerId = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);

    if (wasSwipe) {
      drag.manualUntilTs = performance.now() + 3200;
      return;
    }

    onScreenTap?.();
    if (sitterLocked) {
      onSitterBlocked?.();
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const worldX = nx * VIEW_W + camXRef.current;
    const worldNx = worldX / WORLD_W;

    if (pet.poopCount > 0 && ny > 0.62) {
      for (const px of pet.poopPositions) {
        if (Math.abs(worldNx - px) < 0.055) {
          onTapPoop();
          return;
        }
      }
    }

    // Tapping near the pet pats it; tapping open space drops a bouncing toy ball!
    const distFromPet = Math.abs(worldX - lastPetPosRef.current.x);
    if (distFromPet > 58 && pet.stage !== 'EGG' && !pet.sleeping && !pet.sick) {
      const clickY = ny * VIEW_H;
      const targetDir = lastPetPosRef.current.x >= worldX ? 1 : -1;
      ballRef.current = {
        x: Math.max(24, Math.min(WORLD_W - 24, worldX)),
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
        x: lastPetPosRef.current.x,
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
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      className="w-full h-full block cursor-grab active:cursor-grabbing touch-none"
      aria-label={`${pet.name} virtual pet viewport`}
    />
  );
};
