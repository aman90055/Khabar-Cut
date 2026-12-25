'use client';

import * as React from 'react';
import { RotateCcw, Trophy, Play, ArrowLeft, ArrowRight, ArrowUp, Lightbulb } from 'lucide-react';
import type { GameSlug } from '@/lib/games';

/* ───────────────────────── 1. TIC-TAC-TOE XO ───────────────────────── */
type Cell = 'X' | 'O' | null;
const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function checkTttWinner(board: Cell[]): { winner: Cell; line: number[] } | null {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  return null;
}

function bestAiMove(board: Cell[]): number {
  const empty = board.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);
  // 1. Win if possible
  for (const i of empty) {
    const next = [...board];
    next[i] = 'O';
    if (checkTttWinner(next)?.winner === 'O') return i;
  }
  // 2. Block player win
  for (const i of empty) {
    const next = [...board];
    next[i] = 'X';
    if (checkTttWinner(next)?.winner === 'X') return i;
  }
  // 3. Center, then corners, then sides
  if (board[4] === null) return 4;
  const corners = [0, 2, 6, 8].filter((i) => board[i] === null);
  if (corners.length) return corners[0];
  return empty[0] ?? -1;
}

function TicTacToeGame() {
  const [board, setBoard] = React.useState<Cell[]>(Array(9).fill(null));
  const [turn, setTurn] = React.useState<'X' | 'O'>('X');
  const [mode, setMode] = React.useState<'ai' | 'pvp'>('ai');
  const [scores, setScores] = React.useState({ X: 0, O: 0, draw: 0 });

  const result = checkTttWinner(board);
  const isDraw = !result && board.every(Boolean);

  const handleMove = (index: number) => {
    if (board[index] || result || isDraw) return;
    const next = [...board];
    next[index] = turn;

    const afterPlayer = checkTttWinner(next);
    if (afterPlayer) {
      setBoard(next);
      setScores((s) => ({ ...s, [turn]: s[turn] + 1 }));
      return;
    }
    if (next.every(Boolean)) {
      setBoard(next);
      setScores((s) => ({ ...s, draw: s.draw + 1 }));
      return;
    }

    if (mode === 'ai' && turn === 'X') {
      const aiIdx = bestAiMove(next);
      if (aiIdx >= 0) {
        next[aiIdx] = 'O';
        const afterAi = checkTttWinner(next);
        setBoard(next);
        if (afterAi) {
          setScores((s) => ({ ...s, O: s.O + 1 }));
        } else if (next.every(Boolean)) {
          setScores((s) => ({ ...s, draw: s.draw + 1 }));
        } else {
          setTurn('X');
        }
        return;
      }
    }

    setBoard(next);
    setTurn(turn === 'X' ? 'O' : 'X');
  };

  const reset = () => {
    setBoard(Array(9).fill(null));
    setTurn('X');
  };

  return (
    <div className="mx-auto max-w-md space-y-5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => { setMode('ai'); reset(); }}
            className={`px-3 py-1 rounded-full cursor-pointer transition-colors ${mode === 'ai' ? 'bg-[#D71920] text-white' : 'text-slate-600'}`}
          >
            vs AI
          </button>
          <button
            type="button"
            onClick={() => { setMode('pvp'); reset(); }}
            className={`px-3 py-1 rounded-full cursor-pointer transition-colors ${mode === 'pvp' ? 'bg-[#D71920] text-white' : 'text-slate-600'}`}
          >
            2 Players
          </button>
        </div>
        <div className="flex items-center gap-3 text-xs font-bold">
          <span className="text-[#D71920]">X: {scores.X}</span>
          <span className="text-slate-500">Draw: {scores.draw}</span>
          <span className="text-[#171A21]">O: {scores.O}</span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5 rounded-2xl bg-slate-100 p-3 border border-slate-200">
        {board.map((cell, idx) => {
          const isWin = result?.line.includes(idx);
          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleMove(idx)}
              className={`aspect-square rounded-xl border text-4xl font-black transition-all cursor-pointer flex items-center justify-center ${
                isWin
                  ? 'bg-red-50 border-[#D71920] scale-[1.03] shadow-md'
                  : 'bg-white border-slate-200 hover:border-[#D71920]/50'
              } ${cell === 'X' ? 'text-[#D71920]' : 'text-[#171A21]'}`}
            >
              {cell}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold text-[#171A21]">
          {result
            ? `विजेता: ${result.winner}!`
            : isDraw
            ? 'मैच ड्रॉ!'
            : `बारी: ${turn}`}
        </p>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#D71920] px-4 py-2 text-xs font-black text-white hover:bg-[#AE1218] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> फिर से खेलें
        </button>
      </div>
    </div>
  );
}

/* ───────────────────────── 2. MEMORY FLIP ───────────────────────── */
const MEMORY_ICONS = ['🌸', '💎', '🔔', '🚀', '🎵', '🔥', '🍀', '⭐'];

function createShuffledDeck(seed: number): string[] {
  const arr = [...MEMORY_ICONS, ...MEMORY_ICONS];
  let s = seed;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function MemoryFlipGame() {
  const [deck, setDeck] = React.useState<string[]>(() => createShuffledDeck(42));
  const [flipped, setFlipped] = React.useState<number[]>([]);
  const [matched, setMatched] = React.useState<number[]>([]);
  const [moves, setMoves] = React.useState(0);
  const [locked, setLocked] = React.useState(false);

  const won = matched.length === deck.length;

  const handleFlip = (idx: number) => {
    if (locked || flipped.includes(idx) || matched.includes(idx)) return;
    const nextFlipped = [...flipped, idx];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const [a, b] = nextFlipped;
      if (deck[a] === deck[b]) {
        setMatched((prev) => [...prev, a, b]);
        setFlipped([]);
      } else {
        setLocked(true);
        setTimeout(() => {
          setFlipped([]);
          setLocked(false);
        }, 650);
      }
    }
  };

  const reset = () => {
    setDeck(createShuffledDeck(Date.now()));
    setFlipped([]);
    setMatched([]);
    setMoves(0);
    setLocked(false);
  };

  return (
    <div className="mx-auto max-w-md space-y-5">
      <div className="flex items-center justify-between text-xs font-bold">
        <span className="rounded-full bg-slate-100 border border-slate-200 px-3 py-1.5 text-[#171A21]">
          चालें: {moves}
        </span>
        <span className="rounded-full bg-red-50 border border-red-200 px-3 py-1.5 text-[#D71920]">
          जोड़ी: {matched.length / 2} / {MEMORY_ICONS.length}
        </span>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1 rounded-full bg-[#D71920] px-3.5 py-1.5 text-white hover:bg-[#AE1218] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> रीसेट
        </button>
      </div>

      <div className="grid grid-cols-4 gap-2.5">
        {deck.map((icon, idx) => {
          const show = flipped.includes(idx) || matched.includes(idx);
          const isMatched = matched.includes(idx);
          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleFlip(idx)}
              className={`aspect-square rounded-2xl border text-2xl sm:text-3xl font-black transition-all cursor-pointer flex items-center justify-center ${
                isMatched
                  ? 'bg-emerald-50 border-emerald-300 scale-95'
                  : show
                  ? 'bg-white border-[#D71920] shadow-md'
                  : 'bg-[#D71920] border-[#AE1218] text-white hover:opacity-90'
              }`}
            >
              {show ? icon : '?'}
            </button>
          );
        })}
      </div>

      {won && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center">
          <p className="text-sm font-black text-emerald-800 inline-flex items-center gap-1.5">
            <Trophy className="w-4 h-4" /> शानदार! आपने {moves} चालों में बोर्ड पूरा किया!
          </p>
        </div>
      )}
    </div>
  );
}

/* ───────────────────────── 3. CONNECT 4 DOTS ───────────────────────── */
const C4_ROWS = 6;
const C4_COLS = 7;
type C4Cell = 0 | 1 | 2;

function checkC4Winner(grid: C4Cell[][]): C4Cell {
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < C4_ROWS; r++) {
    for (let c = 0; c < C4_COLS; c++) {
      const p = grid[r][c];
      if (!p) continue;
      for (const [dr, dc] of dirs) {
        let ok = true;
        for (let k = 1; k < 4; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= C4_ROWS || nc < 0 || nc >= C4_COLS || grid[nr][nc] !== p) {
            ok = false;
            break;
          }
        }
        if (ok) return p;
      }
    }
  }
  return 0;
}

