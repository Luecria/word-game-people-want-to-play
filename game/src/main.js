import { BEST_KEY } from './config.js';
import { createWorld } from './world.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { dailyKey, seedFromText, randomSeed } from './random.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game'), status = document.getElementById('status');
const params = new URLSearchParams(location.search), date = dailyKey();
const parsed = Number(params.get('seed'));
const explicitSeed = params.has('seed') && Number.isFinite(parsed) ? parsed >>> 0 : null;
const world = createWorld(explicitSeed ?? seedFromText(date)), s = world.state;
s.date = date;
const renderer = createRenderer(canvas);
const announce = text => { status.textContent = text; };
let audio;
function beep(kind) {
  if (s.muted) return;
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    audio ||= new Audio();
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    if (kind === 'wake') return;
    const oscillator = audio.createOscillator(), gain = audio.createGain(), now = audio.currentTime;
    oscillator.type = kind === 'invalid' ? 'triangle' : 'sine';
    const frequency = kind === 'score' ? 660 : kind === 'invalid' ? 140 : 330 + s.path.length * 45;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * (kind === 'invalid' ? .5 : 1.4), now + .12);
    gain.gain.setValueAtTime(.0001, now); gain.gain.exponentialRampToValueAtTime(.07, now + .01);
    gain.gain.exponentialRampToValueAtTime(.0001, now + .15);
    oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(now); oscillator.stop(now + .16);
  } catch { /* Silent play remains available on browsers without audio permission. */ }
}
function save() {
  try { localStorage.setItem(BEST_KEY, JSON.stringify({ score: s.best, combo: s.bestCombo, muted: s.muted })); } catch { /* Session records survive when storage is blocked. */ }
}
function start() {
  world.reset(s.seed, s.mode); s.screen = 'play';
  announce(`${s.mode === 'blitz' ? 'Blitz. Two minutes.' : 'Endless. Take your time.'} Connect three or more adjacent letters. Space submits.`);
}
function action(id) {
  if (id === 'mute') { s.muted = !s.muted; save(); return; }
  if (id === 'pause') {
    if (s.screen === 'play') { s.screen = 'paused'; announce('Paused. P, Escape or Enter resumes.'); }
    else if (s.screen === 'paused') { s.screen = 'play'; announce('Back to the words.'); }
    return;
  }
  if (id === 'resume' && s.screen === 'paused') { s.screen = 'play'; return; }
  if (id === 'quit' && ['play','paused'].includes(s.screen)) { s.screen = 'end'; save(); announce(`Game finished. Score ${s.score}. Best ${s.best}.`); return; }
  if (id === 'home') { s.screen = 'title'; world.reset(s.seed, s.mode); return; }
  if (s.screen === 'title') {
    if (id === 'blitz' || id === 'endless') s.mode = id;
    else if (id === 'daily' || id === 'random') {
      s.boardType = id; world.reset(id === 'daily' ? explicitSeed ?? seedFromText(date) : randomSeed(), s.mode);
    } else if (id === 'start') start();
    return;
  }
  if (id === 'restart' && s.screen === 'end') { start(); return; }
  if (s.screen !== 'play') return;
  if (id === 'clear') s.path = [];
  if (id === 'hint') { world.hint(); announce(s.message); }
  if (id === 'submit') {
    const result = world.submit();
    if (result.kind !== 'none') { beep(result.kind); announce(result.kind === 'score' ? `${result.word}, plus ${result.points}. Score ${s.score}, combo ${s.combo}. ${s.message}` : s.message); save(); }
  }
}

if (params.has('shot')) {
  window.__shotReady = false;
  stageShot(params.get('shot'), world);
  let painted = 0;
  function paint() { renderer.draw(s); if (++painted < 2) requestAnimationFrame(paint); else window.__shotReady = true; }
  requestAnimationFrame(paint);
  window.addEventListener('resize', () => renderer.draw(s));
} else {
  try {
    const records = JSON.parse(localStorage.getItem(BEST_KEY) || '{}');
    s.best = Number.isFinite(records.score) ? Math.max(0, Math.floor(records.score)) : 0;
    s.bestCombo = Number.isFinite(records.combo) ? Math.min(5, Math.max(0, Math.floor(records.combo))) : 0;
    s.muted = records.muted === true;
  } catch { /* A new record replaces malformed or unavailable local storage. */ }
  createInput(canvas, renderer, world, action, beep);
  announce('Word Cascade. Enter to play Blitz; left or right chooses Blitz or Endless. Connect letters with drag or arrow keys and Enter.');
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now;
    const before = s.screen; world.step(dt);
    if (before === 'play' && s.screen === 'end') { save(); announce(`Time is up. ${s.words} words, ${s.score} points. Enter plays again.`); }
    renderer.draw(s); requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
