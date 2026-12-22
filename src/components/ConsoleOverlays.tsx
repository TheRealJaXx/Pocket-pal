import React, { useEffect, useRef } from 'react';
import { BALANCE, FOOD_CATALOG, PET_BEDS, ROOM_DECOR, ROOM_THEMES, getEffectiveFoodRestore } from '../core/BalanceConfig';
import { computeMoodTier } from '../core/BehaviorEngine';
import { getHygieneCap, isSitterActive } from '../core/PetSimulation';
import { MUSIC_TRACKS } from '../core/SoundFX';
import { SpeciesRegistry } from '../core/SpeciesRegistry';
import type {
  BehaviorSnapshot,
  FoodCategory,
  FoodItem,
  GameState,
  MusicTrackId,
  PetData,
  TrickId,
} from '../core/types';
import { drawDogSheet } from './DogSheetRenderer';
import { ColaArt, HamburgerArt, renderBedArt, renderDecorArt, renderFoodItemArt } from './FoodArt';

/* -------------------------------------------------------------------------- */
/* INLINE LCD MINI-GAME: BONE CATCH (driven by console LEFT / RIGHT / OK)     */
/* -------------------------------------------------------------------------- */
interface FallingItem {
  x: number;
  y: number;
  speed: number;
  kind: 'bone' | 'treat' | 'boot';
}