function dropInCol(grid: C4Cell[][], col: number, player: C4Cell): C4Cell[][] | null {
  for (let r = C4_ROWS - 1; r >= 0; r--) {
    if (grid[r][col] === 0) {
      const next = grid.map((row) => [...row]);
      next[r][col] = player;
      return next;
    }
  }
  return null;
}

function Connect4Game() {
  const emptyGrid = () => Array.from({ length: C4_ROWS }, () => Array(C4_COLS).fill(0) as C4Cell[]);
  const [grid, setGrid] = React.useState<C4Cell[][]>(emptyGrid);
  const [turn, setTurn] = React.useState<1 | 2>(1);
  const [winner, setWinner] = React.useState<C4Cell>(0);
  const [mode, setMode] = React.useState<'ai' | 'pvp'>('ai');

  const isDraw = !winner && grid[0].every((c) => c !== 0);

  const chooseAiCol = (board: C4Cell[][]): number => {
    const valid = Array.from({ length: C4_COLS }, (_, c) => c).filter((c) => board[0][c] === 0);
    for (const c of valid) {
      const g = dropInCol(board, c, 2);
      if (g && checkC4Winner(g) === 2) return c;
    }
    for (const c of valid) {
      const g = dropInCol(board, c, 1);
      if (g && checkC4Winner(g) === 1) return c;
    }
    if (valid.includes(3)) return 3;
    return valid[0] ?? 0;
  };

  const handleCol = (col: number) => {
    if (winner || isDraw) return;
    const after = dropInCol(grid, col, turn);
    if (!after) return;
    const w = checkC4Winner(after);
    if (w) {
      setGrid(after);
      setWinner(w);
      return;
    }
    if (mode === 'ai' && turn === 1) {
      const aiCol = chooseAiCol(after);
      const afterAi = dropInCol(after, aiCol, 2);
      if (afterAi) {
        setGrid(afterAi);
        const w2 = checkC4Winner(afterAi);
        if (w2) setWinner(w2);
        return;
      }
    }
    setGrid(after);
    setTurn(turn === 1 ? 2 : 1);
  };

  const reset = () => {
    setGrid(emptyGrid());
    setTurn(1);
    setWinner(0);
  };

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="inline-flex rounded-full border border-slate-200 bg-slate-50 p-1 text-xs font-bold">
          <button
            type="button"
            onClick={() => { setMode('ai'); reset(); }}
            className={`px-3 py-1 rounded-full cursor-pointer ${mode === 'ai' ? 'bg-[#D71920] text-white' : 'text-slate-600'}`}
          >
            vs AI
          </button>
          <button
            type="button"
            onClick={() => { setMode('pvp'); reset(); }}
            className={`px-3 py-1 rounded-full cursor-pointer ${mode === 'pvp' ? 'bg-[#D71920] text-white' : 'text-slate-600'}`}
          >
            2 Players
          </button>
        </div>
        <span className="text-xs font-black text-[#171A21]">
          {winner ? `विजेता: ${winner === 1 ? 'लाल 🔴' : 'पीला 🟡'}` : isDraw ? 'मैच ड्रॉ!' : `बारी: ${turn === 1 ? 'लाल 🔴' : 'पीला 🟡'}`}
        </span>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1 rounded-full bg-[#D71920] px-3.5 py-1.5 text-xs font-black text-white hover:bg-[#AE1218] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> रीसेट
        </button>
      </div>

      <div className="rounded-2xl bg-[#171A21] p-2.5 sm:p-3.5 shadow-lg">
        <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
          {grid.map((row, rIdx) =>
            row.map((cell, cIdx) => (
              <button
                key={`${rIdx}-${cIdx}`}
                type="button"
                aria-label={`Drop disc in column ${cIdx + 1}`}
                onClick={() => handleCol(cIdx)}
                className="aspect-square rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center cursor-pointer transition-colors"
              >
                <span
                  className={`h-[82%] w-[82%] rounded-full transition-all ${
                    cell === 1
                      ? 'bg-[#D71920] shadow-[0_0_10px_rgba(215,25,32,0.75)]'
                      : cell === 2
                      ? 'bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.75)]'
                      : 'bg-slate-900'
                  }`}
                />
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── 4. MATCH PUZZLE ───────────────────────── */
const MATH_PUZZLES = [
  { shown: '4 + 3 = 9', answer: '4 + 5 = 9', options: ['4 + 5 = 9', '4 + 3 = 8', '1 + 3 = 9'], hint: 'एक माचिस 3 से 5 बनाती है या 9 को 7।' },
  { shown: '6 + 4 = 4', answer: '8 - 4 = 4', options: ['8 - 4 = 4', '6 + 4 = 8', '0 + 4 = 6'], hint: 'जोड़ (+) से एक लाइन हटाकर घटाना (-) बनाओ।' },
  { shown: '5 + 7 = 2', answer: '9 - 7 = 2', options: ['5 + 2 = 2', '9 - 7 = 2', '6 - 7 = 2'], hint: '5 को 9 और + को - में बदलें।' },
  { shown: '9 - 3 = 5', answer: '8 - 3 = 5', options: ['8 - 3 = 5', '9 - 2 = 5', '6 - 3 = 5'], hint: '9 में एक स्ट्रोक जोड़ें।' },
  { shown: '2 + 2 = 5', answer: '2 + 3 = 5', options: ['3 + 2 = 6', '2 + 3 = 5', '2 + 1 = 5'], hint: '2 से 3 बनाइए।' },
  { shown: '1 + 7 = 6', answer: '7 - 1 = 6', options: ['7 - 1 = 6', '1 + 5 = 7', '1 - 7 = 6'], hint: 'अंक बदलें और + को - करें।' },
  { shown: '8 + 1 = 6', answer: '9 - 1 = 8', options: ['9 - 1 = 8', '8 - 1 = 6', '6 + 1 = 6'], hint: '8 से घटाकर बराबर 8 लाएँ।' },
];

function MatchPuzzleGame() {
  const [idx, setIdx] = React.useState(0);
  const [score, setScore] = React.useState(0);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [showHint, setShowHint] = React.useState(false);

  const puzzle = MATH_PUZZLES[idx];

  const pick = (opt: string) => {
    if (opt === puzzle.answer) {
      setScore((s) => s + 10);
      setFeedback('सही जवाब! +10 पॉइंट्स');
      setTimeout(() => {
        setIdx((i) => (i + 1) % MATH_PUZZLES.length);
        setFeedback(null);
        setShowHint(false);
      }, 900);
    } else {
      setFeedback('गलत विकल्प, फिर से कोशिश करें!');
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-5 text-center">
      <div className="flex items-center justify-between text-xs font-bold">
        <span className="rounded-full bg-slate-100 border border-slate-200 px-3 py-1.5">
          पज़ल {idx + 1} / {MATH_PUZZLES.length}
        </span>
        <span className="rounded-full bg-red-50 border border-red-200 px-3 py-1.5 text-[#D71920]">
          स्कोर: {score}
        </span>
        <button
          type="button"
          onClick={() => setShowHint((h) => !h)}
          className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1.5 text-slate-700 hover:border-[#D71920] cursor-pointer"
        >
          <Lightbulb className="w-3.5 h-3.5 text-amber-500" /> हिंट
        </button>
      </div>

      <div className="rounded-2xl bg-gradient-to-br from-amber-800 via-orange-900 to-amber-950 p-8 shadow-lg border border-amber-700">
        <p className="text-[11px] font-black uppercase tracking-widest text-amber-300 mb-2">
          सही समीकरण चुनें
        </p>
        <p className="font-mono text-4xl sm:text-5xl font-black tracking-widest text-amber-50">
          {puzzle.shown}
        </p>
      </div>

      {showHint && (
        <p className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2 text-xs font-semibold text-amber-900">
          हिंट: {puzzle.hint}
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {puzzle.options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => pick(opt)}
            className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 font-mono text-base font-black text-[#171A21] hover:border-[#D71920] hover:bg-red-50 hover:text-[#D71920] transition-colors cursor-pointer"
          >
            {opt}
          </button>
        ))}
      </div>

      {feedback && (
        <p className={`text-sm font-black ${feedback.startsWith('सही') ? 'text-emerald-700' : 'text-[#D71920]'}`}>
          {feedback}
        </p>
      )}
    </div>
  );
}

/* ───────────────────────── 5. ROOFTOP RUNNER (Canvas) ───────────────────────── */
function RooftopRunnerGame() {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const stateRef = React.useRef({
    running: false,
    y: 160,
    vy: 0,
    jumps: 0,
    speed: 5,
    score: 0,
    best: 0,
    obstacles: [] as Array<{ x: number; w: number; h: number }>,
    coins: [] as Array<{ x: number; y: number }>,
    tick: 0,
  });
  const [score, setScore] = React.useState(0);
  const [best, setBest] = React.useState(0);
  const [status, setStatus] = React.useState<'idle' | 'playing' | 'over'>('idle');

  const jump = React.useCallback(() => {
    const s = stateRef.current;
    if (!s.running) return;
    if (s.jumps < 2) {
      s.vy = -10.8;
      s.jumps += 1;
    }
  }, []);

  const start = React.useCallback(() => {
    const s = stateRef.current;
    s.running = true;
    s.y = 160;
    s.vy = 0;
    s.jumps = 0;
    s.speed = 4.8;
    s.score = 0;
    s.obstacles = [];
    s.coins = [];
    s.tick = 0;
    setScore(0);
    setStatus('playing');
  }, []);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        if (stateRef.current.running) jump();
        else start();
      }
    };
    window.addEventListener('keydown', onKey);

    let raf = 0;
    const groundY = 190;

    const loop = () => {
      const s = stateRef.current;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Sky gradient
      const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
      bg.addColorStop(0, '#bae6fd');
      bg.addColorStop(1, '#e2e8f0');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Background skyline
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(40, 120, 70, 70);
      ctx.fillRect(140, 90, 60, 100);
      ctx.fillRect(280, 110, 90, 80);
      ctx.fillRect(430, 85, 80, 105);

      // Rooftop deck
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, groundY, canvas.width, 50);
      ctx.fillStyle = '#D71920';
      ctx.fillRect(0, groundY, canvas.width, 4);

      if (s.running) {
        s.tick += 1;
        s.speed = Math.min(9.5, 4.8 + s.score * 0.006);
        s.vy += 0.56;
        s.y += s.vy;
        if (s.y >= groundY - 30) {
          s.y = groundY - 30;
          s.vy = 0;
          s.jumps = 0;
        }

        if (s.tick % Math.max(52, Math.floor(95 - s.speed * 4)) === 0) {
          s.obstacles.push({ x: canvas.width + 10, w: 24 + (s.tick % 14), h: 28 + (s.tick % 20) });
        }
        if (s.tick % 75 === 0) {
          s.coins.push({ x: canvas.width + 10, y: groundY - 62 - (s.tick % 50) });
        }

        s.obstacles = s.obstacles.filter((o) => {
          o.x -= s.speed;
          // Collision
          if (72 > o.x && 52 < o.x + o.w && s.y + 30 > groundY - o.h) {
            s.running = false;
            if (s.score > s.best) {
              s.best = Math.floor(s.score);
              setBest(s.best);
            }
            setStatus('over');
          }
          return o.x + o.w > 0;
        });

        s.coins = s.coins.filter((c) => {
          c.x -= s.speed;
          const dx = 62 - c.x;
          const dy = s.y + 15 - c.y;
          if (Math.hypot(dx, dy) < 22) {
            s.score += 15;
            return false;
          }
          return c.x > -20;
        });

        s.score += 0.2;
        if (s.tick % 4 === 0) setScore(Math.floor(s.score));
      }

      // Draw obstacles
      ctx.fillStyle = '#334155';
      for (const o of s.obstacles) {
        ctx.fillRect(o.x, groundY - o.h, o.w, o.h);
        ctx.fillStyle = '#D71920';
        ctx.fillRect(o.x, groundY - o.h, o.w, 4);
        ctx.fillStyle = '#334155';
      }

      // Draw coins
      for (const c of s.coins) {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(c.x, c.y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Draw runner
      ctx.fillStyle = '#D71920';
      ctx.fillRect(52, s.y, 20, 30);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(62, s.y - 6, 8, 0, Math.PI * 2);
      ctx.fill();

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKey);
    };
  }, [jump, start]);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between text-xs font-bold">
        <span className="rounded-full bg-slate-100 border border-slate-200 px-3 py-1.5">स्कोर: {score}</span>
        <span className="rounded-full bg-red-50 border border-red-200 px-3 py-1.5 text-[#D71920]">बेस्ट: {best}</span>
      </div>
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 shadow-md">
        <canvas
          ref={canvasRef}
          width={600}
          height={240}
          onClick={status === 'playing' ? jump : start}
          className="w-full h-auto block cursor-pointer bg-sky-100"
        />
        {status !== 'playing' && (
          <div className="absolute inset-0 bg-slate-950/35 flex flex-col items-center justify-center gap-3 text-white">
            <p className="text-lg font-black">{status === 'over' ? `गेम ओवर! स्कोर: ${score}` : 'Rooftop Runner'}</p>
            <button
              type="button"
              onClick={start}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#D71920] px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white hover:bg-[#AE1218] cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-white" /> {status === 'over' ? 'फिर से खेलें' : 'शुरू करें'}
            </button>
          </div>
        )}
      </div>
      <button
        type="button"
        onClick={jump}
        className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-black text-[#171A21] hover:border-[#D71920] cursor-pointer"
      >
        <ArrowUp className="w-4 h-4 text-[#D71920]" /> JUMP (Space / टैप)
      </button>
    </div>
  );
}

/* ───────────────────────── 6. TURBO KART (Lane Dodger) ───────────────────────── */
function TurboKartGame() {
  const [lane, setLane] = React.useState(1);
  const [running, setRunning] = React.useState(false);
  const [gameOver, setGameOver] = React.useState(false);
  const [score, setScore] = React.useState(0);
  const [items, setItems] = React.useState<Array<{ id: number; lane: number; y: number; type: 'obs' | 'coin' }>>([]);
  const idRef = React.useRef(1);
  const laneRef = React.useRef(1);
  React.useEffect(() => {
    laneRef.current = lane;
  }, [lane]);

  const move = React.useCallback((dir: -1 | 1) => {
    setLane((prev) => Math.max(0, Math.min(2, prev + dir)));
  }, []);

  const start = () => {
    setLane(1);
    setScore(0);
    setItems([]);
    setGameOver(false);
    setRunning(true);
  };

  React.useEffect(() => {
    if (!running) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') move(-1);
      if (e.key === 'ArrowRight' || e.key === 'd') move(1);
    };
    window.addEventListener('keydown', onKey);

    let tick = 0;
    const timer = setInterval(() => {
      tick += 1;
      setItems((prev) => {
        const next = prev
          .map((it) => ({ ...it, y: it.y + 7 }))
          .filter((it) => it.y < 106);

        if (tick % 9 === 0) {
          const isCoin = tick % 27 === 0;
          next.push({
            id: idRef.current++,
            lane: (tick * 7) % 3,
            y: -8,
            type: isCoin ? 'coin' : 'obs',
          });
        }

        const hitObs = next.find((it) => it.type === 'obs' && it.lane === laneRef.current && it.y >= 72 && it.y <= 92);
        if (hitObs) {
          setRunning(false);
          setGameOver(true);
          return next;
        }
        const hitCoin = next.find((it) => it.type === 'coin' && it.lane === laneRef.current && it.y >= 72 && it.y <= 92);
        if (hitCoin) {
          setScore((s) => s + 25);
          return next.filter((it) => it.id !== hitCoin.id);
        }
        return next;
      });
      setScore((s) => s + 1);
    }, 85);

    return () => {
      clearInterval(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [running, move]);

  return (
    <div className="mx-auto max-w-md space-y-4">
      <div className="flex items-center justify-between text-xs font-bold">
        <span className="rounded-full bg-slate-100 border border-slate-200 px-3 py-1.5">स्कोर: {score}</span>
        <button
          type="button"
          onClick={start}
          className="inline-flex items-center gap-1 rounded-full bg-[#D71920] px-4 py-1.5 text-white hover:bg-[#AE1218] cursor-pointer"
        >
          {running ? <RotateCcw className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-white" />}
          {running ? 'रीस्टार्ट' : gameOver ? 'फिर खेलें' : 'शुरू करें'}
        </button>
      </div>

      <div className="relative h-80 w-full overflow-hidden rounded-2xl bg-slate-900 border border-slate-300 shadow-lg">
        {/* Lane dividers */}
        <div className="absolute inset-y-0 left-1/3 border-l-2 border-dashed border-amber-300/60" />
        <div className="absolute inset-y-0 left-2/3 border-l-2 border-dashed border-amber-300/60" />

        {/* Obstacles / Coins */}
        {items.map((it) => (
          <div
            key={it.id}
            style={{ top: `${it.y}%`, left: `${it.lane * 33.33 + 16.66}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 text-2xl select-none"
          >
            {it.type === 'coin' ? '🪙' : '🚧'}
          </div>
        ))}

        {/* Player Kart */}
        <div
          style={{ left: `${lane * 33.33 + 16.66}%` }}
          className="absolute bottom-5 -translate-x-1/2 transition-all duration-100"
        >
          <div className="w-12 h-16 rounded-xl bg-[#D71920] border-2 border-white shadow-lg flex flex-col items-center justify-center">
            <span className="w-7 h-4 rounded bg-sky-200 mb-1" />
            <span className="text-[9px] font-black text-white">KC</span>
          </div>
        </div>

        {!running && (
          <div className="absolute inset-0 bg-slate-950/55 flex flex-col items-center justify-center gap-2 text-white">
            <p className="text-lg font-black">{gameOver ? `क्रैश! स्कोर: ${score}` : 'Turbo Kart'}</p>
            <button
              type="button"
              onClick={start}
              className="rounded-full bg-[#D71920] px-5 py-2 text-xs font-black uppercase tracking-wider cursor-pointer"
            >
              {gameOver ? 'दोबारा दौड़ें' : 'रेस शुरू करें'}
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => move(-1)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-3 text-xs font-black text-[#171A21] hover:border-[#D71920] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#D71920]" /> बाएँ (Left)
        </button>
        <button
          type="button"
          onClick={() => move(1)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-3 text-xs font-black text-[#171A21] hover:border-[#D71920] cursor-pointer"
        >
          दाएँ (Right) <ArrowRight className="w-4 h-4 text-[#D71920]" />
        </button>
      </div>
    </div>
  );
}

/* ───────────────────────── 7. ISLAND QUEST & 8. SKY JUMPER (Platformer/Catcher) ───────────────────────── */
function CoinCatcherGame({ variant }: { variant: 'island-quest' | 'sky-jumper' }) {
  const [playerX, setPlayerX] = React.useState(50);
  const [running, setRunning] = React.useState(false);
  const [score, setScore] = React.useState(0);
  const [lives, setLives] = React.useState(3);
  const [drops, setDrops] = React.useState<Array<{ id: number; x: number; y: number; bad: boolean }>>([]);
  const idRef = React.useRef(1);
  const pxRef = React.useRef(50);
  React.useEffect(() => {
    pxRef.current = playerX;
  }, [playerX]);

  const shift = React.useCallback((delta: number) => {
    setPlayerX((x) => Math.max(8, Math.min(92, x + delta)));
  }, []);

  const start = () => {
    setPlayerX(50);
    setScore(0);
    setLives(3);
    setDrops([]);
    setRunning(true);
  };

  React.useEffect(() => {
    if (!running) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') shift(-9);
      if (e.key === 'ArrowRight' || e.key === 'd') shift(9);
    };
    window.addEventListener('keydown', onKey);

    let tick = 0;
    const timer = setInterval(() => {
      tick += 1;
      setDrops((prev) => {
        const next = prev.map((d) => ({ ...d, y: d.y + 6 })).filter((d) => d.y < 104);
        if (tick % 8 === 0) {
          next.push({
            id: idRef.current++,
            x: 10 + ((tick * 37) % 80),
            y: -6,
            bad: tick % 24 === 0,
          });
        }
        const surviving: typeof next = [];
        for (const d of next) {
          if (d.y >= 78 && d.y <= 92 && Math.abs(d.x - pxRef.current) < 11) {
            if (d.bad) {
              setLives((l) => {
                const nl = l - 1;
                if (nl <= 0) setRunning(false);
                return Math.max(0, nl);
              });
            } else {
              setScore((s) => s + 10);
            }
          } else {
            surviving.push(d);
          }
        }
        return surviving;
      });
    }, 85);

    return () => {
      clearInterval(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [running, shift]);

  const isIsland = variant === 'island-quest';

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <div className="flex items-center justify-between text-xs font-bold">
        <span className="rounded-full bg-slate-100 border border-slate-200 px-3 py-1.5">स्कोर: {score}</span>
        <span className="rounded-full bg-red-50 border border-red-200 px-3 py-1.5 text-[#D71920]">
          लाइफ: {'❤️'.repeat(lives) || '0'}
        </span>
        <button
          type="button"
          onClick={start}
          className="inline-flex items-center gap-1 rounded-full bg-[#D71920] px-4 py-1.5 text-white hover:bg-[#AE1218] cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 fill-white" /> {running ? 'रीस्टार्ट' : 'शुरू करें'}
        </button>
      </div>

      <div
        className={`relative h-80 w-full overflow-hidden rounded-2xl border border-slate-200 shadow-lg ${
          isIsland
            ? 'bg-gradient-to-b from-sky-400 via-cyan-200 to-amber-200'
            : 'bg-gradient-to-b from-indigo-500 via-sky-400 to-emerald-300'
        }`}
      >
        {drops.map((d) => (
          <div
            key={d.id}
            style={{ left: `${d.x}%`, top: `${d.y}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 text-2xl select-none"
          >
            {d.bad ? '💣' : isIsland ? '⭐' : '🪙'}
          </div>
        ))}

        <div
          style={{ left: `${playerX}%` }}
          className="absolute bottom-3 -translate-x-1/2 transition-all duration-75 text-3xl select-none"
        >
          {isIsland ? '🧺' : '🦘'}
        </div>

        {!running && (
          <div className="absolute inset-0 bg-slate-950/45 flex flex-col items-center justify-center gap-2 text-white">
            <p className="text-lg font-black">
              {lives === 0 ? `गेम ओवर! स्कोर: ${score}` : isIsland ? 'Island Quest' : 'Sky Jumper'}
            </p>
            <button
              type="button"
              onClick={start}
              className="rounded-full bg-[#D71920] px-5 py-2 text-xs font-black uppercase tracking-wider cursor-pointer"
            >
              {lives === 0 ? 'फिर से खेलें' : 'शुरू करें'}
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => shift(-11)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-3 text-xs font-black text-[#171A21] hover:border-[#D71920] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#D71920]" /> बाएँ
        </button>
        <button
          type="button"
          onClick={() => shift(11)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-3 text-xs font-black text-[#171A21] hover:border-[#D71920] cursor-pointer"
        >
          दाएँ <ArrowRight className="w-4 h-4 text-[#D71920]" />
        </button>
      </div>
    </div>
  );
}

/* ───────────────────────── ROUTER ───────────────────────── */
export function GamePlayer({ slug }: { slug: GameSlug }) {
  React.useEffect(() => {
    const key = `kc_game_played_${slug}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {}
    fetch('/api/games/play', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug }),
    }).catch(() => {});
  }, [slug]);

  switch (slug) {
    case 'tic-tac-toe':
      return <TicTacToeGame />;
    case 'memory-flip':
      return <MemoryFlipGame />;
    case 'connect-4':
      return <Connect4Game />;
    case 'match-puzzle':
      return <MatchPuzzleGame />;
    case 'rooftop-runner':
      return <RooftopRunnerGame />;
    case 'turbo-kart':
      return <TurboKartGame />;
    case 'island-quest':
      return <CoinCatcherGame variant="island-quest" />;
    case 'sky-jumper':
      return <CoinCatcherGame variant="sky-jumper" />;
  }
}
