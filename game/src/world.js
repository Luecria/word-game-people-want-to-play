import { SIZE, START_TIME, wordScore } from './config.js';
import { WORDS, isWord } from './words.js';
import { createRandom } from './random.js';

export const NEIGHBORS = Array.from({ length: SIZE * SIZE }, (_, i) =>
  Array.from({ length: SIZE * SIZE }, (_, j) => j).filter(j => i !== j &&
    Math.abs(i % SIZE - j % SIZE) <= 1 && Math.abs(Math.floor(i / SIZE) - Math.floor(j / SIZE)) <= 1));
const trie = {};
for (const word of WORDS) {
  let node = trie;
  for (const c of word) node = node[c] ||= {};
  node.word = word;
}
const common = 'EEEEEEEEEEEEAAAAAAAAAIIIIIIIIOOOOOOOORRRRRRNNNNNNTTTTTTLLLLSSSSUUUUDDDDGGGBBCCMMPPFFHHVVWWYYKJXQZ';
const rare = 'JKQVWXYZ';
let nextId = 0;
export function letter(random, level = 1) {
  const mix = random() < Math.min(.18, (level - 1) * .012) ? rare : common;
  return mix[Math.floor(random() * mix.length)];
}
function tile(c, fall = 0) { return { letter: c, id: ++nextId, fall, flash: 0 }; }
export function pathIsAdjacent(path) {
  return Array.isArray(path) && path.length > 0 && new Set(path).size === path.length &&
    path.every((n, i) => Number.isInteger(n) && n >= 0 && n < SIZE * SIZE && (!i || NEIGHBORS[path[i - 1]].includes(n)));
}
export function pathWord(board, path) { return path.map(i => board[i]?.letter || '').join(''); }
export function findWord(board, minimum = 3) {
  const used = new Uint8Array(SIZE * SIZE);
  function visit(index, node, path) {
    const next = node[board[index]?.letter];
    if (!next || used[index]) return null;
    const route = [...path, index];
    if (next.word && route.length >= minimum) return route;
    if (route.length === 8) return null;
    used[index] = 1;
    for (const neighbor of NEIGHBORS[index]) {
      const result = visit(neighbor, next, route);
      if (result) { used[index] = 0; return result; }
    }
    used[index] = 0;
    return null;
  }
  for (let i = 0; i < board.length; i++) {
    const result = visit(i, trie, []);
    if (result) return result;
  }
  return null;
}
export function createBoard(random, level = 1) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const board = Array.from({ length: SIZE * SIZE }, () => tile(letter(random, level)));
    if (findWord(board, 4)) return board;
  }
  // A bounded fallback guarantees a useful opening even with an adversarial RNG.
  const board = Array.from({ length: SIZE * SIZE }, () => tile(letter(random, level)));
  'PLAY'.split('').forEach((c, i) => { board[i] = tile(c); });
  return board;
}
export function cascade(board, cleared, random, level = 1) {
  const holes = new Set(cleared);
  const result = Array(SIZE * SIZE).fill(null);
  for (let col = 0; col < SIZE; col++) {
    let row = SIZE - 1;
    for (let source = SIZE - 1; source >= 0; source--) {
      const index = source * SIZE + col;
      if (!holes.has(index) && board[index]) {
        result[row * SIZE + col] = { ...board[index], fall: source - row, flash: 0 };
        row--;
      }
    }
    const count = row + 1;
    for (; row >= 0; row--) result[row * SIZE + col] = tile(letter(random, level), -count);
  }
  return result;
}

