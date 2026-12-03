import { COLORS as C, FONT, VALUES, wordScore } from './config.js';
import { isWord } from './words.js';
import { pathWord } from './world.js';

export function layout(width, height) {
  const aspectHeight = Math.max(720, height / width * 1280), portrait = aspectHeight > 1050;
  const h = portrait ? Math.max(2400, aspectHeight) : aspectHeight;
  return { width: 1280, height: h, portrait,
    boardX: portrait ? 148 : 694, boardY: portrait ? Math.max(840, h * .35) : 153,
    step: portrait ? 164 : 78, tile: portrait ? 148 : 68,
    left: portrait ? 110 : 78, column: portrait ? 1060 : 530 };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let view, buttons = [];
  const text = (value, x, y, size = 18, color = C.ink, weight = '400', align = 'left') => {
    ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align;
    ctx.textBaseline = 'middle'; ctx.fillText(String(value), x, y);
  };
  function rect(x, y, w, h, r, color, stroke) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r);
    if (color) { ctx.fillStyle = color; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.5; ctx.stroke(); }
  }
  function button(id, label, x, y, w, h, kind = 'light', active = false) {
    buttons.push({ id, x, y, w, h });
    const fill = kind === 'primary' ? C.green : active ? C.ink : '#fffaf0';
    if (kind === 'primary') rect(x, y + 5, w, h, 14, '#1d513e');
    rect(x, y, w, h, 14, fill, kind === 'primary' || active ? null : C.line);
    text(label, x + w / 2, y + h / 2, view.portrait ? 27 : 16, kind === 'primary' || active ? '#fffaf0' : C.ink, '700', 'center');
  }
  function pill(value, x, y, w, color = C.lime) {
    rect(x, y, w, 30, 15, color); text(value, x + w / 2, y + 15, 11, C.ink, '700', 'center');
  }
  function flame(x, y, scale, lit) {
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); ctx.beginPath();
    ctx.moveTo(0, 20); ctx.bezierCurveTo(-19, 17, -19, 2, -5, -12);
    ctx.bezierCurveTo(-8, 3, 7, -1, 4, -25); ctx.bezierCurveTo(30, -2, 24, 21, 0, 20);
    ctx.fillStyle = lit ? C.coral : '#dddcc9'; ctx.fill();
    if (lit) { ctx.beginPath(); ctx.ellipse(3, 11, 6, 9, 0, 0, Math.PI * 2); ctx.fillStyle = C.gold; ctx.fill(); }
    ctx.restore();
  }
  function board(s) {
    const { boardX: x, boardY: y, step, tile: size, portrait: p } = view;
    const span = step * 6, wobble = s.shake ? Math.sin(s.age * 100) * 8 * s.shake : 0;
    ctx.save(); ctx.translate(wobble, 0);
    rect(x - 21, y - 21 + 8, span + 26, span + 26, 30, '#d7d7ba');
    rect(x - 21, y - 21, span + 26, span + 26, 30, '#e4e3cd');
    if (!p || s.screen !== 'title') text(s.screen === 'title' ? 'A FRESH START, EVERY DAY' : 'CONNECT. CLEAR. CASCADE.', x - 15, y - 51, p ? 25 : 12, C.muted, '700');
    const path = s.path;
    if (path.length > 1) {
      ctx.beginPath();
      path.forEach((index, i) => { const px = x + index % 6 * step + size / 2, py = y + Math.floor(index / 6) * step + size / 2; if (!i) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
      ctx.lineWidth = p ? 22 : 12; ctx.lineJoin = ctx.lineCap = 'round'; ctx.strokeStyle = C.green; ctx.stroke();
    }
    s.board.forEach((t, index) => {
      const tx = x + index % 6 * step, ty = y + (Math.floor(index / 6) + t.fall) * step;
      if (ty < y - step * .6) return;
      const selected = path.includes(index), hinted = s.hint.includes(index), clearing = s.cleared.includes(index);
      ctx.save();
      if (clearing) ctx.globalAlpha = .6 + Math.sin(s.busy * 80) * .25;
      rect(tx, ty + (p ? 8 : 5), size, size, p ? 22 : 12, selected ? '#174936' : '#c9cbb0');
      rect(tx, ty, size, size, p ? 22 : 12, clearing ? C.lime : selected ? C.green : hinted ? '#f9dfa1' : C.tile);
      text(t.letter, tx + size / 2, ty + size * .46, p ? 66 : 33, selected ? C.tile : C.ink, '700', 'center');
      text(VALUES[t.letter], tx + size * .79, ty + size * .79, p ? 22 : 11, selected ? '#d6e98c' : '#87917f', '700', 'center');
      if (hinted) { ctx.beginPath(); ctx.arc(tx + size * .18, ty + size * .18, p ? 14 : 8, 0, Math.PI * 2); ctx.fillStyle = C.gold; ctx.fill(); text(s.hint.indexOf(index) + 1, tx + size * .18, ty + size * .18, p ? 17 : 10, C.ink, '700', 'center'); }
      if (s.keyboard && s.cursor === index && s.screen === 'play') { ctx.setLineDash([5, 4]); rect(tx - 4, ty - 4, size + 8, size + 8, 14, null, C.coral); ctx.setLineDash([]); }
      ctx.restore();
    });
    for (const g of s.ghosts) { ctx.globalAlpha = g.life / .38; const grow = (1 - g.life / .38) * 18; rect(x + g.index % 6 * step - grow, y + Math.floor(g.index / 6) * step - grow, size + grow * 2, size + grow * 2, 13, null, C.green); }
    ctx.globalAlpha = 1;
    for (const part of s.particles) { ctx.globalAlpha = Math.min(1, part.life * 2); ctx.fillStyle = part.color; ctx.beginPath(); ctx.arc(x + part.x * step, y + part.y * step, part.size * (p ? 1.8 : 1), 0, Math.PI * 2); ctx.fill(); }
    for (const pop of s.popups) { ctx.globalAlpha = Math.min(1, pop.life); text(pop.text, x + pop.x * step, y + pop.y * step, p ? 78 : 48, '#fffaf0', '900', 'center'); ctx.strokeStyle = C.green; ctx.lineWidth = p ? 3 : 2; ctx.strokeText(pop.text, x + pop.x * step, y + pop.y * step); }
    ctx.globalAlpha = 1;
    ctx.restore();
    if (s.celebration > 0) {
      const w = p ? 820 : 430, cy = y + span / 2 - (p ? 70 : 40);
      rect(x + span / 2 - w / 2 - 5, cy + 6, w, p ? 125 : 76, 20, '#173e31');
      rect(x + span / 2 - w / 2 - 5, cy, w, p ? 125 : 76, 20, C.lime);
      text('FIRST WORD. BIG ENERGY!', x + span / 2 - 5, cy + (p ? 43 : 28), p ? 38 : 23, C.ink, '900', 'center');
      text('Hints unlocked. Keep it going!', x + span / 2 - 5, cy + (p ? 88 : 55), p ? 27 : 15, C.green, '400', 'center');
    }
  }
  function title(s) {
    const { left: x, portrait: p } = view;
    pill('THE DAILY WORD PICK-ME-UP', x, p ? 196 : 145, p ? 300 : 240);
    text('A little word.', x, p ? 296 : 225, p ? 99 : 65, C.ink, '900');
    text('A big cascade.', x, p ? 400 : 299, p ? 99 : 65, C.green, '900');
    text('Find a word. Build a streak. Watch it all fall into place.', x, p ? 492 : 364, p ? 31 : 18, C.muted);
    const by = p ? 555 : 410, bh = p ? 62 : 44, bw = p ? 225 : 155;
    button('blitz', 'BLITZ · 2 MIN', x, by, bw, bh, 'light', s.mode === 'blitz');
    button('endless', 'ENDLESS', x + bw + 12, by, bw, bh, 'light', s.mode === 'endless');
    const sy = by + bh + (p ? 22 : 16);
    button('daily', 'Daily', x, sy, p ? 180 : 100, bh, 'light', s.boardType === 'daily');
    button('random', 'Random board', x + (p ? 194 : 112), sy, p ? 260 : 198, bh, 'light', s.boardType === 'random');
    button('start', 'LET’S PLAY  →', x, sy + bh + (p ? 25 : 24), p ? 484 : 310, p ? 76 : 60, 'primary');
    if (!p) {
      text('Drag neighbors + release. 3+ letters. No tile twice.', x, 646, 14, C.muted);
      text(`PERSONAL BEST  ${s.best.toLocaleString()}    /    BEST STREAK  x${s.bestCombo}`, x, 680, 11, C.green, '700');
    } else {
      const y = view.boardY + view.step * 6 + 85;
      text('Small words. Big possibilities.', 640, y, 45, C.green, '700', 'center');
      text('Drag through neighbors, then let go to score.', 640, y + 66, 29, C.muted, '400', 'center');
      text('Diagonals welcome. Three letters minimum.', 640, y + 112, 29, C.muted, '400', 'center');
      text(`PERSONAL BEST   ${s.best.toLocaleString()}     /     BEST STREAK   x${s.bestCombo}`, 640, y + 205, 24, C.ink, '700', 'center');
    }
  }
  function play(s) {
    const { left: x, portrait: p, column: w } = view;
    const top = p ? 220 : 147;
    text('YOUR SCORE', x, top, p ? 24 : 12, C.muted, '700');
    text(s.score.toLocaleString(), x - 5, top + (p ? 90 : 61), p ? 136 : 91, C.ink, '900');
    const tx = x + (p ? 700 : 337);
    text(s.mode === 'blitz' ? 'TIME LEFT' : 'TAKE YOUR TIME', tx, top, p ? 24 : 12, C.muted, '700');
    const seconds = Math.ceil(s.time);
    const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    text(s.mode === 'blitz' ? clock : 'ENDLESS', tx, top + (p ? 87 : 58), p ? 66 : 43, s.time < 20 && s.mode === 'blitz' ? C.coral : C.green, '700');
    const my = p ? 438 : 291;
    rect(x, my, w, p ? 103 : 69, 17, '#ebe8d5');
    text(`LEVEL ${s.level}`, x + 21, my + (p ? 28 : 22), p ? 23 : 12, C.ink, '700');
    const progress = s.score % 500 / 500;
    rect(x + 21, my + (p ? 62 : 44), p ? 320 : 160, 7, 4, '#d4d8bd');
    if (progress) rect(x + 21, my + (p ? 62 : 44), (p ? 320 : 160) * progress, 7, 4, C.green);
    const cx = x + (p ? 490 : 251);
    flame(cx + 7, my + (p ? 51 : 35), p ? 1.1 : .68, s.streak > 0);
    text(`x${s.combo}`, cx + (p ? 65 : 43), my + (p ? 45 : 32), p ? 54 : 33, C.coral, '900');
    text('COMBO', cx + (p ? 152 : 104), my + (p ? 47 : 33), p ? 22 : 12, C.muted, '700');
    for (let i = 0; i < 5; i++) rect(x + w - (p ? 178 : 91) + i * (p ? 27 : 12), my + (p ? 43 : 29), p ? 18 : 7, p ? 23 : 16, 3, i < s.combo ? C.coral : '#d3d4be');
    const word = pathWord(s.board, s.path), valid = isWord(word);
    const wy = p ? view.boardY + view.step * 6 + 67 : 397;
    text('YOUR WORD', x, wy, p ? 23 : 12, C.muted, '700');
    rect(x, wy + 22, w, p ? 105 : 66, 15, '#fffaf0', s.path.length ? C.green : C.line);
    text(word || 'Make a connection…', x + 20, wy + (p ? 74 : 56), word ? (p ? 57 : 34) : (p ? 32 : 22), word ? C.green : '#a2a793', word ? '700' : '400');
    if (valid) text(`+${wordScore(word, Math.min(5, s.streak + 1))}${word.length >= 5 ? ' + bonus' : ''}`, x + w - 16, wy + (p ? 74 : 56), p ? 28 : 17, C.coral, '700', 'right');
    const by = wy + (p ? 152 : 110), bh = p ? 73 : 49;
    button('submit', 'SUBMIT  →', x, by, p ? 390 : 218, bh, 'primary');
    button('clear', 'Clear', x + (p ? 410 : 230), by, p ? 220 : 105, bh);
    button('hint', `Hint ${s.hints}/3`, x + (p ? 650 : 347), by, p ? 410 : 183, bh);
    text(s.unlocked ? 'HINT: 25 POINTS' : 'HINT UNLOCKS AFTER YOUR FIRST WORD', x + w, by + bh + 23, p ? 21 : 10, C.muted, '700', 'right');
    const messageY = p ? by + 150 : 620;
    // Messages are deliberately kept on two roomy lines in landscape.
    const words = s.message.split(' '); let line = '', lines = [];
    for (const part of words) { if ((line + part).length > (p ? 64 : 56)) { lines.push(line.trim()); line = ''; } line += `${part} `; }
    lines.push(line.trim());
    lines.slice(0, 2).forEach((line, i) => text(line, x, messageY + i * (p ? 38 : 22), p ? 27 : 15, C.green, '700'));
    if (s.levelNotice) pill(s.mode === 'blitz' ? `LEVEL UP · +10 SECONDS PER LEVEL` : 'LEVEL UP · FRESH CHALLENGE', x, p ? 590 : 368, p ? 405 : 300, C.lime);
    const hy = view.boardY + view.step * 6 + (p ? 38 : 27);
    if (!p) {
      text(`BEST  ${s.best.toLocaleString()}     ·     ${s.words} WORDS FOUND`, view.boardX + 226, hy, 12, C.muted, '700', 'center');
      if (s.history.length) text(s.history.map(h => `${h.word} +${h.points}`).join('   /   '), view.boardX + 226, hy + 25, 11, C.green, '700', 'center');
    }
  }
  function overlay(s) {
    const p = view.portrait, w = p ? 1000 : 560, h = p ? 770 : 486;
    const x = (1280 - w) / 2, y = (view.height - h) / 2;
    ctx.fillStyle = '#233f35c9'; ctx.fillRect(0, 0, 1280, view.height);
    rect(x, y + 9, w, h, 28, '#183e30'); rect(x, y, w, h, 28, C.paper);
    text(s.screen === 'paused' ? 'TAKE A BREATHER' : 'THAT’S A WRAP', 640, y + (p ? 70 : 45), p ? 25 : 13, C.green, '700', 'center');
    text(s.screen === 'paused' ? 'Good words can wait.' : 'Nicely connected.', 640, y + (p ? 161 : 104), p ? 68 : 45, C.ink, '900', 'center');
    text(s.screen === 'paused' ? 'Your board and timer are on hold.' : `${s.words} words found. One lovely chain reaction.`, 640, y + (p ? 230 : 153), p ? 30 : 17, C.muted, '400', 'center');
    text(s.score.toLocaleString(), 640, y + (p ? 350 : 239), p ? 142 : 93, C.green, '900', 'center');
    text(`BEST ${s.best.toLocaleString()}    /    TOP COMBO x${s.bestCombo}    /    LEVEL ${s.level}`, 640, y + (p ? 461 : 312), p ? 27 : 14, C.muted, '700', 'center');
    button(s.screen === 'paused' ? 'resume' : 'restart', s.screen === 'paused' ? 'BACK TO THE WORDS  →' : 'ONE MORE CASCADE  →', x + w * .12, y + (p ? 534 : 351), w * .76, p ? 86 : 57, 'primary');
    button(s.screen === 'paused' ? 'quit' : 'home', s.screen === 'paused' ? 'Quit & save score' : 'Mode select', x + w * .25, y + (p ? 654 : 426), w * .5, p ? 65 : 38);
  }
  function draw(s) {
    const width = canvas.clientWidth || window.innerWidth, height = canvas.clientHeight || window.innerHeight;
    view = layout(width, height); buttons = [];
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) { canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr); }
    const scale = Math.min(width / 1280, height / view.height);
    view.scale = scale; view.offsetX = (width - 1280 * scale) / 2; view.offsetY = (height - view.height * scale) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = C.paper; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * view.offsetX, dpr * view.offsetY);
    ctx.fillStyle = C.paper; ctx.fillRect(0, 0, 1280, view.height);
    const p = view.portrait;
    // A quiet dot-paper texture and hand-drawn rings give the board a tactile home.
    ctx.fillStyle = '#dce0ca';
    for (let x = 26; x < 1280; x += 36) for (let y = 22; y < view.height; y += 36) { ctx.beginPath(); ctx.arc(x, y, 1, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = '#e5ddc9'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(1240, view.height - 14, p ? 240 : 140, 0, Math.PI * 2); ctx.stroke();
    const logoX = p ? 110 : 78, logoY = p ? 88 : 59;
    rect(logoX, logoY - 24, 46, 46, 12, C.green); text('W', logoX + 23, logoY, 27, C.tile, '700', 'center');
    text('word cascade', logoX + 61, logoY, p ? 41 : 27, C.ink, '900');
    if (s.screen === 'title') {
      text(s.boardType === 'daily' ? `DAILY / ${s.date || 'SEEDED BOARD'}` : `RANDOM / ${s.seed}`, p ? 110 : 690, p ? 147 : 59, p ? 22 : 12, C.muted, '700');
      button('mute', s.muted ? 'Sound off' : 'Sound on', p ? 920 : 1080, p ? 62 : 37, p ? 250 : 124, p ? 55 : 43);
      title(s); board(s);
    } else {
      button('pause', 'Pause', p ? 740 : 910, p ? 62 : 37, p ? 180 : 90, p ? 55 : 43);
      button('quit', 'Quit', p ? 936 : 1010, p ? 62 : 37, p ? 110 : 66, p ? 55 : 43);
      button('mute', s.muted ? 'Muted' : 'Sound', p ? 1062 : 1086, p ? 62 : 37, p ? 108 : 118, p ? 55 : 43);
      play(s); board(s);
    }
    const fy = Math.max(view.height - (p ? 95 : 20), p ? view.boardY + view.step * 6 + 470 : 700);
    if (p || s.screen !== 'title') {
      text(p ? 'Drag + release  /  Click tiles + Submit  /  Arrows + Enter to select' : 'Drag + release  /  Click tiles + Submit  /  Arrows + Enter select  /  Space submits  /  P pauses  /  H hints', 640, fy, p ? 24 : 11, C.muted, '400', 'center');
      if (p) text('SPACE submits   ·   BACKSPACE undoes   ·   P pauses   ·   H hints', 640, fy + 44, 22, C.muted, '400', 'center');
    }
    if (s.screen === 'paused' || s.screen === 'end') { buttons = []; overlay(s); }
  }
  function point(event) {
    const r = canvas.getBoundingClientRect();
    const scale = view?.scale || r.width / 1280;
    return { x: (event.clientX - r.left - (view?.offsetX || 0)) / scale, y: (event.clientY - r.top - (view?.offsetY || 0)) / scale };
  }
  function hit(point) { return buttons.findLast(b => point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h)?.id; }
  function tileAt(point) {
    if (!view) return -1;
    const col = Math.floor((point.x - view.boardX) / view.step), row = Math.floor((point.y - view.boardY) / view.step);
    if (col < 0 || col > 5 || row < 0 || row > 5) return -1;
    return row * 6 + col;
  }
  return { draw, point, hit, tileAt, get view() { return view; } };
}
