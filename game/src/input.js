// Keyboard and mouse, translated into plain intentions the game loop reads:
// a held direction, one-shot actions, and click positions in canvas pixels.

export function createInput(canvas, handlers) {
  const held = new Set();
  const input = {
    axisX: 0,
    axisY: 0,
    dash: false,
    pointer: { x: -1, y: -1, inside: false },
  };

  const KEY_DIRS = {
    ArrowUp: [0, -1], KeyW: [0, -1],
    ArrowDown: [0, 1], KeyS: [0, 1],
    ArrowLeft: [-1, 0], KeyA: [-1, 0],
    ArrowRight: [1, 0], KeyD: [1, 0],
  };

  function refreshAxes() {
    let x = 0;
    let y = 0;
    for (const code of held) {
      const d = KEY_DIRS[code];
      if (d) { x += d[0]; y += d[1]; }
    }
    input.axisX = Math.max(-1, Math.min(1, x));
    input.axisY = Math.max(-1, Math.min(1, y));
    input.dash = held.has('ShiftLeft') || held.has('ShiftRight');
  }

  window.addEventListener('keydown', (event) => {
    if (KEY_DIRS[event.code] || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    refreshAxes();
    if (event.code === 'Space' || event.code === 'KeyC') handlers.onChalk();
    if (event.code === 'KeyP' || event.code === 'Escape') handlers.onPause();
    if (event.code === 'KeyM') handlers.onMute();
    if (event.code === 'KeyR') handlers.onRestart();
    if (event.code === 'Enter') handlers.onConfirm();
  });

  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    refreshAxes();
  });

  window.addEventListener('blur', () => {
    held.clear();
    refreshAxes();
  });

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const p = toCanvas(event);
    input.pointer.x = p.x;
    input.pointer.y = p.y;
    input.pointer.inside = true;
  });
  canvas.addEventListener('pointerleave', () => { input.pointer.inside = false; });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toCanvas(event);
    handlers.onClick(p.x, p.y, event.button);
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return input;
}
