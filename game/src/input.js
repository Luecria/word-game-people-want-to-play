// Pointer gestures and keyboard share the same world actions.
export function createInput(canvas, renderer, world, action, beep) {
  const s = world.state;
  let dragging = false, moved = false, pointer = null, previous = -1;
  function choose(index) { if (world.select(index)) { beep('select'); return true; } return false; }
  function release(cancel = false) {
    if (dragging && moved && !cancel) action('submit');
    if (cancel && dragging) s.path = [];
    dragging = false; moved = false; pointer = null; previous = -1;
  }
  canvas.addEventListener('pointerdown', event => {
    if (event.isPrimary === false || (event.button !== undefined && event.button !== 0)) return;
    event.preventDefault(); canvas.focus(); beep('wake');
    const point = renderer.point(event), button = renderer.hit(point);
    if (button) { action(button); return; }
    if (s.screen !== 'play') return;
    const index = renderer.tileAt(point);
    if (index < 0) return;
    s.keyboard = false; dragging = true; moved = false; previous = index; pointer = event.pointerId;
    canvas.setPointerCapture(event.pointerId); choose(index);
  });
  canvas.addEventListener('pointermove', event => {
    if (!dragging || event.pointerId !== pointer) return;
    const index = renderer.tileAt(renderer.point(event));
    if (index >= 0 && index !== previous) { if (choose(index)) moved = true; previous = index; }
  });
  canvas.addEventListener('pointerup', event => { if (event.pointerId === pointer) release(); });
  canvas.addEventListener('pointercancel', () => release(true));
  canvas.addEventListener('lostpointercapture', () => { if (dragging) release(true); });
  window.addEventListener('keydown', event => {
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter','Space','Backspace','KeyP','Escape','KeyH','KeyM'].includes(event.code)) return;
    event.preventDefault();
    if (event.repeat && !event.code.startsWith('Arrow')) return;
    beep('wake');
    if (event.code === 'KeyM') { action('mute'); return; }
    if (event.code === 'KeyP' || event.code === 'Escape') { release(true); action('pause'); return; }
    if (s.screen === 'title') {
      if (event.code === 'Enter' || event.code === 'Space') action('start');
      if (event.code === 'ArrowLeft') action('blitz');
      if (event.code === 'ArrowRight') action('endless');
      return;
    }
    if (s.screen === 'end') { if (event.code === 'Enter' || event.code === 'Space') action('restart'); return; }
    if (s.screen === 'paused') { if (event.code === 'Enter' || event.code === 'Space') action('resume'); return; }
    if (event.code.startsWith('Arrow')) {
      s.keyboard = true;
      const col = s.cursor % 6, row = Math.floor(s.cursor / 6);
      const dx = event.code === 'ArrowLeft' ? -1 : event.code === 'ArrowRight' ? 1 : 0;
      const dy = event.code === 'ArrowUp' ? -1 : event.code === 'ArrowDown' ? 1 : 0;
      s.cursor = Math.max(0, Math.min(5, row + dy)) * 6 + Math.max(0, Math.min(5, col + dx));
    } else if (event.code === 'Enter') {
      s.keyboard = true;
      if (s.path.at(-1) === s.cursor && s.path.length >= 3) action('submit');
      else choose(s.cursor);
    } else if (event.code === 'Space') action('submit');
    else if (event.code === 'Backspace') s.path.pop();
    else if (event.code === 'KeyH') action('hint');
  });
  function pause() { release(true); if (s.screen === 'play') action('pause'); }
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  return { cancel: () => release(true) };
}
