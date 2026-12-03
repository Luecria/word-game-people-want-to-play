import test from 'node:test';
import assert from 'node:assert/strict';
import { WORDS, DICTIONARY, isWord } from '../game/src/words.js';
import { VALUES, lengthBonus, wordScore } from '../game/src/config.js';
import { createRandom, seedFromText, dailyKey } from '../game/src/random.js';
import { createBoard, createWorld, findWord, pathWord, pathIsAdjacent, cascade, NEIGHBORS } from '../game/src/world.js';
import { stageShot } from '../game/src/shots.js';
import { layout } from '../game/src/render.js';

const letters = board => board.map(t => t.letter).join('');
function game(mode = 'blitz') { const w = createWorld(42); w.state.screen = 'play'; w.state.mode = mode; return w; }
function spell(w, word = 'TREE', route = [0, 1, 2, 3]) {
  w.state.busy = 0;
  [...word].forEach((c, i) => { w.state.board[route[i]].letter = c; });
  w.state.path = [...route];
  return w.submit();
}
function tick(w, time) { for (let i = 0; i < Math.ceil(time * 100); i++) w.step(.01); }

test('dictionary has at least 1500 unique uppercase everyday words of 3–8 letters', () => {
  assert.ok(WORDS.length >= 1500); assert.equal(WORDS.length, DICTIONARY.size);
  assert.ok(WORDS.every(w => /^[A-Z]{3,8}$/.test(w)));
  for (const word of ['cat','TREE','cascade','planet','yellow','garden','umbrella','PLAY']) assert.ok(isWord(word), word);
  for (const word of ['','a','to','ZZZZZZ','abcdefgh','tree!',' trees ',null,7]) assert.equal(isWord(word), false);
});

test('letter values and length bonus match the rules', () => {
  assert.deepEqual([VALUES.A,VALUES.D,VALUES.B,VALUES.H,VALUES.K,VALUES.J,VALUES.Q,VALUES.Z], [1,2,3,4,5,8,10,10]);
  assert.deepEqual([2,3,4,5,6,7,8].map(lengthBonus), [0,1,1.5,2,3,3,3]);
  assert.equal(wordScore('CAT'), 5); assert.equal(wordScore('TREE'), 6);
  assert.equal(wordScore('BLOOM'), 18); assert.equal(wordScore('QUIZ'), 33);
  assert.equal(wordScore('GARDEN'), 24); assert.equal(wordScore('cat', 3), 15);
  assert.equal(wordScore('QUIZ', 5), 165);
});

test('Mulberry32 is deterministic, bounded, and distinguishes seeds including zero', () => {
  const a = createRandom(77), b = createRandom(77), c = createRandom(78);
  const sequence = Array.from({length: 1000}, a);
  assert.deepEqual(sequence, Array.from({length: 1000}, b));
  assert.notDeepEqual(sequence, Array.from({length: 1000}, c));
  assert.ok(sequence.every(n => n >= 0 && n < 1));
  assert.notEqual(createRandom(0)(), createRandom(1)());
  assert.equal(createRandom(1)(), .6270739405881613);
});

test('daily seed uses UTC date, is stable, and changes the next day', () => {
  assert.equal(dailyKey(new Date('2026-12-03T23:59:59Z')), '2026-12-03');
  assert.equal(seedFromText('2026-12-03'), seedFromText('2026-12-03'));
  assert.notEqual(seedFromText('2026-12-03'), seedFromText('2026-12-04'));
});

test('same seed yields the same board; a different seed yields a different board', () => {
  assert.equal(letters(createBoard(createRandom(1))), letters(createBoard(createRandom(1))));
  assert.notEqual(letters(createBoard(createRandom(1))), letters(createBoard(createRandom(2))));
});

test('opening boards always contain a real adjacent word of four or more letters', () => {
  for (let seed = 0; seed < 200; seed++) {
    const board = createBoard(createRandom(seed)), path = findWord(board, 4);
    assert.equal(board.length, 36); assert.ok(path?.length >= 4, `seed ${seed}`);
    assert.ok(pathIsAdjacent(path)); assert.ok(isWord(pathWord(board, path)));
  }
  assert.equal(pathWord(createBoard(() => .999), [0,1,2,3]), 'PLAY', 'bounded fallback');
});

test('paths allow horizontal, vertical, diagonal; reject wrapping, reuse, jumps, and bad indices', () => {
  for (const path of [[0,1,8,15],[0,6,12],[0,7,14,21],[5,10,15]]) assert.ok(pathIsAdjacent(path));
  for (const path of [[],[0,2,3],[5,6,7],[0,1,0],[-1,0,1],[34,35,36],[1.2,2,3],null]) assert.equal(pathIsAdjacent(path), false);
  assert.equal(NEIGHBORS[0].length, 3); assert.equal(NEIGHBORS[7].length, 8);
});

test('cascade preserves gravity, survivor identity, a 6×6 board, and fills every gap', () => {
  const board = Array.from({length:36}, (_, i) => ({letter: String.fromCharCode(65 + i % 26),id:i,fall:0,flash:0}));
  const result = cascade(board, [30,18,7,13,19,25,31], createRandom(8));
  assert.equal(result.length, 36); assert.ok(result.every(t => t && /^[A-Z]$/.test(t.letter)));
  assert.equal(result[30].id, 24); assert.equal(result[24].id, 12);
  assert.equal(result[18].id, 6); assert.equal(result[12].id, 0);
  assert.equal(result[31].id, 1); assert.equal(result[31].fall, -5);
  assert.equal(result[35].id, 35); assert.equal(result[35].fall, 0);
  assert.equal(board[30].id, 30, 'source board is not mutated');
  const all = cascade(board, [...board.keys()], createRandom(9));
  assert.ok(all.every(t => t.fall === -6));
});

