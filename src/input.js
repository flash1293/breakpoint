// ---------------------------------------------------------------------------
// Keyboard + mouse state. Pointer-lock aware, with a keyboard-look fallback.
// ---------------------------------------------------------------------------
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.left = false;
    this.right = false;
    this.leftPressed = false;
    this.rightPressed = false;
    this.wheel = 0;
    this.fallbackLook = false;

    const prevent = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

    window.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      if (prevent.has(e.code)) e.preventDefault();
      if (!e.repeat) {
        this.keys.add(e.code);
        this.pressed.add(e.code);
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.left = false;
      this.right = false;
    });

    window.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === this.canvas) {
        this.mouseDX += e.movementX || 0;
        this.mouseDY += e.movementY || 0;
      }
    });

    window.addEventListener('mousedown', (e) => {
      if (e.target !== this.canvas && document.pointerLockElement !== this.canvas) return;
      if (e.button === 0) {
        this.left = true;
        this.leftPressed = true;
      } else if (e.button === 2) {
        this.right = true;
        this.rightPressed = true;
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.left = false;
      else if (e.button === 2) this.right = false;
    });
    window.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });
    window.addEventListener(
      'wheel',
      (e) => {
        if (e.target !== this.canvas && document.pointerLockElement !== this.canvas) return;
        e.preventDefault();
        if (e.deltaY !== 0) this.wheel += Math.sign(e.deltaY);
      },
      { passive: false },
    );
  }

  isDown(code) {
    return this.keys.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  /** Call once at the end of each simulation frame. */
  endFrame() {
    this.pressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.leftPressed = false;
    this.rightPressed = false;
    this.wheel = 0;
  }

  /** Clear held/transient state when switching game modes. */
  reset() {
    this.keys.clear();
    this.pressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.left = false;
    this.right = false;
    this.leftPressed = false;
    this.rightPressed = false;
    this.wheel = 0;
  }
}