export function createWorld(seed = 1) {
  let random = createRandom(seed), visual = createRandom(seed ^ 0x1234abcd);
  const state = { screen: 'title', mode: 'blitz', boardType: 'daily', seed, best: 0, bestCombo: 0, muted: false };
  function reset(newSeed = seed, mode = state.mode) {
    seed = newSeed; random = createRandom(seed); visual = createRandom(seed ^ 0x1234abcd);
    Object.assign(state, { seed, mode, board: createBoard(random), path: [], cursor: 0, keyboard: false,
      score: 0, combo: 1, streak: 0, level: 1, time: START_TIME, age: 0, words: 0,
      hints: 3, hint: [], hintTime: 0, unlocked: false, shake: 0, busy: 0,
      cleared: [], ghosts: [], particles: [], popups: [], history: [], message: 'Find your first word. Make it tumble.', celebration: 0,
      lastWord: '', lastPoints: 0, levelNotice: 0, bestWord: '', bestWordPoints: 0 });
  }
  function popup(text, x = 3, y = 2.5, color = '#267455') { state.popups.push({ text, x, y, life: 1.5, color }); }
  function burst(indices) {
    for (const index of indices) for (let n = 0; n < 9; n++) {
      const angle = visual() * Math.PI * 2, speed = .8 + visual() * 2;
      state.particles.push({ x: index % SIZE + .5, y: Math.floor(index / SIZE) + .5,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1, life: .5 + visual() * .6,
        color: ['#ed795e','#f0bc58','#267455'][n % 3], size: 2 + visual() * 4 });
    }
  }
  function select(index) {
    if (state.screen !== 'play' || state.busy > 0 || !state.board[index]) return false;
    const p = state.path;
    if (p.length > 1 && p[p.length - 2] === index) { p.pop(); return true; }
    if (p.includes(index) || p.length >= 8 || (p.length && !NEIGHBORS[p.at(-1)].includes(index))) return false;
    p.push(index); state.hint = []; return true;
  }
  function submit() {
    if (state.screen !== 'play' || state.busy > 0 || !state.path.length) return { kind: 'none' };
    const word = pathWord(state.board, state.path);
    if (!pathIsAdjacent(state.path) || !isWord(word)) {
      state.streak = 0; state.combo = 1; state.shake = .4;
      state.message = word.length < 3 ? 'A little longer: use at least 3 letters.' : `${word} is not in our word list. Try another.`;
      state.path = []; return { kind: 'invalid', word };
    }
    state.streak++; state.combo = Math.min(5, state.streak);
    const bonus = word.length >= 5 ? 25 * state.combo : 0;
    const points = wordScore(word, state.combo) + bonus;
    state.score += points; state.words++; state.lastWord = word; state.lastPoints = points;
    if (points > state.bestWordPoints) { state.bestWord = word; state.bestWordPoints = points; }
    state.best = Math.max(state.best, state.score); state.bestCombo = Math.max(state.bestCombo, state.combo);
    state.history.unshift({ word, points }); state.history = state.history.slice(0, 4);
    state.cleared = [...state.path];
    state.ghosts = state.path.map(index => ({ index, letter: state.board[index].letter, life: .38 }));
    for (const index of state.path) state.board[index].flash = .25;
    burst(state.path); popup(`+${points}`, 3, 2.8);
    state.busy = .6; state.path = []; state.hint = [];
    state.message = bonus ? `CASCADE BONUS +${bonus} included. Keep the chain alive!` : `${word}. Beautifully connected.`;
    if (state.words === 1) { state.unlocked = true; state.celebration = 2.8; state.message = 'FIRST WORD! Your hint button is now unlocked.'; }
    const level = 1 + Math.floor(state.score / 500);
    if (level > state.level) {
      if (state.mode === 'blitz') state.time += (level - state.level) * 10;
      state.level = level; state.levelNotice = 3;
    }
    return { kind: 'score', word, points, bonus };
  }
  function hint() {
    if (state.screen !== 'play' || state.busy > 0) return false;
    if (!state.unlocked) { state.message = 'Score your first word to unlock hints.'; return false; }
    if (!state.hints || state.score < 25) { state.message = state.hints ? 'Hints cost 25 points. Keep finding words!' : 'All three hints used. Trust your eyes!'; return false; }
    const found = findWord(state.board, 4) || findWord(state.board);
    if (!found) return false;
    state.path = []; state.hint = found; state.hintTime = 5; state.hints--; state.score -= 25;
    state.message = `Try ${pathWord(state.board, found)}. Follow the gold tiles in order.`;
    return true;
  }
  function step(dt) {
    if (state.screen !== 'play') return;
    state.age += dt;
    if (state.mode === 'blitz') { state.time = Math.max(0, state.time - dt); if (!state.time) state.screen = 'end'; }
    const before = state.busy;
    state.busy = Math.max(0, before - dt);
    if (before > .38 && state.busy <= .38 && state.cleared.length) {
      state.board = cascade(state.board, state.cleared, random, state.level);
      state.cleared = [];
      // Dead boards cannot trap an Endless game. A fresh, checked board is free.
      if (!findWord(state.board)) {
        state.board = createBoard(random, state.level);
        for (const t of state.board) t.fall = -6;
        state.message = 'Fresh letters! The old board had no words left.';
      }
    }
    for (const t of state.board) { t.fall *= Math.exp(-dt * 16); if (Math.abs(t.fall) < .003) t.fall = 0; t.flash = Math.max(0, t.flash - dt); }
    for (const key of ['shake','hintTime','celebration','levelNotice']) state[key] = Math.max(0, state[key] - dt);
    if (!state.hintTime) state.hint = [];
    for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 4 * dt; p.life -= dt; }
    state.particles = state.particles.filter(p => p.life > 0);
    for (const p of state.popups) { p.y -= dt * .7; p.life -= dt; }
    state.popups = state.popups.filter(p => p.life > 0);
    for (const g of state.ghosts) g.life -= dt;
    state.ghosts = state.ghosts.filter(g => g.life > 0);
  }
  reset();
  return { state, reset, select, submit, hint, step, popup };
}