export const LcdBoneCatch: React.FC<{
  pet: PetData;
  inputDir: -1 | 0 | 1;
  best: number;
  onFinish: (score: number, durationSec: number) => void;
  onScoreTick?: (score: number, timeLeft: number) => void;
}> = ({ pet, inputDir, best, onFinish, onScoreTick }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef(inputDir);
  inputRef.current = inputDir;
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;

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

    let raf = 0;
    const startTs = performance.now();
    let last = startTs;
    let px = W / 2;
    let facing: 1 | -1 = 1;
    let score = 0;
    let timeLeft = 25;
    let spawnTimer = 0.25;
    let done = false;
    let items: FallingItem[] = [];
    let lastPush = 0;

    const loop = (now: number) => {
      if (done) return;
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;

      timeLeft -= dt;
      if (timeLeft <= 0) {
        done = true;
        finishRef.current(score, Math.max(1, Math.round((now - startTs) / 1000)));
        return;
      }

      const dir = inputRef.current;
      if (dir !== 0) {
        facing = dir > 0 ? 1 : -1;
        px = Math.max(40, Math.min(W - 40, px + dir * 245 * dt));
      }

      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnTimer = 0.5 + Math.random() * 0.35;
        const r = Math.random();
        items.push({
          x: 34 + Math.random() * (W - 68),
          y: -18,
          speed: 120 + Math.random() * 75,
          kind: r < 0.24 ? 'boot' : r < 0.44 ? 'treat' : 'bone',
        });
      }

      const next: FallingItem[] = [];
      for (const it of items) {
        it.y += it.speed * dt;
        const hitX = Math.abs(it.x - px) < 36;
        const hitY = it.y > 195 && it.y < 248;
        if (hitX && hitY) {
          score = it.kind === 'boot' ? Math.max(0, score - 2) : score + (it.kind === 'treat' ? 2 : 1);
          continue;
        }
        if (it.y < H + 20) next.push(it);
      }
      items = next;

      if (now - lastPush > 140) {
        lastPush = now;
        onScoreTick?.(score, Math.ceil(timeLeft));
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Cozy meadow background
      const sky = ctx.createLinearGradient(0, 0, 0, H * 0.78);
      sky.addColorStop(0, '#d7e7c5');
      sky.addColorStop(1, '#eef3da');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H * 0.78);
      ctx.fillStyle = '#89ae6a';
      ctx.fillRect(0, H * 0.78, W, H * 0.22);

      // Falling items
      for (const it of items) {
        ctx.save();
        ctx.translate(it.x, it.y);
        if (it.kind === 'bone') {
          ctx.fillStyle = '#fff9eb';
          ctx.strokeStyle = '#3a2e25';
          ctx.lineWidth = 2;
          ctx.fillRect(-10, -4, 20, 8);
          ctx.strokeRect(-10, -4, 20, 8);
          ctx.beginPath();
          ctx.arc(-10, -4, 4.5, 0, Math.PI * 2);
          ctx.arc(-10, 4, 4.5, 0, Math.PI * 2);
          ctx.arc(10, -4, 4.5, 0, Math.PI * 2);
          ctx.arc(10, 4, 4.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (it.kind === 'treat') {
          ctx.fillStyle = '#f4c542';
          ctx.strokeStyle = '#3a2e25';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = '#6e4e35';
          ctx.strokeStyle = '#2d1e13';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(-8, -10, 12, 16, 3);
          ctx.roundRect(-8, 2, 18, 9, 4);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw original dog sprite sheet running!
      const snap: BehaviorSnapshot = {
        state: dir !== 0 ? 'WALK' : 'IDLE_SITTING',
        clip: dir !== 0 ? 'WALK' : 'IDLE_SITTING',
        frameIndex: 0,
        colIndex: 0,
        rowIndex: 0,
        x: px / W,
        facing,
        bobY: 0,
        jumpOffsetY: 0,
        scaleX: 1,
        scaleY: 1,
        mood: 'HAPPY',
        isMoving: dir !== 0,
        stateElapsedSec: t,
      };
      drawDogSheet(ctx, {
        stage: pet.stage === 'EGG' ? 'BABY' : pet.stage,
        behavior: snap,
        cx: px,
        groundY: H * 0.86,
        timeSec: t,
        scaleMultiplier: 0.72,
      });

      // Clean HUD strip inside LCD
      ctx.fillStyle = 'rgba(44, 37, 32, 0.8)';
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`SCORE ${score}`, 14, 24);
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.ceil(timeLeft)}s`, W / 2, 24);
      ctx.textAlign = 'right';
      ctx.fillText(`BEST ${best}`, W - 14, 24);

      ctx.restore();
    };

    raf = requestAnimationFrame(loop);
    return () => {
      done = true;
      cancelAnimationFrame(raf);
    };
  }, [best, pet.stage, onScoreTick]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full block"
      aria-label="Bone Catch mini-game"
    />
  );
};

/* -------------------------------------------------------------------------- */
/* INLINE LCD MINI-GAME: FETCH JUMP (press OK / tap screen to leap fences)    */
/* -------------------------------------------------------------------------- */
export const LcdFetchJump: React.FC<{
  pet: PetData;
  jumpSignal: number;
  best: number;
  onFinish: (score: number, durationSec: number) => void;
}> = ({ pet, jumpSignal, best, onFinish }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const vyRef = useRef(0);
  const pyRef = useRef(0);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;

  useEffect(() => {
    if (jumpSignal > 0 && pyRef.current >= -3) {
      vyRef.current = -390;
    }
  }, [jumpSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 360;
    const H = 300;
    const groundY = H * 0.8;
    const pupX = 88;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;

    pyRef.current = 0;
    vyRef.current = 0;

    let raf = 0;
    const startTs = performance.now();
    let last = startTs;
    let fences: Array<{ x: number; h: number; passed: boolean }> = [];
    let spawnTimer = 1.1;
    let speed = 185;
    let score = 0;
    let done = false;

    const loop = (now: number) => {
      if (done) return;
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;

      vyRef.current += 980 * dt;
      pyRef.current += vyRef.current * dt;
      if (pyRef.current > 0) {
        pyRef.current = 0;
        vyRef.current = 0;
      }

      speed = Math.min(300, speed + 4.5 * dt);
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        spawnTimer = 1.0 + Math.random() * 0.65;
        fences.push({ x: W + 24, h: 28 + Math.random() * 16, passed: false });
      }

      const next: typeof fences = [];
      for (const f of fences) {
        f.x -= speed * dt;
        if (!f.passed && f.x < pupX - 18) {
          f.passed = true;
          score += 1;
        }
        const hitX = f.x < pupX + 20 && f.x + 16 > pupX - 18;
        const hitY = pyRef.current > -f.h + 8;
        if (hitX && hitY) {
          done = true;
          finishRef.current(score, Math.max(1, Math.round((now - startTs) / 1000)));
          return;
        }
        if (f.x > -30) next.push(f);
      }
      fences = next;

      ctx.save();
      ctx.scale(dpr, dpr);

      const sky = ctx.createLinearGradient(0, 0, 0, groundY);
      sky.addColorStop(0, '#c4e2e8');
      sky.addColorStop(1, '#eaf5f2');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, groundY);
      ctx.fillStyle = '#89b372';
      ctx.fillRect(0, groundY, W, H - groundY);

      // Garden fences
      for (const f of fences) {
        ctx.fillStyle = '#b97b4c';
        ctx.strokeStyle = '#3c2a1d';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.roundRect(f.x, groundY - f.h, 16, f.h, [4, 4, 0, 0]);
        ctx.fill();
        ctx.stroke();
      }

      const height = -pyRef.current;
      const rising = vyRef.current < 0;
      const holdTopJump = height > 16;
      const isTakeoff = height > 3 && rising && !holdTopJump;
      const inJumpPose = holdTopJump || isTakeoff;
      const forceFrame = holdTopJump
        ? { row: 1, col: 3 } // Hold top/apex frame of jump until almost reaching the ground
        : isTakeoff
          ? { row: 1, col: 1 } // Brief launch frame
          : null;

      const snap: BehaviorSnapshot = {
        state: inJumpPose ? 'HAPPY_JUMP' : 'WALK',
        clip: inJumpPose ? 'HAPPY_JUMP' : 'WALK',
        frameIndex: 0,
        colIndex: 0,
        rowIndex: 0,
        x: pupX / W,
        facing: 1,
        bobY: 0,
        jumpOffsetY: pyRef.current,
        scaleX: 1,
        scaleY: 1,
        mood: 'HAPPY',
        isMoving: !inJumpPose,
        stateElapsedSec: t,
      };
      drawDogSheet(ctx, {
        stage: pet.stage === 'EGG' ? 'BABY' : pet.stage,
        behavior: snap,
        cx: pupX,
        groundY,
        timeSec: t,
        scaleMultiplier: 0.72,
        forceFrame,
      });

      ctx.fillStyle = 'rgba(44, 37, 32, 0.8)';
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`SCORE ${score}`, 14, 24);
      ctx.textAlign = 'right';
      ctx.fillText(`BEST ${best}`, W - 14, 24);

      ctx.restore();
    };

    raf = requestAnimationFrame(loop);
    return () => {
      done = true;
      cancelAnimationFrame(raf);
    };
  }, [best, pet.stage]);

  return (
    <canvas
      ref={canvasRef}
      onClick={() => {
        if (pyRef.current >= -3) vyRef.current = -390;
      }}
      className="w-full h-full block cursor-pointer"
      aria-label="Fetch Jump mini-game"
    />
  );
};

/* -------------------------------------------------------------------------- */
/* INLINE LCD OVERLAY: FEED MENU (Step 1: Hamburger/Cola · Step 2: Pictures)  */
/* -------------------------------------------------------------------------- */
export const LcdFeedPanel: React.FC<{
  gameState: GameState;
  pet: PetData;
  category: FoodCategory | null;
  items: FoodItem[];
  selectedIdx: number;
  onChooseCategory: (cat: FoodCategory) => void;
  onSelect: (idx: number) => void;
  onServe: (itemId: string) => void;
}> = ({ gameState, pet, category, items, selectedIdx, onChooseCategory, onSelect, onServe }) => {
  // Step 1: Two big picture cards — Hamburger (Food) & Cola (Drink)
  if (category === null) {
    const activeCat: FoodCategory = selectedIdx % 2 === 0 ? 'snack' : 'drink';
    const categories: Array<{
      id: FoodCategory;
      label: string;
      art: React.ReactNode;
    }> = [
      {
        id: 'snack',
        label: 'Food',
        art: <HamburgerArt className="w-20 h-20 drop-shadow-sm" />,
      },
      {
        id: 'drink',
        label: 'Drink',
        art: <ColaArt className="w-20 h-20 drop-shadow-sm" />,
      },
    ];

    return (
      <div className="absolute inset-0 bg-[#f6f1e4]/98 flex flex-col justify-between p-4 text-[#2c2520]">
        <div className="flex items-center justify-between text-xs text-[#6c6157]">
          <span className="font-display font-semibold text-sm text-[#2c2520]">Feed</span>
          <span className="font-medium">Choose one</span>
        </div>

        <div className="grid grid-cols-2 gap-3 my-auto">
          {categories.map((cat) => {
            const isSelected = activeCat === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => onChooseCategory(cat.id)}
                className={`flex flex-col items-center justify-center rounded-2xl border-2 py-4 px-2 transition-all duration-150 cursor-pointer ${
                  isSelected
                    ? 'bg-[#fffcf5] border-[#d96c45] shadow-md scale-[1.03] opacity-100'
                    : 'bg-[#ede5d4] border-[#d4c7b0] opacity-45 grayscale hover:opacity-80 hover:grayscale-0'
                }`}
                aria-label={cat.label}
                aria-pressed={isSelected}
              >
                {cat.art}
                <span className="font-display font-bold text-base mt-1 text-[#2c2520]">
                  {cat.label}
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-[11px] text-center text-[#6c6157]">
          LEFT / RIGHT to pick · OK to open
        </p>
      </div>
    );
  }

  // Step 2: Inside Food or Drink — picture grid + large hero preview
  const catItems = items.filter((i) => i.category === category);
  const safeIdx = selectedIdx % Math.max(1, catItems.length);
  const item = catItems[safeIdx];
  if (!item) return null;

  const owned = gameState.inventory.items[item.id] ?? 0;
  const usable = item.free || owned > 0;
  const restore = getEffectiveFoodRestore(item, pet.stage);

  return (
    <div className="absolute inset-0 bg-[#f6f1e4]/98 flex flex-col justify-between p-3.5 text-[#2c2520]">
      <div className="flex items-center justify-between text-xs text-[#6c6157]">
        <span className="font-display font-semibold text-sm text-[#2c2520] flex items-center gap-1.5">
          {category === 'snack' ? (
            <HamburgerArt className="w-4 h-4" />
          ) : (
            <ColaArt className="w-4 h-4" />
          )}
          {category === 'snack' ? 'Food' : 'Drink'}
        </span>
        <span className="font-mono tabular-nums text-[11px]">
          {safeIdx + 1}/{catItems.length}
        </span>
      </div>

      {/* Selected item big picture showcase */}
      <div className="flex items-center justify-center gap-3.5 my-auto px-2">
        <div
          className={`w-[86px] h-[86px] rounded-2xl border-2 flex items-center justify-center shrink-0 bg-[#fffcf5] shadow-sm ${
            usable ? 'border-[#d96c45]' : 'border-[#d2c5ae] grayscale opacity-55'
          }`}
        >
          {renderFoodItemArt(item.id, 'w-[68px] h-[68px]')}
        </div>
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="font-display text-lg font-bold text-[#2c2520] leading-tight truncate">
            {item.name}
          </p>
          <p className="text-[11px] font-semibold text-[#5e544a]">
            +{restore} hunger
            {item.happinessBonus > 0 ? ` · +${item.happinessBonus} mood` : ''}
          </p>
          <p
            className="text-[11px] font-semibold tabular-nums"
            style={{ color: usable ? '#5b8259' : '#9a3428' }}
          >
            {item.free ? 'Always free' : owned > 0 ? `In pouch: ${owned}` : 'Out of stock'}
          </p>
        </div>
      </div>

      {/* Picture thumbnail strip + Serve action */}
      <div className="space-y-2">
        <div className="grid grid-cols-4 gap-2">
          {catItems.map((it, idx) => {
            const itOwned = gameState.inventory.items[it.id] ?? 0;
            const itUsable = it.free || itOwned > 0;
            const active = idx === safeIdx;
            return (
              <button
                key={it.id}
                onClick={() => onSelect(idx)}
                className={`relative h-12 rounded-xl border-2 flex items-center justify-center transition-all cursor-pointer ${
                  active
                    ? 'bg-[#fffcf5] border-[#d96c45] scale-105 opacity-100'
                    : 'bg-[#ede5d4] border-[#d4c7b0] opacity-45 grayscale hover:opacity-80'
                }`}
                aria-label={it.name}
                aria-pressed={active}
              >
                {renderFoodItemArt(it.id, 'w-9 h-9')}
                {!it.free && (
                  <span
                    className={`absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-mono font-bold flex items-center justify-center border ${
                      itUsable
                        ? 'bg-[#5b8259] text-white border-[#3e5d3c]'
                        : 'bg-[#b83b2f] text-white border-[#7c231b]'
                    }`}
                  >
                    {itOwned}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          disabled={!usable}
          onClick={() => onServe(item.id)}
          className={`w-full py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            usable
              ? 'bg-[#d96c45] text-white hover:bg-[#c65d37]'
              : 'bg-[#e2d9c6] text-[#9b8f82] cursor-not-allowed'
          }`}
        >
          {usable ? `OK to serve ${item.name}` : 'Empty — visit Shop'}
        </button>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* INLINE LCD OVERLAY: MINI-GAME RESULTS                                      */
/* -------------------------------------------------------------------------- */
export interface MiniGameSummary {
  gameId: 'boneCatch' | 'fetchJump';
  game: string;
  score: number;
  coins: number;
  durationSec: number;
  isNewBest: boolean;
}

function formatDuration(sec: number): string {
  const s = Math.max(1, Math.round(sec));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${String(rem).padStart(2, '0')}s`;
}

export const LcdGameResult: React.FC<{
  result: MiniGameSummary;
  onPlayAgain: () => void;
  onDone: () => void;
}> = ({ result, onPlayAgain, onDone }) => {
  return (
    <div className="absolute inset-0 bg-[#f6f1e4]/98 flex flex-col justify-between p-4 text-[#2c2520]">
      <div className="flex items-center justify-between text-xs text-[#6c6157]">
        <span className="font-display font-bold text-sm text-[#2c2520]">{result.game}</span>
        {result.isNewBest ? (
          <span className="font-semibold text-[#c97a16]">New Best</span>
        ) : (
          <span>Finished</span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2 my-auto">
        <div className="rounded-2xl bg-[#fffcf5] border border-[#d6c9b4] py-3.5 px-2 text-center shadow-xs">
          <p className="font-mono tabular-nums text-2xl font-bold text-[#2c2520] leading-none">
            {result.score}
          </p>
          <p className="text-[10px] font-semibold text-[#6c6157] mt-1.5 uppercase tracking-wide">
            Score
          </p>
        </div>

        <div className="rounded-2xl bg-[#fffcf5] border border-[#d6c9b4] py-3.5 px-2 text-center shadow-xs">
          <p className="font-mono tabular-nums text-2xl font-bold text-[#5b8259] leading-none">
            +{result.coins}
          </p>
          <p className="text-[10px] font-semibold text-[#6c6157] mt-1.5 uppercase tracking-wide">
            Coins
          </p>
        </div>

        <div className="rounded-2xl bg-[#fffcf5] border border-[#d6c9b4] py-3.5 px-2 text-center shadow-xs">
          <p className="font-mono tabular-nums text-2xl font-bold text-[#d96c45] leading-none">
            {formatDuration(result.durationSec)}
          </p>
          <p className="text-[10px] font-semibold text-[#6c6157] mt-1.5 uppercase tracking-wide">
            Time
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={onDone}
          className="py-2.5 rounded-xl bg-[#e6dfd0] hover:bg-[#dad1bf] text-[#2c2520] text-xs font-semibold cursor-pointer"
        >
          Back
        </button>
        <button
          onClick={onPlayAgain}
          className="py-2.5 rounded-xl bg-[#5b8259] hover:bg-[#4c6f4b] text-white text-xs font-semibold cursor-pointer"
        >
          Play Again
        </button>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* INLINE LCD OVERLAY: PLAY PICKER                                            */
/* -------------------------------------------------------------------------- */
export const LcdPlayPicker: React.FC<{
  selectedIdx: number;
  highScores: { boneCatch: number; fetchJump: number };
  onLaunch: (game: 'boneCatch' | 'fetchJump') => void;
  lastResult: MiniGameSummary | null;
}> = ({ selectedIdx, highScores, onLaunch, lastResult }) => {
  const games = [
    {
      id: 'boneCatch' as const,
      name: 'Bone Catch',
      desc: 'Use LEFT / RIGHT to catch falling bones & dodge boots.',
      best: highScores.boneCatch,
    },
    {
      id: 'fetchJump' as const,
      name: 'Fetch Jump',
      desc: 'Press OK (or tap screen) to leap cleanly over fences.',
      best: highScores.fetchJump,
    },
  ];
  const g = games[selectedIdx % games.length];

  return (
    <div className="absolute inset-0 bg-[#eef3e3]/96 flex flex-col justify-between p-4 text-[#2c2520]">
      <div className="flex items-center justify-between text-xs text-[#6c6157]">
        <span className="font-display font-semibold text-sm text-[#2c2520]">Mini-Games</span>
        <span className="font-mono tabular-nums">Best {g.best}</span>
      </div>

      <div className="text-center space-y-2 my-auto">
        {lastResult && (
          <p className="text-[11px] font-semibold text-[#5b8259] tabular-nums">
            Last: {lastResult.game} · {lastResult.score} pts · +{lastResult.coins}c · {formatDuration(lastResult.durationSec)}
          </p>
        )}
        <p className="font-display text-2xl font-bold text-[#2c2520]">{g.name}</p>
        <p className="text-xs text-[#5d554c] max-w-[240px] mx-auto leading-relaxed">{g.desc}</p>
      </div>

      <button
        onClick={() => onLaunch(g.id)}
        className="w-full py-2.5 rounded-xl bg-[#5b8259] text-white text-xs font-semibold cursor-pointer"
      >
        OK to play {g.name}
      </button>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* INLINE LCD OVERLAY: LEARN (TRICK SCHOOL)                                   */
/* -------------------------------------------------------------------------- */
export const TRICKS: Array<{ id: TrickId; name: string; desc: string }> = [
  { id: 'sit', name: 'Sit Pretty', desc: 'Calm posture that builds patience.' },
  { id: 'wave', name: 'Paw Wave', desc: 'Friendly greeting with raised front paw.' },
  { id: 'spin', name: 'Twirl Spin', desc: 'Playful full spin for extra cheers.' },
  { id: 'bow', name: 'Play Bow', desc: 'Classic joyful stretch and dip.' },
];

export const LcdLearnOverlay: React.FC<{
  pet: PetData;
  selectedIdx: number;
  onTrain: (trick: TrickId) => void;
}> = ({ pet, selectedIdx, onTrain }) => {
  const trick = TRICKS[selectedIdx % TRICKS.length];
  const learned = (pet.learnedTricks ?? []).includes(trick.id);

  return (
    <div className="absolute inset-x-3 bottom-3 bg-[#faf6ee]/94 border border-[#d6c9b4] rounded-2xl p-3 text-[#2c2520] shadow-md">
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="font-display font-semibold text-sm">{trick.name}</span>
        <span className="text-[11px] font-mono tabular-nums text-[#5b8259]">
          {learned ? 'Mastered' : 'New'} · IQ {pet.intelligence ?? 10}
        </span>
      </div>
      <p className="text-[11px] text-[#6c6157] mb-2">{trick.desc}</p>
      <button
        onClick={() => onTrain(trick.id)}
        className="w-full py-1.5 rounded-xl bg-[#4f8699] text-white text-xs font-semibold cursor-pointer"
      >
        OK to {learned ? 'perform (+5c)' : 'learn (+15c)'}
      </button>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* INLINE LCD OVERLAY: MUSIC BOX                                              */
/* -------------------------------------------------------------------------- */
export const LcdMusicOverlay: React.FC<{
  selectedIdx: number;
  activeTrack: MusicTrackId | null;
  onToggleTrack: (id: MusicTrackId) => void;
}> = ({ selectedIdx, activeTrack, onToggleTrack }) => {
  const track = MUSIC_TRACKS[selectedIdx % MUSIC_TRACKS.length];
  const playing = activeTrack === track.id;

  return (
    <div className="absolute inset-x-3 bottom-3 bg-[#faf6ee]/94 border border-[#d6c9b4] rounded-2xl p-3 text-[#2c2520] shadow-md">
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="font-display font-semibold text-sm">{track.title}</span>
        <span className="text-[11px] text-[#6c6157]">
          {track.mood} · {track.bpm} BPM
        </span>
      </div>
      <button
        onClick={() => onToggleTrack(track.id)}
        className={`w-full py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
          playing ? 'bg-[#d96c45] text-white' : 'bg-[#5b6982] text-white'
        }`}
      >
        {playing ? 'OK to pause melody' : 'OK to play melody'}
      </button>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* INLINE LCD OVERLAY: HEALTH & SITTER                                        */
/* -------------------------------------------------------------------------- */
export const LcdHealthPanel: React.FC<{
  gameState: GameState;
  pet: PetData;
  selectedIdx: number;
  onGiveMedicine: () => void;
  onHireSitter: () => void;
}> = ({ gameState, pet, selectedIdx, onGiveMedicine, onHireSitter }) => {
  const sitterActive = isSitterActive(gameState);
  const option = selectedIdx % 2;

  return (
    <div className="absolute inset-0 bg-[#f6f1e4]/96 flex flex-col justify-between p-4 text-[#2c2520]">
      <div className="flex items-center justify-between">
        <span className="font-display font-semibold text-sm">Health Check</span>
        <span className="font-mono tabular-nums text-xs text-[#6c6157]">
          HP {Math.round(pet.health)}/100
        </span>
      </div>

      <div className="space-y-2.5 my-auto">
        <div
          className={`p-3 rounded-xl border ${
            option === 0 ? 'bg-white border-[#d96c45]' : 'bg-[#eee7da]/70 border-[#ddd2be]'
          }`}
          onClick={onGiveMedicine}
        >
          <p className="font-semibold text-xs">
            {pet.sick
              ? `Medicine syringe (${pet.sickDosesRemaining} dose${pet.sickDosesRemaining === 1 ? '' : 's'} left)`
              : 'No medicine needed right now'}
          </p>
          <p className="text-[11px] text-[#6c6157]">Restores +25 health and +10 energy</p>
        </div>

        <div
          className={`p-3 rounded-xl border ${
            option === 1 ? 'bg-white border-[#d96c45]' : 'bg-[#eee7da]/70 border-[#ddd2be]'
          }`}
          onClick={onHireSitter}
        >
          <p className="font-semibold text-xs">
            Pet Sitter · {sitterActive ? 'Active now' : `${BALANCE.SITTER_COST} coins (3h)`}
          </p>
          <p className="text-[11px] text-[#6c6157] tabular-nums">
            Pauses decay · {gameState.sitter.hiresToday}/{BALANCE.SITTER_MAX_HIRES_PER_DAY} hires today
          </p>
        </div>
      </div>

      <p className="text-[11px] text-center text-[#6c6157]">
        LEFT / RIGHT to choose · OK to apply
      </p>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* INLINE LCD OVERLAY: STATS                                                  */
/* -------------------------------------------------------------------------- */
export const LcdStatsPanel: React.FC<{
  pet: PetData;
  snapshot: BehaviorSnapshot | null;
}> = ({ pet, snapshot }) => {
  const mood = computeMoodTier(pet);
  const hygieneCap = getHygieneCap(pet.poopCount);
  const species = SpeciesRegistry.get(pet.speciesId);

  const rows = [
    { label: 'Hunger', val: Math.round(pet.hunger), color: '#d96c45' },
    { label: 'Hygiene', val: Math.round(pet.hygiene), color: '#4f8699', suffix: pet.poopCount > 0 ? `/${hygieneCap}` : '' },
    { label: 'Mood', val: Math.round(pet.happiness), color: '#c98d29' },
    { label: 'Energy', val: Math.round(pet.energy), color: '#5b8259' },
    { label: 'Health', val: Math.round(pet.health), color: pet.sick ? '#b83b2f' : '#58946b' },
    { label: 'Smarts', val: Math.round(pet.intelligence ?? 10), color: '#5b6982' },
  ];

  return (
    <div className="absolute inset-0 bg-[#f6f1e4]/96 flex flex-col justify-between p-4 text-[#2c2520]">
      <div className="flex items-baseline justify-between">
        <div>
          <span className="font-display font-bold text-base">{pet.name}</span>
          <span className="text-[11px] text-[#6c6157] ml-1.5">{species.stageNames[pet.stage]}</span>
        </div>
        <span className="text-[11px] font-mono tabular-nums text-[#6c6157]">
          {pet.ageHours.toFixed(1)}h · {mood.replace('_', ' ')}
        </span>
      </div>

      <div className="space-y-2 my-auto">
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[62px_1fr_44px] items-center gap-2 text-xs">
            <span className="font-semibold text-[#3f3630]">{r.label}</span>
            <div className="h-2 rounded-full bg-[#e4dac7] overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${r.val}%`, backgroundColor: r.color }} />
            </div>
            <span className="font-mono tabular-nums text-[11px] text-right text-[#6c6157]">
              {r.val}{r.suffix ?? ''}
            </span>
          </div>
        ))}
      </div>

      <p className="text-[11px] text-center text-[#6c6157]">
        Tricks: {(pet.learnedTricks ?? []).length}/4 · State: {snapshot?.state.replace('_', ' ') ?? 'IDLE'}
      </p>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* INLINE LCD OVERLAY: SHOP (Food · Rooms · Beds · Decor)                     */
/* -------------------------------------------------------------------------- */
export type ShopTabId = 'food' | 'theme' | 'bed' | 'decor';

export interface ShopEntry {
  id: string;
  name: string;
  price: number;
  desc: string;
  skyTop?: string;
  floorTop?: string;
}

export function getShopEntries(tab: ShopTabId): ShopEntry[] {
  if (tab === 'food') {
    return FOOD_CATALOG.filter((f) => !f.free).map((f) => ({
      id: f.id,
      name: f.name,
      price: f.price,
      desc: f.category === 'snack' ? `Snack · +${f.restore} hunger` : `Drink · +${f.restore} hunger`,
    }));
  }
  if (tab === 'theme') {
    return ROOM_THEMES.map((t) => ({
      id: t.id,
      name: t.name,
      price: t.price,
      desc: t.description,
      skyTop: t.skyTop,
      floorTop: t.floorTop,
    }));
  }
  if (tab === 'bed') {
    return PET_BEDS.map((b) => ({
      id: b.id,
      name: b.name,
      price: b.price,
      desc: b.description,
    }));
  }
  return ROOM_DECOR.map((d) => ({
    id: d.id,
    name: d.name,
    price: d.price,
    desc: d.description,
  }));
}

export const LcdShopPanel: React.FC<{
  gameState: GameState;
  shopTab: ShopTabId;
  selectedIdx: number;
  onChangeTab: (tab: ShopTabId) => void;
  onSelect: (idx: number) => void;
  onBuy: (kind: ShopTabId, id: string) => void;
}> = ({ gameState, shopTab, selectedIdx, onChangeTab, onSelect, onBuy }) => {
  const entries = getShopEntries(shopTab);
  const safeIdx = selectedIdx % Math.max(1, entries.length);
  const item = entries[safeIdx];
  if (!item) return null;

  const isOwnedFood = shopTab === 'food' ? (gameState.inventory.items[item.id] ?? 0) : 0;
  const isUnlockedTheme =
    shopTab === 'theme' &&
    gameState.inventory.unlockedThemes.includes(item.id as typeof gameState.activeTheme);
  const isActiveTheme = shopTab === 'theme' && gameState.activeTheme === item.id;
  const isUnlockedBed =
    shopTab === 'bed' &&
    gameState.inventory.unlockedBeds.includes(item.id as typeof gameState.activeBed);
  const isActiveBed = shopTab === 'bed' && gameState.activeBed === item.id;
  const isUnlockedDecor =
    shopTab === 'decor' &&
    gameState.inventory.unlockedDecor.includes(item.id as typeof gameState.activeDecor);
  const isActiveDecor = shopTab === 'decor' && gameState.activeDecor === item.id;

  const alreadyOwned = isUnlockedTheme || isUnlockedBed || isUnlockedDecor;
  const isActive = isActiveTheme || isActiveBed || isActiveDecor;
  const canAfford = alreadyOwned || gameState.coins >= item.price;

  const actionLabel = isActive
    ? shopTab === 'theme'
      ? 'Active Room'
      : shopTab === 'bed'
        ? 'Bed Placed'
        : 'Decor Placed'
    : alreadyOwned
      ? shopTab === 'theme'
        ? 'OK to apply room'
        : shopTab === 'bed'
          ? 'OK to place bed'
          : 'OK to place decor'
      : `OK to buy · ${item.price}c`;

  return (
    <div className="absolute inset-0 bg-[#f6f1e4]/98 flex flex-col justify-between p-3.5 text-[#2c2520]">
      {/* Shop category switcher */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-0.5 p-0.5 rounded-xl bg-[#e4dac7]">
          {(
            [
              { id: 'food', label: 'Food' },
              { id: 'theme', label: 'Rooms' },
              { id: 'bed', label: 'Beds' },
              { id: 'decor', label: 'Decor' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => onChangeTab(t.id)}
              className={`px-2 py-1 rounded-lg text-[10px] font-semibold cursor-pointer ${
                shopTab === t.id ? 'bg-[#2c2520] text-[#faf6ee]' : 'text-[#5a5046]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <span className="font-mono tabular-nums text-[11px] font-semibold text-[#8c5a18] shrink-0">
          {gameState.coins}c
        </span>
      </div>

      {/* Selected item preview */}
      <div className="flex items-center gap-3 my-auto px-1">
        <div className="w-[74px] h-[74px] rounded-2xl border-2 border-[#d96c45] bg-[#fffcf5] flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
          {shopTab === 'food' ? (
            renderFoodItemArt(item.id, 'w-14 h-14')
          ) : shopTab === 'theme' && item.skyTop && item.floorTop ? (
            <div className="w-full h-full flex flex-col">
              <div className="flex-1" style={{ backgroundColor: item.skyTop }} />
              <div className="h-[38%]" style={{ backgroundColor: item.floorTop }} />
            </div>
          ) : shopTab === 'bed' ? (
            renderBedArt(item.id, 'w-14 h-14')
          ) : (
            renderDecorArt(item.id, 'w-14 h-14')
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="font-display text-base font-bold text-[#2c2520] truncate">{item.name}</p>
          <p className="text-[11px] text-[#6c6157] line-clamp-2 leading-snug">{item.desc}</p>
          <p
            className="text-[11px] font-semibold tabular-nums"
            style={{
              color: isActive ? '#5b8259' : alreadyOwned ? '#4f8699' : canAfford ? '#8c5a18' : '#9a3428',
            }}
          >
            {shopTab === 'food'
              ? `${item.price} coins · Owned: ${isOwnedFood}`
              : isActive
                ? 'Currently using'
                : alreadyOwned
                  ? 'Unlocked'
                  : `${item.price} coins`}
          </p>
        </div>
      </div>

      {/* Dots + Buy button */}
      <div className="space-y-2">
        <div className="flex justify-center gap-1.5">
          {entries.map((entry, idx) => (
            <button
              key={entry.id}
              onClick={() => onSelect(idx)}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                idx === safeIdx ? 'w-5 bg-[#d96c45]' : 'w-2 bg-[#cbbda5]'
              }`}
              aria-label={`Select ${entry.name}`}
            />
          ))}
        </div>

        <button
          disabled={isActive || !canAfford}
          onClick={() => onBuy(shopTab, item.id)}
          className={`w-full py-2 rounded-xl text-xs font-semibold cursor-pointer ${
            isActive
              ? 'bg-[#dfe6d8] text-[#4f724d] cursor-default'
              : canAfford
                ? 'bg-[#d96c45] hover:bg-[#c65d37] text-white'
                : 'bg-[#e2d9c6] text-[#9b8f82] cursor-not-allowed'
          }`}
        >
          {actionLabel}
        </button>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* INLINE LCD OVERLAY: PET SITTER                                             */
/* -------------------------------------------------------------------------- */
export const LcdSitterPanel: React.FC<{
  gameState: GameState;
  pet: PetData;
  onHire: () => void;
}> = ({ gameState, pet, onHire }) => {
  const sitterActive = isSitterActive(gameState);
  const remainingMs = sitterActive && gameState.sitter.activeUntilMs
    ? Math.max(0, gameState.sitter.activeUntilMs - Date.now())
    : 0;
  const remH = Math.floor(remainingMs / 3600000);
  const remM = Math.floor((remainingMs % 3600000) / 60000);
  const limitReached = gameState.sitter.hiresToday >= BALANCE.SITTER_MAX_HIRES_PER_DAY;
  const canAfford = gameState.coins >= BALANCE.SITTER_COST;
  const canHire = !sitterActive && !limitReached && canAfford;

  return (
    <div className="absolute inset-0 bg-[#eef3e7]/98 flex flex-col justify-between p-4 text-[#2c2520]">
      <div className="flex items-center justify-between text-xs text-[#6c6157]">
        <span className="font-display font-bold text-sm text-[#2c2520]">Pet Sitter</span>
        <span className="font-mono tabular-nums text-[11px]">
          {gameState.sitter.hiresToday}/{BALANCE.SITTER_MAX_HIRES_PER_DAY} today
        </span>
      </div>

      <div className="text-center space-y-2 my-auto">
        <p className="font-display text-2xl font-bold text-[#2c2520]">
          {sitterActive ? 'Sitter Active' : 'Need a break?'}
        </p>
        <p className="text-xs text-[#5e544a] max-w-[240px] mx-auto leading-relaxed">
          {sitterActive
            ? `Watching ${pet.name} for ${remH > 0 ? `${remH}h ` : ''}${remM}m more. All decay is paused.`
            : `Pauses all stat decay for ${BALANCE.SITTER_DURATION_HOURS} hours while you're away.`}
        </p>
        <p
          className="text-xs font-semibold tabular-nums"
          style={{
            color: sitterActive ? '#5b8259' : canHire ? '#8c5a18' : '#9a3428',
          }}
        >
          {sitterActive
            ? 'Care paused'
            : limitReached
              ? 'Daily limit reached'
              : `${BALANCE.SITTER_COST} coins · You have ${gameState.coins}c`}
        </p>
      </div>

      <button
        disabled={!canHire}
        onClick={onHire}
        className={`w-full py-2.5 rounded-xl text-xs font-semibold cursor-pointer ${
          sitterActive
            ? 'bg-[#d9e5d1] text-[#456b43] cursor-default'
            : canHire
              ? 'bg-[#5b8259] hover:bg-[#4d6f4b] text-white'
              : 'bg-[#e2d9c6] text-[#9b8f82] cursor-not-allowed'
        }`}
      >
        {sitterActive
          ? 'Sitter is watching your pup'
          : limitReached
            ? 'Come back tomorrow'
            : !canAfford
              ? `Need ${BALANCE.SITTER_COST} coins`
              : `OK to hire (${BALANCE.SITTER_COST}c)`}
      </button>
    </div>
  );
};
