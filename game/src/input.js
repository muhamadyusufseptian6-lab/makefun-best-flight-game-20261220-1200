// Keyboard and mouse, both first-class: arrows/WASD fly, the mouse steers
// by offset from centre, SHIFT/CTRL work the throttle, SPACE or click drops.
export function makeInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, active: false, down: false };
  const pressed = new Set();

  addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
    mouse.active = true;
  });
  canvas.addEventListener('pointerdown', () => { mouse.down = true; pressed.add('MouseDrop'); });
  addEventListener('pointerup', () => { mouse.down = false; });

  const has = (...codes) => codes.some((c) => keys.has(c));
  return {
    // Continuous flight controls for this fixed step.
    controls() {
      let bank = (has('ArrowRight', 'KeyD') ? 1 : 0) - (has('ArrowLeft', 'KeyA') ? 1 : 0);
      let pitch = (has('ArrowUp', 'KeyW') ? 1 : 0) - (has('ArrowDown', 'KeyS') ? 1 : 0);
      if (mouse.active && Math.abs(mouse.x) > 0.08) bank += Math.max(-1, Math.min(1, mouse.x * 1.5));
      if (mouse.active && Math.abs(mouse.y) > 0.12) pitch += Math.max(-1, Math.min(1, -mouse.y * 1.3));
      const throttleDelta =
        (has('ShiftLeft', 'ShiftRight', 'KeyR') ? 1 : 0) -
        (has('ControlLeft', 'ControlRight', 'KeyF') ? 1 : 0);
      return {
        bank: Math.max(-1, Math.min(1, bank)),
        pitch: Math.max(-1, Math.min(1, pitch)),
        throttleDelta,
      };
    },
    // One-shot presses, consumed once: drop, pause, camera, restart, start.
    take(code) {
      const hit = pressed.has(code);
      pressed.delete(code);
      return hit;
    },
    anyStart() {
      return this.take('Enter') || this.take('Space') || this.take('MouseDrop');
    },
  };
}