test('cascade refill is deterministic for the same seed and cleared path', () => {
  const board = createBoard(createRandom(5));
  assert.equal(letters(cascade(board, [0,7,14], createRandom(3))), letters(cascade(board, [0,7,14], createRandom(3))));
});

test('first word celebrates, unlocks hints, scores at x1, and clears after a flash', () => {
  const w = game(), s = w.state;
  const result = spell(w); assert.equal(result.points, 6);
  assert.equal(s.score, 6); assert.equal(s.combo, 1); assert.equal(s.words, 1);
  assert.ok(s.celebration > 0); assert.ok(s.unlocked); assert.equal(s.cleared.length, 4);
  assert.ok(s.particles.length); assert.ok(s.popups.length);
  tick(w, .7); assert.equal(s.cleared.length, 0); assert.equal(s.board.length, 36);
  assert.ok(s.board.every(Boolean)); assert.equal(s.busy, 0);
});

test('consecutive words raise x2 to x5, invalid words reset it, five-letter cascade adds bonus', () => {
  const w = game();
  assert.equal(spell(w).points, 6);
  for (let combo = 2; combo <= 6; combo++) {
    assert.equal(spell(w).points, 6 * Math.min(5,combo)); assert.equal(w.state.combo, Math.min(5,combo));
  }
  assert.equal(w.state.bestCombo, 5);
  assert.equal(spell(w, 'ZZZZ').kind, 'invalid'); assert.equal(w.state.combo, 1); assert.ok(w.state.shake > 0);
  const result = spell(w, 'BLOOM', [0,1,2,3,4]);
  assert.equal(result.points, 43); assert.equal(result.bonus, 25); assert.equal(w.state.combo, 1);
  assert.equal(w.state.best, w.state.score);
});

test('forged disconnected or reused valid words never score', () => {
  const w = game();
  assert.equal(spell(w, 'TREE', [0,2,3,4]).kind, 'invalid'); assert.equal(w.state.score, 0);
  w.state.board[0].letter = 'E'; w.state.board[1].letter = 'Y'; w.state.path = [0,1,0];
  assert.equal(w.submit().kind, 'invalid'); assert.equal(w.state.score, 0);
});

test('selection prevents reuse, nonadjacency, and words longer than eight; backtracking undoes', () => {
  const w = game();
  assert.ok(w.select(0)); assert.equal(w.select(2), false); assert.ok(w.select(1));
  assert.equal(w.select(1), false); assert.ok(w.select(0)); assert.deepEqual(w.state.path, [0]);
  w.state.path = [0,1,2,3,4,5,11,10]; assert.equal(w.select(9), false);
  w.state.screen = 'paused'; assert.equal(w.select(9), false);
});

test('level threshold increases rarity level and grants 10 Blitz seconds per crossed level', () => {
  const w = game(); w.state.score = 499;
  spell(w); assert.equal(w.state.level, 2); assert.equal(w.state.time, 130);
  const endless = game('endless'); endless.state.score = 499;
  spell(endless); assert.equal(endless.state.level, 2); assert.equal(endless.state.time, 120);
});

test('hints unlock once, cost 25 points, highlight actual paths, and stop after three', () => {
  const w = game(); assert.equal(w.hint(), false);
  spell(w); tick(w,.7); w.state.score = 100;
  for (let i=0; i<3; i++) {
    assert.ok(w.hint()); assert.ok(pathIsAdjacent(w.state.hint));
    assert.ok(isWord(pathWord(w.state.board,w.state.hint)));
  }
  assert.equal(w.state.score,25); assert.equal(w.state.hints,0); assert.equal(w.hint(),false);
  w.state.hints=1; w.state.score=24; assert.equal(w.hint(),false); assert.equal(w.state.score,24);
});

test('Blitz expires; pause freezes all simulation and Endless never ends on invalid words or time', () => {
  const w = game(); w.state.time=.05; w.step(.1); assert.equal(w.state.screen,'end');
  const endless = game('endless');
  for(let i=0;i<10;i++) spell(endless,'ZZZZ');
  endless.step(10000); assert.equal(endless.state.screen,'play'); assert.equal(endless.state.time,120);
  endless.state.screen='paused'; const age=endless.state.age; endless.step(100);
  assert.equal(endless.state.age,age); assert.equal(endless.state.time,120);
});

test('shot staging is deterministic and presents the required title, play and end screens', () => {
  const a=createWorld(1),b=createWorld(1);
  stageShot('start',a); assert.equal(a.state.screen,'title'); assert.ok(findWord(a.state.board,4));
  stageShot('play',a); stageShot('play',b);
  assert.equal(letters(a.state.board),letters(b.state.board));
  assert.deepEqual(a.state.particles,b.state.particles);
  assert.equal(a.state.score,1240); assert.equal(a.state.level,2); assert.equal(a.state.combo,3);
  assert.ok(a.state.path.length>0); assert.ok(a.state.board.some(t=>t.fall<0));
  stageShot('end',a); assert.equal(a.state.screen,'end'); assert.equal(a.state.score,4286);
});

test('landscape and 1280×2400 portrait keep all six rows and columns visible', () => {
  for(const [width,height] of [[1280,720],[1280,2400],[390,844],[768,1024],[1280,1280]]) {
    const l=layout(width,height); assert.ok(l.boardX>=0); assert.ok(l.boardY>=0);
    assert.ok(l.boardX+l.step*6<=l.width); assert.ok(l.boardY+l.step*6<l.height);
  }
});
