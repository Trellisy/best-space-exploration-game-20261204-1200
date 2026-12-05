// STARWARD SURVEY — keyboard and mouse input.
// Keys drive the ship; the mouse sets a fly-to waypoint and clicks the
// on-screen buttons. This file only records intent — main.js reads it
// each frame. Button rects come from render.js, the single source.

import { getButtons } from './render.js';

export function newInput() {
  return {
    keys: new Set(),
    mouse: { x: 0, y: 0, clicked: null },
    // Callbacks the game wires up; input never imports game logic.
    onKey: null, // (code) => void, for one-shot keys: E, F, P, R, Space
    onButton: null, // (id) => void
    onWaypoint: null, // (worldX, worldY) => void
  };
}

// Attach listeners to the canvas. Returns a detach function.
export function attachInput(canvas, input) {
  const down = (e) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) e.preventDefault();
    if (e.repeat) return;
    input.keys.add(code);
    if (input.onKey) input.onKey(code);
  };
  const up = (e) => input.keys.delete(e.code);
  const blur = () => input.keys.clear();
  const move = (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - r.left;
    input.mouse.y = e.clientY - r.top;
  };
  const click = (e) => {
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    input.mouse.x = x;
    input.mouse.y = y;
    input.mouse.clicked = { x, y };
  };
  canvas.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);
  canvas.addEventListener('mousemove', move);
  canvas.addEventListener('click', click);
  // The canvas must hold keyboard focus: click it once and it keeps it.
  canvas.setAttribute('tabindex', '0');
  canvas.focus();
  return () => {
    canvas.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
    window.removeEventListener('blur', blur);
    canvas.removeEventListener('mousemove', move);
    canvas.removeEventListener('click', click);
  };
}

// Held-key state the ship reads every frame.
export function readHeld(input) {
  const k = input.keys;
  return {
    thrust: k.has('KeyW') || k.has('ArrowUp'),
    brake: k.has('KeyS') || k.has('ArrowDown'),
    turn: (k.has('KeyA') || k.has('ArrowLeft') ? -1 : 0) + (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0),
  };
}

// One click per frame: first test the buttons, else it is a waypoint
// (converted to world coordinates by the caller, who owns the camera).
// Returns 'button' | 'waypoint' | null.
export function consumeClick(input, game, w, h, toWorld) {
  const c = input.mouse.clicked;
  if (!c) return null;
  input.mouse.clicked = null;
  for (const b of getButtons(w, h, game)) {
    if (b.enabled && c.x >= b.x && c.x <= b.x + b.w && c.y >= b.y && c.y <= b.y + b.h) {
      if (input.onButton) input.onButton(b.id);
      return 'button';
    }
  }
  if (game.phase === 'playing' && input.onWaypoint) {
    const [wx, wy] = toWorld(c.x, c.y);
    input.onWaypoint(wx, wy);
    return 'waypoint';
  }
  return null;
}
