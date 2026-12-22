import React, { useEffect, useRef, useState } from 'react';
import { BABY_DOG_CELL_RECTS } from '../core/SpeciesRegistry';
import { SoundFX } from '../core/SoundFX';
import type { PetData } from '../core/types';
import { ArrowLeft, ArrowRight, Play, RotateCcw, Trophy } from 'lucide-react';

interface ArcadeGamesProps {
  pet: PetData;
  highScores: { boneCatch: number; fetchJump: number };
  onComplete: (game: 'boneCatch' | 'fetchJump', score: number) => { coinsEarned: number; isNewBest: boolean };
}

type MiniGameId = 'menu' | 'boneCatch' | 'fetchJump';

const SHEET_URL = '/assets/aistudio/1797837358305_3e4a96a5.png';

export const ArcadeGames: React.FC<ArcadeGamesProps> = ({ pet, highScores, onComplete }) => {
  const [selected, setSelected] = useState<MiniGameId>('menu');
  const [lastResult, setLastResult] = useState<{ game: string; score: number; coins: number; isNewBest: boolean } | null>(null);

  const canPlay = pet.stage !== 'EGG' && !pet.sick && !pet.sleeping;

  const handleFinish = (game: 'boneCatch' | 'fetchJump', score: number) => {
    const res = onComplete(game, score);
    setLastResult({
      game: game === 'boneCatch' ? 'Bone Catch' : 'Fetch Jump',
      score,
      coins: res.coinsEarned,
      isNewBest: res.isNewBest,
    });
  };

  if (!canPlay) {
    return (
      <div className="p-6 text-center space-y-2">
        <p className="font-display text-lg text-[#2c2520]">Arcade is resting</p>
        <p className="text-sm text-[#6c6157]">
          {pet.stage === 'EGG'
            ? 'Wait for your egg to hatch before playing mini-games.'
            : pet.sick
              ? `${pet.name} needs medicine and rest before playing.`
              : `Wake ${pet.name} up when ready to play!`}
        </p>
      </div>
    );
  }

  if (selected === 'boneCatch') {
    return (
      <BoneCatchGame
        best={highScores.boneCatch}
        onBack={() => setSelected('menu')}
        onFinish={(score) => handleFinish('boneCatch', score)}
        lastResult={lastResult?.game === 'Bone Catch' ? lastResult : null}
        clearResult={() => setLastResult(null)}
      />
    );
  }

  if (selected === 'fetchJump') {
    return (
      <FetchJumpGame
        best={highScores.fetchJump}
        onBack={() => setSelected('menu')}
        onFinish={(score) => handleFinish('fetchJump', score)}
        lastResult={lastResult?.game === 'Fetch Jump' ? lastResult : null}
        clearResult={() => setLastResult(null)}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-[#2c2520]">Pocket Arcade</h2>
          <p className="text-xs text-[#6c6157]">Play to earn coins and boost happiness (-6 energy per game).</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          onClick={() => {
            SoundFX.click();
            setLastResult(null);
            setSelected('boneCatch');
          }}
          className="text-left p-4 rounded-2xl bg-[#f7f2e7] hover:bg-[#efe6d4] border border-[#ddd2be] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-display text-base font-semibold text-[#2c2520]">Bone Catch</span>
            <span className="font-mono tabular-nums text-xs text-[#6c6157] flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-[#c88a2b]" /> {highScores.boneCatch}
            </span>
          </div>
          <p className="text-xs text-[#6c6157] leading-relaxed mb-3">
            Run left and right to catch falling bones while dodging muddy boots. 25-second rush!
          </p>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#b4502d]">
            <Play className="w-3.5 h-3.5 fill-current" /> Play now
          </span>
        </button>

        <button
          onClick={() => {
            SoundFX.click();
            setLastResult(null);
            setSelected('fetchJump');
          }}
          className="text-left p-4 rounded-2xl bg-[#f7f2e7] hover:bg-[#efe6d4] border border-[#ddd2be] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-display text-base font-semibold text-[#2c2520]">Fetch Jump</span>
            <span className="font-mono tabular-nums text-xs text-[#6c6157] flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-[#c88a2b]" /> {highScores.fetchJump}
            </span>
          </div>
          <p className="text-xs text-[#6c6157] leading-relaxed mb-3">
            One-tap meadow runner! Leap cleanly over garden fences and collect golden treats.
          </p>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5b8259]">
            <Play className="w-3.5 h-3.5 fill-current" /> Play now
          </span>
        </button>
      </div>
    </div>
  );
};

interface FallingObj {
  x: number;
  y: number;
  speed: number;
  kind: 'bone' | 'treat' | 'boot';
}

const BoneCatchGame: React.FC<{
  best: number;
  onBack: () => void;
  onFinish: (score: number) => void;
  lastResult: { score: number; coins: number; isNewBest: boolean } | null;
  clearResult: () => void;
}> = ({ best, onBack, onFinish, lastResult, clearResult }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spriteRef = useRef<HTMLImageElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'over'>('ready');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(25);
  const stateRef = useRef({
    px: 180,
    facing: 1 as 1 | -1,
    dir: 0,
    items: [] as FallingObj[],
    spawnTimer: 0,
    score: 0,
    timeLeft: 25,
    frame: 0,
    frameAcc: 0,
    running: false,
  });

  useEffect(() => {
    const img = new Image();
    img.src = SHEET_URL;
    img.onload = () => { spriteRef.current = img; };
  }, []);

  const start = () => {
    SoundFX.click();
    clearResult();
    stateRef.current = {
      px: 180,
      facing: 1,
      dir: 0,
      items: [],
      spawnTimer: 0.3,
      score: 0,
      timeLeft: 25,
      frame: 0,
      frameAcc: 0,
      running: true,
    };
    setScore(0);
    setTimeLeft(25);
    setPhase('playing');
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') stateRef.current.dir = -1;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') stateRef.current.dir = 1;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if ((e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') && stateRef.current.dir === -1) stateRef.current.dir = 0;
      if ((e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') && stateRef.current.dir === 1) stateRef.current.dir = 0;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 360;
    const H = 240;
    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const st = stateRef.current;

      ctx.clearRect(0, 0, W, H);
      // Sky & grass
      ctx.fillStyle = '#d7e7c5';
      ctx.fillRect(0, 0, W, H * 0.78);
      ctx.fillStyle = '#89ae6a';
      ctx.fillRect(0, H * 0.78, W, H * 0.22);

      if (st.running) {
        st.timeLeft -= dt;
        if (st.timeLeft <= 0) {
          st.running = false;
          setTimeLeft(0);
          setPhase('over');
          SoundFX.hatch();
          onFinish(st.score);
          return;
        }
        setTimeLeft(Math.ceil(st.timeLeft));

        if (st.dir !== 0) {
          st.facing = st.dir > 0 ? 1 : -1;
          st.px = Math.max(36, Math.min(W - 36, st.px + st.dir * 230 * dt));
          st.frameAcc += dt;
          if (st.frameAcc > 0.085) {
            st.frameAcc = 0;
            st.frame = (st.frame + 1) % 6;
          }
        }

        st.spawnTimer -= dt;
        if (st.spawnTimer <= 0) {
          st.spawnTimer = 0.55 + Math.random() * 0.35;
          const r = Math.random();
          const kind: FallingObj['kind'] = r < 0.24 ? 'boot' : r < 0.42 ? 'treat' : 'bone';
          st.items.push({
            x: 28 + Math.random() * (W - 56),
            y: -16,
            speed: 105 + Math.random() * 75,
            kind,
          });
        }

        const nextItems: FallingObj[] = [];
        for (const it of st.items) {
          it.y += it.speed * dt;
          const hitX = Math.abs(it.x - st.px) < 34;
          const hitY = it.y > 165 && it.y < 205;
          if (hitX && hitY) {
            if (it.kind === 'boot') {
              st.score = Math.max(0, st.score - 2);
              SoundFX.error();
            } else {
              st.score += it.kind === 'treat' ? 2 : 1;
              SoundFX.coin();
            }
            setScore(st.score);
            continue;
          }
          if (it.y < H + 20) nextItems.push(it);
        }
        st.items = nextItems;
      }

      // Draw falling items
      for (const it of st.items) {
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

      // Draw pup using real Baby Dog WALK/IDLE sprite sheet
      const row = st.dir !== 0 ? 0 : 4;
      const cell = BABY_DOG_CELL_RECTS[row][st.frame % 6];
      const img = spriteRef.current;
      if (img) {
        const s = 0.56;
        const dw = cell.w * s;
        const dh = cell.h * s;
        const ax = (cell.ax - cell.x) * s;
        const ay = (cell.ay - cell.y) * s;
        ctx.save();
        ctx.translate(st.px, H * 0.87);
        ctx.scale(st.facing, 1);
        ctx.drawImage(img, cell.x, cell.y, cell.w, cell.h, -ax, -ay, dw, dh);
        ctx.restore();
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [onFinish]);

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!stateRef.current.running) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 360;
    const delta = nx - stateRef.current.px;
    if (Math.abs(delta) > 3) {
      stateRef.current.facing = delta > 0 ? 1 : -1;
      stateRef.current.px = Math.max(36, Math.min(324, nx));
      stateRef.current.frameAcc += 0.025;
      if (stateRef.current.frameAcc > 0.085) {
        stateRef.current.frameAcc = 0;
        stateRef.current.frame = (stateRef.current.frame + 1) % 6;
      }
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-[#6c6157]">
        <button onClick={onBack} className="font-semibold hover:text-[#2c2520] cursor-pointer whitespace-nowrap">
          ← Arcade
        </button>
        <div className="flex items-center gap-3 font-mono tabular-nums">
          <span>Score {score}</span>
          <span aria-hidden="true">·</span>
          <span>{timeLeft}s</span>
          <span aria-hidden="true">·</span>
          <span>Best {best}</span>
        </div>
      </div>

      <div className="relative rounded-2xl overflow-hidden border-2 border-[#352f2c] bg-[#d7e7c5]">
        <canvas
          ref={canvasRef}
          width={360}
          height={240}
          onPointerMove={handlePointerMove}
          className="w-full h-auto block touch-none"
        />
        {phase !== 'playing' && (
          <div className="absolute inset-0 bg-[#2c2520]/55 backdrop-blur-[1px] flex flex-col items-center justify-center p-4 text-center text-white">
            <p className="font-display text-lg font-semibold mb-1">
              {phase === 'ready' ? 'Bone Catch' : `Time! Score: ${lastResult?.score ?? score}`}
            </p>
            <p className="text-xs text-white/90 mb-3">
              {phase === 'ready'
                ? 'Drag, tap arrows, or press A/D to catch bones.'
                : `+${lastResult?.coins ?? 0} coins earned${lastResult?.isNewBest ? ' · New best!' : ''}`}
            </p>
            <button
              onClick={start}
              className="px-4 py-2 rounded-xl bg-[#d96c45] hover:bg-[#c55a34] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {phase === 'ready' ? <Play className="w-3.5 h-3.5 fill-current" /> : <RotateCcw className="w-3.5 h-3.5" />}
              {phase === 'ready' ? 'Start game' : 'Play again'}
            </button>
          </div>
        )}
      </div>

      {phase === 'playing' && (
        <div className="grid grid-cols-2 gap-2">
          <button
            onPointerDown={() => { stateRef.current.dir = -1; }}
            onPointerUp={() => { stateRef.current.dir = 0; }}
            onPointerLeave={() => { stateRef.current.dir = 0; }}
            className="min-h-[44px] rounded-xl bg-[#ece4d5] border border-[#d6c9b4] flex items-center justify-center gap-1.5 text-sm font-semibold text-[#2c2520] active:bg-[#dfd4be]"
          >
            <ArrowLeft className="w-4 h-4" /> Left
          </button>
          <button
            onPointerDown={() => { stateRef.current.dir = 1; }}
            onPointerUp={() => { stateRef.current.dir = 0; }}
            onPointerLeave={() => { stateRef.current.dir = 0; }}
            className="min-h-[44px] rounded-xl bg-[#ece4d5] border border-[#d6c9b4] flex items-center justify-center gap-1.5 text-sm font-semibold text-[#2c2520] active:bg-[#dfd4be]"
          >
            Right <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};

interface Fence {
  x: number;
  h: number;
  passed: boolean;
}

const FetchJumpGame: React.FC<{
  best: number;
  onBack: () => void;
  onFinish: (score: number) => void;
  lastResult: { score: number; coins: number; isNewBest: boolean } | null;
  clearResult: () => void;
}> = ({ best, onBack, onFinish, lastResult, clearResult }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spriteRef = useRef<HTMLImageElement | null>(null);
  const [phase, setPhase] = useState<'ready' | 'playing' | 'over'>('ready');
  const [score, setScore] = useState(0);

  const stRef = useRef({
    py: 0,
    vy: 0,
    fences: [] as Fence[],
    spawnTimer: 1.1,
    speed: 175,
    score: 0,
    frame: 0,
    frameAcc: 0,
    running: false,
  });

  useEffect(() => {
    const img = new Image();
    img.src = SHEET_URL;
    img.onload = () => { spriteRef.current = img; };
  }, []);

  const jump = () => {
    const st = stRef.current;
    if (!st.running) return;
    if (st.py >= -2) {
      st.vy = -345;
      SoundFX.jump();
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        e.preventDefault();
        jump();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const start = () => {
    SoundFX.click();
    clearResult();
    stRef.current = {
      py: 0,
      vy: 0,
      fences: [],
      spawnTimer: 1.0,
      speed: 175,
      score: 0,
      frame: 0,
      frameAcc: 0,
      running: true,
    };
    setScore(0);
    setPhase('playing');
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 360;
    const H = 220;
    const groundY = 178;
    const pupX = 78;
    let raf = 0;
    let last = performance.now();

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const st = stRef.current;

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#c4e2e8';
      ctx.fillRect(0, 0, W, groundY);
      ctx.fillStyle = '#89b372';
      ctx.fillRect(0, groundY, W, H - groundY);

      if (st.running) {
        st.vy += 940 * dt;
        st.py += st.vy * dt;
        if (st.py > 0) {
          st.py = 0;
          st.vy = 0;
        }

        st.frameAcc += dt;
        if (st.frameAcc > 0.085) {
          st.frameAcc = 0;
          st.frame = (st.frame + 1) % 6;
        }

        st.speed = Math.min(280, st.speed + 4 * dt);
        st.spawnTimer -= dt;
        if (st.spawnTimer <= 0) {
          st.spawnTimer = 1.05 + Math.random() * 0.7;
          st.fences.push({ x: W + 24, h: 24 + Math.random() * 14, passed: false });
        }

        const nextFences: Fence[] = [];
        for (const f of st.fences) {
          f.x -= st.speed * dt;
          if (!f.passed && f.x < pupX - 18) {
            f.passed = true;
            st.score += 1;
            setScore(st.score);
            SoundFX.coin();
          }
          const hitX = f.x < pupX + 18 && f.x + 18 > pupX - 16;
          const hitY = st.py > -f.h + 6;
          if (hitX && hitY) {
            st.running = false;
            SoundFX.error();
            setPhase('over');
            onFinish(st.score);
            return;
          }
          if (f.x > -30) nextFences.push(f);
        }
        st.fences = nextFences;
      }

      // Draw garden fences
      for (const f of st.fences) {
        ctx.fillStyle = '#b97b4c';
        ctx.strokeStyle = '#3c2a1d';
        ctx.lineWidth = 2;
        ctx.fillRect(f.x, groundY - f.h, 16, f.h);
        ctx.strokeRect(f.x, groundY - f.h, 16, f.h);
      }

      // Draw pup using real Baby Dog WALK (row 0) or HAPPY_JUMP (row 1) sprite sheet
      const row = st.py < -2 ? 1 : 0;
      const cell = BABY_DOG_CELL_RECTS[row][st.frame % 6];
      const img = spriteRef.current;
      if (img) {
        const s = 0.56;
        const dw = cell.w * s;
        const dh = cell.h * s;
        const ax = (cell.ax - cell.x) * s;
        const ay = (cell.ay - cell.y) * s;
        ctx.drawImage(img, cell.x, cell.y, cell.w, cell.h, pupX - ax, groundY + st.py - ay, dw, dh);
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [onFinish]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-xs text-[#6c6157]">
        <button onClick={onBack} className="font-semibold hover:text-[#2c2520] cursor-pointer whitespace-nowrap">
          ← Arcade
        </button>
        <div className="flex items-center gap-3 font-mono tabular-nums">
          <span>Score {score}</span>
          <span aria-hidden="true">·</span>
          <span>Best {best}</span>
        </div>
      </div>

      <div
        onPointerDown={() => {
          if (phase === 'playing') jump();
        }}
        className="relative rounded-2xl overflow-hidden border-2 border-[#352f2c] bg-[#c4e2e8] cursor-pointer select-none"
      >
        <canvas ref={canvasRef} width={360} height={220} className="w-full h-auto block touch-none" />
        {phase !== 'playing' && (
          <div className="absolute inset-0 bg-[#2c2520]/55 backdrop-blur-[1px] flex flex-col items-center justify-center p-4 text-center text-white">
            <p className="font-display text-lg font-semibold mb-1">
              {phase === 'ready' ? 'Fetch Jump' : `Bonk! Score: ${lastResult?.score ?? score}`}
            </p>
            <p className="text-xs text-white/90 mb-3">
              {phase === 'ready'
                ? 'Tap anywhere or press Space to jump over fences.'
                : `+${lastResult?.coins ?? 0} coins earned${lastResult?.isNewBest ? ' · New best!' : ''}`}
            </p>
            <button
              onClick={start}
              className="px-4 py-2 rounded-xl bg-[#5b8259] hover:bg-[#4c6f4b] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {phase === 'ready' ? <Play className="w-3.5 h-3.5 fill-current" /> : <RotateCcw className="w-3.5 h-3.5" />}
              {phase === 'ready' ? 'Start game' : 'Play again'}
            </button>
          </div>
        )}
      </div>

      {phase === 'playing' && (
        <button
          onPointerDown={jump}
          className="w-full min-h-[46px] rounded-xl bg-[#ece4d5] border border-[#d6c9b4] font-semibold text-sm text-[#2c2520] active:bg-[#dfd4be]"
        >
          Tap to jump
        </button>
      )}
    </div>
  );
};
