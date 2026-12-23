import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Apple,
  ArrowLeft,
  Bone,
  Calculator,
  Droplets,
  Heart,
  PawPrint,
  RotateCw,
  Sparkles,
  Star,
  Sun,
} from 'lucide-react';
import { loadEducationSheet, type EducationSheet } from '../core/ExtraSheetsProcessor';
import { SoundFX } from '../core/SoundFX';

export type EduGameId = 'memory' | 'math' | 'pipes';

export const EDU_GAMES: Array<{
  id: EduGameId;
  name: string;
  tagline: string;
  accent: string;
  softBg: string;
}> = [
  {
    id: 'memory',
    name: 'Memory',
    tagline: 'Match 6 pairs',
    accent: '#5b8259',
    softBg: '#e4efe2',
  },
  {
    id: 'math',
    name: 'Maths',
    tagline: '5 quick sums',
    accent: '#d96c45',
    softBg: '#f9e7df',
  },
  {
    id: 'pipes',
    name: 'Pipes',
    tagline: 'Fill the bowl',
    accent: '#3b8fb0',
    softBg: '#dff0f6',
  },
];

/* -------------------------------------------------------------------------- */
/* Animated Teacher Mascot Badge (uses user's Education_ca6a0411.jpg sheet)   */
/* -------------------------------------------------------------------------- */
const TeacherBadge: React.FC<{ size?: number }> = ({ size = 48 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let active = true;
    let raf = 0;
    let sheet: EducationSheet | null = null;

    loadEducationSheet()
      .then((res) => {
        if (active) sheet = res;
      })
      .catch(() => {
        // Ignore gracefully
      });

    const canvas = canvasRef.current;
    if (!canvas) return () => { active = false; };
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => { active = false; };

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr;
    canvas.height = size * dpr;

    const loop = (now: number) => {
      if (!active) return;
      raf = requestAnimationFrame(loop);
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);
      if (sheet && sheet.frames.length > 0) {
        const idx = Math.floor((now / 1000) * 5) % sheet.frames.length;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(sheet.frames[idx], 0, 0, size, size);
      }
      ctx.restore();
    };
    raf = requestAnimationFrame(loop);
    return () => {
      active = false;
      cancelAnimationFrame(raf);
    };
  }, [size]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className="block shrink-0"
      aria-label="Education teacher mascot"
    />
  );
};

/* -------------------------------------------------------------------------- */
/* Shared Compact Win Card                                                    */
/* -------------------------------------------------------------------------- */
const EduResultCard: React.FC<{
  title: string;
  summary: string;
  coins: number;
  onAgain: () => void;
  onBack: () => void;
}> = ({ title, summary, coins, onAgain, onBack }) => (
  <div className="flex flex-col items-center justify-center my-auto text-center px-3 space-y-2.5">
    <div className="w-11 h-11 rounded-full bg-[#fff5d6] border border-[#e6cb7a] flex items-center justify-center text-[#b47a18] shadow-xs">
      <Sparkles className="w-6 h-6" />
    </div>
    <div>
      <p className="font-display font-bold text-xl text-[#2c2520] leading-tight">{title}</p>
      <p className="text-xs text-[#6c6157] mt-0.5">{summary}</p>
    </div>
    <span className="px-3 py-1 rounded-full bg-[#fef3d0] border border-[#e2c267] text-[#8a5d10] font-display font-bold text-sm">
      +{coins} coins
    </span>
    <div className="flex items-center gap-2 pt-1">
      <button
        type="button"
        onClick={onBack}
        className="px-3.5 py-1.5 rounded-xl border border-[#d6c9b2] bg-white text-[#4f4338] text-xs font-semibold hover:bg-[#f0e9db] cursor-pointer"
      >
        Puzzles
      </button>
      <button
        type="button"
        onClick={onAgain}
        className="px-4 py-1.5 rounded-xl bg-[#5b8259] text-white text-xs font-semibold shadow-xs hover:bg-[#4c6f4a] cursor-pointer"
      >
        Play again
      </button>
    </div>
  </div>
);

