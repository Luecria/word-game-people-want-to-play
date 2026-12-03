// Authored tableaux use live simulation tiles and the actual renderer, with no clock drift.
import { createRandom } from './random.js';
import { cascade } from './world.js';

export function stageShot(name, world) {
  world.reset(world.state.seed);
  const s = world.state;
  Object.assign(s, { screen: 'title', date: 'SEED ' + s.seed, best: 4286, bestCombo: 5 });
  if (name !== 'play' && name !== 'end') return s;
  s.board = cascade(s.board, [0, 1, 6, 12, 18], createRandom(s.seed + 7), 2);
  s.board.forEach(t => { t.fall *= .23; });
  const route = [7, 8, 9, 10, 16, 15, 14];
  [...'CASCADE'].forEach((c, i) => { s.board[route[i]].letter = c; s.board[route[i]].fall = 0; });
  Object.assign(s, { screen: 'play', score: 1240, combo: 3, streak: 3, level: 2, time: 84,
    words: 14, hints: 2, unlocked: true, path: route.slice(0, 4), busy: .15,
    history: [{ word: 'BLOOM', points: 87 }, { word: 'TREE', points: 24 }, { word: 'GLOW', points: 48 }],
    message: 'CASCADE BONUS +75 included. Keep the chain alive!', lastWord: 'BLOOM', lastPoints: 87 });
  world.popup('+87', 1, 4.6);
  s.ghosts = [{ index: 18, letter: 'B', life: .18 }, { index: 0, letter: 'M', life: .14 }];
  const random = createRandom(s.seed + 99);
  s.particles = Array.from({ length: 20 }, (_, i) => ({ x: .2 + random() * 1.6, y: 2 + random() * 3.5, vx: 0, vy: 0, life: .8, size: 2 + random() * 3, color: ['#ed795e','#267455','#f0bc58'][i % 3] }));
  if (name === 'end') Object.assign(s, { screen: 'end', score: 4286, level: 9, words: 38, combo: 5, path: [], time: 0, bestWord: 'CASCADE', bestWordPoints: 240 });
  return s;
}
