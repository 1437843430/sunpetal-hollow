// Keyboard + mouse input. Keys set one-shot action flags; the pointer is mapped
// from canvas pixels into the 1280x720 field so clicks land on the right plot.
export const ACT_CONFIRM = 1 << 0;
export const ACT_PAUSE = 1 << 1;
export const ACT_SHOP = 1 << 2;
export const ACT_END = 1 << 3;
export const ACT_MUTE = 1 << 4;
export const ACT_SEED_PREV = 1 << 5;
export const ACT_SEED_NEXT = 1 << 6;
export const ACT_TOOL_1 = 1 << 7;
export const ACT_TOOL_2 = 1 << 8;
export const ACT_TOOL_3 = 1 << 9;
export const ACT_TOOL_4 = 1 << 10;
export const ACT_ESCAPE = 1 << 11;

const KEY_ACTIONS = {
  ' ': ACT_CONFIRM, Enter: ACT_CONFIRM,
  p: ACT_PAUSE, P: ACT_PAUSE,
  b: ACT_SHOP, B: ACT_SHOP,
  n: ACT_END, N: ACT_END,
  m: ACT_MUTE, M: ACT_MUTE,
  q: ACT_SEED_PREV, Q: ACT_SEED_PREV,
  e: ACT_SEED_NEXT, E: ACT_SEED_NEXT,
  1: ACT_TOOL_1, 2: ACT_TOOL_2, 3: ACT_TOOL_3, 4: ACT_TOOL_4,
  Escape: ACT_ESCAPE,
};

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let click = null;
  let px = 640;
  let py = 360;

  function fieldPos(ev) {
    const r = canvas.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * 1280, y: ((ev.clientY - r.top) / r.height) * 720 };
  }
  window.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(ev.key)) ev.preventDefault();
    keys.add(ev.key.length === 1 ? ev.key.toLowerCase() : ev.key);
    keys.add(ev.key);
    const a = KEY_ACTIONS[ev.key];
    if (a) actions |= a;
  });
  window.addEventListener('keyup', (ev) => {
    keys.delete(ev.key.length === 1 ? ev.key.toLowerCase() : ev.key);
    keys.delete(ev.key);
  });
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointermove', (ev) => { const p = fieldPos(ev); px = p.x; py = p.y; });
  canvas.addEventListener('pointerdown', (ev) => { const p = fieldPos(ev); px = p.x; py = p.y; click = p; });

  function down(...names) { return names.some((n) => keys.has(n)); }
  return {
    takeActions() { const a = actions; actions = 0; return a; },
    takeClick() { const c = click; click = null; return c; },
    pointerX() { return px; },
    pointerY() { return py; },
    movement() {
      let x = 0; let y = 0;
      if (down('a', 'arrowleft')) x -= 1;
      if (down('d', 'arrowright')) x += 1;
      if (down('w', 'arrowup')) y -= 1;
      if (down('s', 'arrowdown')) y += 1;
      // Note: S walks down; the shop opens with B or by clicking the stall / Shop button,
      // so the two never fight over one key.
      if (x && y) { x *= 0.7071; y *= 0.7071; }
      return { x, y };
    },
  };
}