/* -------------------------------------------------------------------------- */
/* GAME 1: MEMORY MATCH (4x3 grid, 6 pairs)                                   */
/* -------------------------------------------------------------------------- */
interface MemCard {
  uid: number;
  pairId: number;
  flipped: boolean;
  matched: boolean;
}

const MEM_ICONS = [
  { Icon: Bone, color: '#b8763e', bg: '#f7ece0' },
  { Icon: PawPrint, color: '#d96c45', bg: '#fbe7df' },
  { Icon: Star, color: '#cf961d', bg: '#fdf4d6' },
  { Icon: Apple, color: '#c44536', bg: '#fae5e2' },
  { Icon: Heart, color: '#d15678', bg: '#fce8ee' },
  { Icon: Sun, color: '#3b8fb0', bg: '#e0f1f7' },
];

function createMemoryDeck(): MemCard[] {
  const list: MemCard[] = [];
  for (let p = 0; p < 6; p++) {
    list.push({ uid: p * 2, pairId: p, flipped: false, matched: false });
    list.push({ uid: p * 2 + 1, pairId: p, flipped: false, matched: false });
  }
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const MemoryPuzzle: React.FC<{
  onBack: () => void;
  onWin: (coins: number, label: string) => void;
}> = ({ onBack, onWin }) => {
  const [deck, setDeck] = useState<MemCard[]>(() => createMemoryDeck());
  const [picked, setPicked] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);
  const [wonCoins, setWonCoins] = useState<number | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const matchedPairs = deck.filter((c) => c.matched).length / 2;

  const reset = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    SoundFX.click();
    setDeck(createMemoryDeck());
    setPicked([]);
    setMoves(0);
    setLocked(false);
    setWonCoins(null);
  };

  const handleFlip = (index: number) => {
    if (locked || wonCoins !== null) return;
    const card = deck[index];
    if (!card || card.flipped || card.matched) return;
    SoundFX.click();

    const next = deck.map((c, i) => (i === index ? { ...c, flipped: true } : c));
    const nextPicked = [...picked, index];
    setDeck(next);
    setPicked(nextPicked);

    if (nextPicked.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const [aIdx, bIdx] = nextPicked;
      if (next[aIdx].pairId === next[bIdx].pairId) {
        SoundFX.coin();
        const afterMatch = next.map((c, i) =>
          i === aIdx || i === bIdx ? { ...c, matched: true } : c
        );
        setDeck(afterMatch);
        setPicked([]);
        const done = afterMatch.every((c) => c.matched);
        if (done) {
          const coins = Math.max(8, 18 - Math.max(0, nextMoves - 6));
          setWonCoins(coins);
          onWin(coins, `Memory cleared in ${nextMoves} moves!`);
        }
      } else {
        setLocked(true);
        timerRef.current = window.setTimeout(() => {
          setDeck((cur) =>
            cur.map((c, i) =>
              i === aIdx || i === bIdx ? { ...c, flipped: false } : c
            )
          );
          setPicked([]);
          setLocked(false);
        }, 680);
      }
    }
  };

  return (
    <div className="absolute inset-0 bg-[#f6f1e4] flex flex-col p-3 text-[#2c2520]">
      <div className="flex items-center justify-between mb-1.5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#5b4f44] hover:text-[#2c2520] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>
        <span className="font-display font-bold text-sm">Memory</span>
        <span className="text-[11px] font-semibold text-[#6c6157]">
          {matchedPairs}/6 · {moves}m
        </span>
      </div>

      {wonCoins !== null ? (
        <EduResultCard
          title="Great memory!"
          summary={`Matched all 6 pairs in ${moves} moves.`}
          coins={wonCoins}
          onAgain={reset}
          onBack={onBack}
        />
      ) : (
        <div className="grid grid-cols-4 gap-2 flex-1 min-h-0 py-1">
          {deck.map((card, idx) => {
            const meta = MEM_ICONS[card.pairId];
            const Icon = meta.Icon;
            const revealed = card.flipped || card.matched;
            return (
              <button
                key={card.uid}
                type="button"
                onClick={() => handleFlip(idx)}
                className={`rounded-xl border-2 flex items-center justify-center transition-transform active:scale-95 cursor-pointer ${
                  card.matched
                    ? 'border-[#5b8259] bg-[#e4f0e2] shadow-xs'
                    : revealed
                      ? 'border-[#9c876a] shadow-xs'
                      : 'border-[#c8b99c] bg-[#d9cbb2] hover:bg-[#d2c1a4]'
                }`}
                style={revealed && !card.matched ? { backgroundColor: meta.bg } : undefined}
                aria-label={revealed ? `Card ${card.pairId + 1}` : 'Hidden card'}
              >
                {revealed ? (
                  <Icon className="w-7 h-7" style={{ color: meta.color }} strokeWidth={2.4} />
                ) : (
                  <span className="font-display font-bold text-lg text-[#8c7a61]">?</span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* GAME 2: QUICK MATHS (5 bite-sized sums)                                    */
/* -------------------------------------------------------------------------- */
interface MathQuestion {
  prompt: string;
  answer: number;
  choices: number[];
}

function generateMathRound(total = 5): MathQuestion[] {
  const qs: MathQuestion[] = [];
  for (let i = 0; i < total; i++) {
    let a = 0;
    let b = 0;
    let answer = 0;
    let prompt = '';
    const roll = i < 2 ? 0 : Math.random() < 0.45 ? 0 : Math.random() < 0.7 ? 1 : 2;
    if (roll === 0) {
      a = 3 + Math.floor(Math.random() * 16);
      b = 2 + Math.floor(Math.random() * 14);
      answer = a + b;
      prompt = `${a} + ${b} = ?`;
    } else if (roll === 1) {
      a = 10 + Math.floor(Math.random() * 16);
      b = 2 + Math.floor(Math.random() * Math.min(12, a - 1));
      answer = a - b;
      prompt = `${a} − ${b} = ?`;
    } else {
      a = 2 + Math.floor(Math.random() * 7);
      b = 2 + Math.floor(Math.random() * 6);
      answer = a * b;
      prompt = `${a} × ${b} = ?`;
    }
    const set = new Set<number>([answer]);
    while (set.size < 4) {
      const offset = (Math.floor(Math.random() * 5) + 1) * (Math.random() < 0.5 ? 1 : -1);
      const fake = answer + offset;
      if (fake >= 0) set.add(fake);
    }
    const choices = Array.from(set).sort(() => Math.random() - 0.5);
    qs.push({ prompt, answer, choices });
  }
  return qs;
}

const MathPuzzle: React.FC<{
  onBack: () => void;
  onWin: (coins: number, label: string) => void;
}> = ({ onBack, onWin }) => {
  const [questions, setQuestions] = useState<MathQuestion[]>(() => generateMathRound(5));
  const [idx, setIdx] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [feedback, setFeedback] = useState<{ choice: number; ok: boolean } | null>(null);
  const [doneCoins, setDoneCoins] = useState<number | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const current = questions[idx];

  const reset = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    SoundFX.click();
    setQuestions(generateMathRound(5));
    setIdx(0);
    setCorrect(0);
    setFeedback(null);
    setDoneCoins(null);
  };

  const pickAnswer = (val: number) => {
    if (feedback || doneCoins !== null || !current) return;
    const ok = val === current.answer;
    if (ok) SoundFX.coin();
    else SoundFX.error();
    const nextCorrect = ok ? correct + 1 : correct;
    setCorrect(nextCorrect);
    setFeedback({ choice: val, ok });

    timerRef.current = window.setTimeout(() => {
      setFeedback(null);
      if (idx + 1 >= questions.length) {
        const coins = 3 + nextCorrect * 3;
        setDoneCoins(coins);
        onWin(coins, `Maths done: ${nextCorrect}/${questions.length} right!`);
      } else {
        setIdx((i) => i + 1);
      }
    }, 520);
  };

  return (
    <div className="absolute inset-0 bg-[#f6f1e4] flex flex-col p-3 text-[#2c2520]">
      <div className="flex items-center justify-between mb-1">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#5b4f44] hover:text-[#2c2520] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>
        <span className="font-display font-bold text-sm">Maths</span>
        <span className="text-[11px] font-semibold text-[#6c6157]">
          {doneCoins !== null ? '5/5' : `${idx + 1}/5`} · {correct} ok
        </span>
      </div>

      {/* Tiny progress dots */}
      <div className="flex justify-center gap-1.5 mb-2">
        {questions.map((_, qIdx) => (
          <span
            key={qIdx}
            className={`h-1.5 rounded-full transition-all ${
              qIdx < idx || doneCoins !== null
                ? 'w-5 bg-[#5b8259]'
                : qIdx === idx
                  ? 'w-6 bg-[#d96c45]'
                  : 'w-3 bg-[#d9cdb6]'
            }`}
          />
        ))}
      </div>

      {doneCoins !== null ? (
        <EduResultCard
          title={correct === 5 ? 'Perfect score!' : correct >= 3 ? 'Nice sums!' : 'Good try!'}
          summary={`You got ${correct} out of ${questions.length} right.`}
          coins={doneCoins}
          onAgain={reset}
          onBack={onBack}
        />
      ) : (
        <div className="flex flex-col flex-1 justify-between min-h-0">
          <div className="flex-1 flex flex-col items-center justify-center rounded-2xl bg-white border-2 border-[#dfd4be] shadow-xs my-1">
            <span className="text-[11px] uppercase tracking-wide font-semibold text-[#8c7e6d]">
              Solve
            </span>
            <p className="font-display font-bold text-4xl text-[#2c2520] mt-0.5">
              {current.prompt}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-2">
            {current.choices.map((val) => {
              const isPicked = feedback?.choice === val;
              const isRightReveal = feedback && !feedback.ok && val === current.answer;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => pickAnswer(val)}
                  className={`py-3 rounded-xl border-2 font-display font-bold text-xl transition-all active:scale-95 cursor-pointer ${
                    isPicked
                      ? feedback.ok
                        ? 'bg-[#5b8259] border-[#456743] text-white'
                        : 'bg-[#c44536] border-[#963024] text-white'
                      : isRightReveal
                        ? 'bg-[#dfeedc] border-[#5b8259] text-[#2d572c]'
                        : 'bg-white border-[#d6c9b2] text-[#2c2520] hover:bg-[#fff8ea]'
                  }`}
                >
                  {val}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* GAME 3: CONNECT THE PIPES (4x4 water flow puzzle, always solvable!)        */
/* -------------------------------------------------------------------------- */
// Bitmask for open sides: Top=1, Right=2, Bottom=4, Left=8
const TOP = 1;
const RIGHT = 2;
const BOTTOM = 4;
const LEFT = 8;

interface PipeTile {
  baseMask: number; // at rotation 0
  rot: number;      // 0..3 clockwise 90° steps
  fixed?: boolean;
}

function rotateMask(mask: number, rot: number): number {
  let m = mask;
  const steps = ((rot % 4) + 4) % 4;
  for (let i = 0; i < steps; i++) {
    let next = 0;
    if (m & TOP) next |= RIGHT;
    if (m & RIGHT) next |= BOTTOM;
    if (m & BOTTOM) next |= LEFT;
    if (m & LEFT) next |= TOP;
    m = next;
  }
  return m;
}

function computeFlow(grid: PipeTile[]): { filled: boolean[]; solved: boolean } {
  const N = 4;
  const filled = new Array(N * N).fill(false);
  const startMask = rotateMask(grid[0].baseMask, grid[0].rot);
  // Water enters from left edge into cell (0,0)
  if ((startMask & LEFT) === 0) return { filled, solved: false };

  const queue: number[] = [0];
  filled[0] = true;

  const dirs = [
    { dr: -1, dc: 0, out: TOP, opp: BOTTOM },
    { dr: 0, dc: 1, out: RIGHT, opp: LEFT },
    { dr: 1, dc: 0, out: BOTTOM, opp: TOP },
    { dr: 0, dc: -1, out: LEFT, opp: RIGHT },
  ];

  while (queue.length > 0) {
    const idx = queue.shift()!;
    const r = Math.floor(idx / N);
    const c = idx % N;
    const m = rotateMask(grid[idx].baseMask, grid[idx].rot);
    for (const d of dirs) {
      if ((m & d.out) === 0) continue;
      const nr = r + d.dr;
      const nc = c + d.dc;
      if (nr < 0 || nr >= N || nc < 0 || nc >= N) continue;
      const nIdx = nr * N + nc;
      if (filled[nIdx]) continue;
      const nm = rotateMask(grid[nIdx].baseMask, grid[nIdx].rot);
      if (nm & d.opp) {
        filled[nIdx] = true;
        queue.push(nIdx);
      }
    }
  }

  const endMask = rotateMask(grid[15].baseMask, grid[15].rot);
  const solved = filled[15] && (endMask & RIGHT) !== 0;
  return { filled, solved };
}

function generatePipePuzzle(): PipeTile[] {
  const N = 4;
  // Build a guaranteed random path from (0,0) to (3,3) moving right or down (with occasional fun wiggle)
  const path: Array<[number, number]> = [[0, 0]];
  let r = 0;
  let c = 0;
  while (r < N - 1 || c < N - 1) {
    const options: Array<[number, number]> = [];
    if (c < N - 1) options.push([r, c + 1]);
    if (r < N - 1) options.push([r + 1, c]);
    const pick = options[Math.floor(Math.random() * options.length)];
    [r, c] = pick;
    path.push([r, c]);
  }

  const reqMask = new Array<number>(N * N).fill(0);
  // Start enters from LEFT, exit leaves through RIGHT
  reqMask[0] |= LEFT;
  reqMask[15] |= RIGHT;

  for (let i = 0; i < path.length - 1; i++) {
    const [r1, c1] = path[i];
    const [r2, c2] = path[i + 1];
    const idx1 = r1 * N + c1;
    const idx2 = r2 * N + c2;
    if (c2 === c1 + 1) {
      reqMask[idx1] |= RIGHT;
      reqMask[idx2] |= LEFT;
    } else if (r2 === r1 + 1) {
      reqMask[idx1] |= BOTTOM;
      reqMask[idx2] |= TOP;
    }
  }

  const STRAIGHT = TOP | BOTTOM;
  const ELBOW = TOP | RIGHT;
  const TEE = TOP | RIGHT | BOTTOM;

  const grid: PipeTile[] = [];
  for (let i = 0; i < N * N; i++) {
    const m = reqMask[i];
    if (m === 0) {
      // Decorative distractor pipe (straight or elbow)
      const base = Math.random() < 0.45 ? STRAIGHT : ELBOW;
      grid.push({ baseMask: base, rot: Math.floor(Math.random() * 4) });
    } else {
      // Exact pipe matching this path segment (guaranteed solvable!)
      let baseMask = m;
      if (m === (LEFT | RIGHT) || m === (TOP | BOTTOM)) baseMask = STRAIGHT;
      else if (m === (TOP | RIGHT) || m === (RIGHT | BOTTOM) || m === (BOTTOM | LEFT) || m === (LEFT | TOP)) {
        baseMask = ELBOW;
      } else {
        baseMask = TEE;
      }
      // Scramble rotation so player gets to solve it
      const rot = Math.floor(Math.random() * 4);
      grid.push({ baseMask, rot });
    }
  }

  // Ensure it isn't accidentally already solved on frame 0
  if (computeFlow(grid).solved) {
    grid[0].rot = (grid[0].rot + 1) % 4;
    grid[5].rot = (grid[5].rot + 1) % 4;
  }
  return grid;
}

const PipeGlyph: React.FC<{ mask: number; filled: boolean }> = ({ mask, filled }) => {
  const stroke = filled ? '#2f98bd' : '#7b6c5a';
  const inner = filled ? '#7fd6f2' : '#c9bda8';
  return (
    <svg viewBox="0 0 40 40" className="w-full h-full block">
      {mask & TOP ? (
        <>
          <rect x="14" y="0" width="12" height="22" fill={stroke} />
          <rect x="17" y="0" width="6" height="22" fill={inner} />
        </>
      ) : null}
      {mask & BOTTOM ? (
        <>
          <rect x="14" y="18" width="12" height="22" fill={stroke} />
          <rect x="17" y="18" width="6" height="22" fill={inner} />
        </>
      ) : null}
      {mask & LEFT ? (
        <>
          <rect x="0" y="14" width="22" height="12" fill={stroke} />
          <rect x="0" y="17" width="22" height="6" fill={inner} />
        </>
      ) : null}
      {mask & RIGHT ? (
        <>
          <rect x="18" y="14" width="22" height="12" fill={stroke} />
          <rect x="18" y="17" width="22" height="6" fill={inner} />
        </>
      ) : null}
      {/* Center joint cap */}
      <circle cx="20" cy="20" r="6.5" fill={stroke} />
      <circle cx="20" cy="20" r="3.4" fill={inner} />
    </svg>
  );
};

const PipesPuzzle: React.FC<{
  onBack: () => void;
  onWin: (coins: number, label: string) => void;
}> = ({ onBack, onWin }) => {
  const [grid, setGrid] = useState<PipeTile[]>(() => generatePipePuzzle());
  const [turns, setTurns] = useState(0);
  const [wonCoins, setWonCoins] = useState<number | null>(null);
  const winFiredRef = useRef(false);

  const flow = useMemo(() => computeFlow(grid), [grid]);

  useEffect(() => {
    if (flow.solved && !winFiredRef.current) {
      winFiredRef.current = true;
      SoundFX.coin();
      const coins = Math.max(10, 18 - Math.floor(turns / 8));
      const t = window.setTimeout(() => {
        setWonCoins(coins);
        onWin(coins, `Pipes connected in ${turns} turns!`);
      }, 650);
      return () => window.clearTimeout(t);
    }
  }, [flow.solved, turns, onWin]);

  const reset = () => {
    SoundFX.click();
    winFiredRef.current = false;
    setGrid(generatePipePuzzle());
    setTurns(0);
    setWonCoins(null);
  };

  const rotateTile = (idx: number) => {
    if (flow.solved || wonCoins !== null) return;
    SoundFX.click();
    setTurns((t) => t + 1);
    setGrid((prev) =>
      prev.map((tile, i) => (i === idx ? { ...tile, rot: (tile.rot + 1) % 4 } : tile))
    );
  };

  return (
    <div className="absolute inset-0 bg-[#f6f1e4] flex flex-col p-3 text-[#2c2520]">
      <div className="flex items-center justify-between mb-1">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#5b4f44] hover:text-[#2c2520] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back
        </button>
        <span className="font-display font-bold text-sm">Pipes</span>
        <span className="text-[11px] font-semibold text-[#6c6157]">{turns} turns</span>
      </div>

      {wonCoins !== null ? (
        <EduResultCard
          title="Water flowing!"
          summary={`Filled the bowl in ${turns} rotations.`}
          coins={wonCoins}
          onAgain={reset}
          onBack={onBack}
        />
      ) : (
        <div className="flex flex-col flex-1 items-center justify-center min-h-0">
          <div className="flex items-center gap-1.5">
            {/* Tap marker on top-left row */}
            <div className="flex flex-col justify-start self-stretch pt-2">
              <div className="w-7 h-7 rounded-full bg-[#3b9fc2] border-2 border-[#236a85] text-white flex items-center justify-center shadow-xs">
                <Droplets className="w-4 h-4" />
              </div>
            </div>

            {/* 4x4 rotatable pipe board */}
            <div className="grid grid-cols-4 gap-1 p-1.5 rounded-2xl bg-[#e6dcc6] border-2 border-[#c9bba0] w-[204px] h-[204px]">
              {grid.map((tile, idx) => {
                const mask = rotateMask(tile.baseMask, tile.rot);
                const isFilled = flow.filled[idx];
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => rotateTile(idx)}
                    className={`rounded-lg overflow-hidden border transition-colors active:scale-95 cursor-pointer ${
                      isFilled
                        ? 'bg-[#e3f5fc] border-[#52aacc]'
                        : 'bg-[#faf6ee] border-[#d4c7ad] hover:bg-white'
                    }`}
                    aria-label={`Rotate pipe ${idx + 1}`}
                  >
                    <PipeGlyph mask={mask} filled={isFilled} />
                  </button>
                );
              })}
            </div>

            {/* Pet bowl goal marker on bottom-right row */}
            <div className="flex flex-col justify-end self-stretch pb-2">
              <div
                className={`w-7 h-7 rounded-full border-2 flex items-center justify-center shadow-xs transition-colors ${
                  flow.solved
                    ? 'bg-[#59c2e8] border-[#267494] text-white scale-110'
                    : 'bg-[#f4e4d0] border-[#b8926a] text-[#916b43]'
                }`}
              >
                <PawPrint className="w-4 h-4" />
              </div>
            </div>
          </div>

          <p className="text-[11px] text-[#6c6157] mt-2 inline-flex items-center gap-1">
            <RotateCw className="w-3 h-3" />
            {flow.solved ? 'Connected!' : 'Tap pipes to turn and connect'}
          </p>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* EDUCATION HUB + ACTIVE PUZZLE ROUTER                                       */
/* -------------------------------------------------------------------------- */
export const EducationHub: React.FC<{
  selectedIdx: number;
  activeGame: EduGameId | null;
  onSelectIdx: (idx: number) => void;
  onOpenGame: (id: EduGameId) => void;
  onCloseGame: () => void;
  onRewardCoins: (coins: number, message: string) => void;
}> = ({
  selectedIdx,
  activeGame,
  onSelectIdx,
  onOpenGame,
  onCloseGame,
  onRewardCoins,
}) => {
  const handleWin = useCallback(
    (coins: number, label: string) => {
      onRewardCoins(coins, label);
    },
    [onRewardCoins]
  );

  if (activeGame === 'memory') {
    return <MemoryPuzzle onBack={onCloseGame} onWin={handleWin} />;
  }
  if (activeGame === 'math') {
    return <MathPuzzle onBack={onCloseGame} onWin={handleWin} />;
  }
  if (activeGame === 'pipes') {
    return <PipesPuzzle onBack={onCloseGame} onWin={handleWin} />;
  }

  const icons: Record<EduGameId, React.ReactNode> = {
    memory: <Star className="w-6 h-6" />,
    math: <Calculator className="w-6 h-6" />,
    pipes: <Droplets className="w-6 h-6" />,
  };

  return (
    <div className="absolute inset-0 bg-[#f6f1e4]/98 flex flex-col justify-between p-3.5 text-[#2c2520]">
      <div className="flex items-center gap-2.5 bg-white/85 rounded-2xl border border-[#e3d8c3] px-3 py-1.5">
        <TeacherBadge size={44} />
        <div className="min-w-0">
          <p className="font-display font-bold text-sm text-[#2c2520] leading-tight">
            Education Puzzles
          </p>
          <p className="text-[11px] text-[#6c6157]">Pick a game to play & earn coins</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 my-auto">
        {EDU_GAMES.map((g, idx) => {
          const selected = selectedIdx % EDU_GAMES.length === idx;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => {
                onSelectIdx(idx);
                onOpenGame(g.id);
              }}
              className={`flex flex-col items-center justify-center rounded-2xl border-2 px-2 py-3.5 transition-all cursor-pointer active:scale-95 ${
                selected
                  ? 'border-[#2c2520] shadow-md -translate-y-0.5'
                  : 'border-[#ddd1bc] hover:border-[#b8a98d]'
              }`}
              style={{ backgroundColor: g.softBg }}
            >
              <div
                className="w-11 h-11 rounded-full flex items-center justify-center text-white mb-2 shadow-xs"
                style={{ backgroundColor: g.accent }}
              >
                {icons[g.id]}
              </div>
              <span className="font-display font-bold text-sm text-[#2c2520]">{g.name}</span>
              <span className="text-[10px] text-[#61564b] mt-0.5">{g.tagline}</span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => onOpenGame(EDU_GAMES[selectedIdx % EDU_GAMES.length].id)}
        className="w-full py-2 rounded-xl bg-[#69a7bd] text-white font-semibold text-xs shadow-xs hover:bg-[#5794aa] cursor-pointer"
      >
        OK to play {EDU_GAMES[selectedIdx % EDU_GAMES.length].name}
      </button>
    </div>
  );
};
