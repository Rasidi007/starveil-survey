// Keyboard and mouse state for the helm. Keys are tracked as a held set; the main
// loop turns them into a thrust vector each step. The mouse aim is kept in screen
// space and converted to a world angle by the loop, which owns the camera.

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, down: false };

  const keyName = (event) => event.key.toLowerCase();

  window.addEventListener('keydown', (event) => {
    const name = keyName(event);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(name)) event.preventDefault();
    if (!held.has(name)) pressed.add(name);
    held.add(name);
  });
  window.addEventListener('keyup', (event) => {
    held.delete(keyName(event));
  });
  window.addEventListener('blur', () => {
    held.clear();
    mouse.down = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
  });
  canvas.addEventListener('pointerdown', (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
    mouse.down = true;
  });
  window.addEventListener('pointerup', () => {
    mouse.down = false;
  });

  return {
    mouse,
    /** The thrust vector from the held keys: x/y each in -1..1. */
    thrustVector() {
      let x = 0;
      let y = 0;
      if (held.has('a') || held.has('arrowleft')) x -= 1;
      if (held.has('d') || held.has('arrowright')) x += 1;
      if (held.has('w') || held.has('arrowup')) y -= 1;
      if (held.has('s') || held.has('arrowdown')) y += 1;
      return { x, y };
    },
    boostHeld() {
      return held.has('shift');
    },
    scanHeld() {
      return held.has('e') || held.has(' ') || mouse.down;
    },
    /** True once per physical press of the named key. */
    wasPressed(name) {
      if (!pressed.has(name)) return false;
      pressed.delete(name);
      return true;
    },
    clearPressed() {
      pressed.clear();
    },
  };
}
