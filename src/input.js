// ---------------------------------------------------------------------------
// Keyboard + mouse + gamepad state. Pointer-lock aware, with a keyboard-look
// fallback. Right mouse (button 2) is aim-down-sights / visor: it is accepted
// while pointer-locked and in fallback over the canvas or non-interactive
// #app HUD, never fires the weapon, and is cleared on mouseup, window blur,
// pointer-lock loss or tab hide so aim cannot stick.
//
// Gamepad support lives in src/gamepad.js (`this.gamepad`, a GamepadManager)
// and is synthesized into the same state the rest of the game already reads:
//
//   Left stick               -> held KeyW/KeyA/KeyS/KeyD
//                               (+ analog gameMoveX / gameMoveY, forward = +Y)
//   L3                       -> held ShiftLeft (sprint)
//   Right stick              -> mouseDX / mouseDY (pointer-locked look) and
//                               held Arrow keys (fallback look);
//                               gameLookX / gameLookY exposed (+X right, +Y down)
//   RT                       -> left / leftPressed (fire)
//   LT                       -> right / rightPressed (aim)
//   A                        -> Space (jump)
//   B                        -> KeyR (reload)
//   RB / D-pad Right / X     -> wheel += 1 (next weapon)
//   LB / D-pad Left  / Y     -> wheel -= 1 (previous weapon)
//   D-pad Down               -> KeyC (ground slam)
//   Start                    -> Escape (pause)
//   Back                     -> KeyM (mute)
//   D-pad + left stick, A/B, Start, Back -> exposed for menu / pause UI via
//                               gamepadPressed()/gamepadJustPressed()/navAxis()
//
// Frame order:
//   Recommended: call `input.poll(dt)` at the very start of the frame, before
//   any wasPressed()/isDown() read (e.g. the first line of `_frame()`), read
//   input as usual, then call `input.endFrame()` at the end of the frame.
//   `poll()` is idempotent per frame. If the owner never calls `poll()`,
//   `endFrame()` samples the gamepad itself so state is ready for the next
//   frame (one frame of latency, no game-loop change required).
//   Right-stick look moves LOOK_PIXELS_PER_FRAME (16 px) per poll, scaled by
//   dt when `poll(dt)` is passed; without dt it is per-frame (60 Hz tuned).
// ---------------------------------------------------------------------------
import { GamepadManager, getGamepadHints, describeGamepadControls } from './gamepad.js';

/** Mouse-equivalent pixels produced by a full-deflection right stick per poll. */
export const LOOK_PIXELS_PER_FRAME = 16;
/** Processed stick component needed before a movement key is held. */
const MOVE_KEY_THRESHOLD = 0.2;
/** Processed stick component needed before fallback look arrows are held. */
const LOOK_ARROW_THRESHOLD = 0.3;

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

    // Analog gamepad values (processed sticks, -1..1).
    this.gameMoveX = 0;
    this.gameMoveY = 0;
    this.gameLookX = 0;
    this.gameLookY = 0;

    // Physical keyboard/mouse state (kept separate from synthesized gamepad
    // state so clearing one never drops the other).
    this._mouseLeft = false;
    this._mouseRight = false;
    this._mouseLeftPressed = false;
    this._mouseRightPressed = false;
    this._mouseWheel = 0;

    // Synthesized gamepad state for the current frame.
    this._padKeys = new Set();
    this._padPressed = new Set();
    this._padFire = false;
    this._padAim = false;
    this._padFirePressed = false;
    this._padAimPressed = false;
    this._padWheel = 0;
    this._polledInFrame = false;
    this._synthActive = false;

    this.gamepad = new GamepadManager();
    this.gamepad.onChange = () => this._handleGamepadChange();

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
      this._mouseLeft = false;
      this._mouseRight = false;
      this._mouseLeftPressed = false;
      this._mouseRightPressed = false;
      this._mouseWheel = 0;
      this._clearPadSynth();
      this._synthActive = false;
      this._polledInFrame = false;
      this.gamepad.reset();
      this._syncButtons();
    });

    // Losing pointer lock (Esc, browser chrome, alt-tab) or hiding the tab must
    // release held mouse buttons; otherwise RMB aim can stay latched.
    document.addEventListener('pointerlockchange', () => {
      if (document.pointerLockElement !== this.canvas) this._releaseMouseButtons();
    });
    document.addEventListener('pointerlockerror', () => this._releaseMouseButtons());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this._releaseMouseButtons();
    });

    window.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === this.canvas) {
        this.mouseDX += e.movementX || 0;
        this.mouseDY += e.movementY || 0;
      }
    });

    window.addEventListener(
      'mousedown',
      (e) => {
        if (!this._isGameTarget(e.target)) return;
        if (e.button === 0) {
          if (!this._mouseLeft) this._mouseLeftPressed = true;
          this._mouseLeft = true;
          this._syncButtons();
        } else if (e.button === 2) {
          // Right button is aim only: suppress selection/drag defaults and
          // never touch the fire (left) state.
          e.preventDefault();
          if (!this._mouseRight) this._mouseRightPressed = true;
          this._mouseRight = true;
          this._syncButtons();
        }
      },
      { capture: true },
    );
    window.addEventListener(
      'mouseup',
      (e) => {
        if (e.button === 0) {
          this._mouseLeft = false;
          this._syncButtons();
        } else if (e.button === 2) {
          this._mouseRight = false;
          this._syncButtons();
        }
      },
      { capture: true },
    );
    window.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });
    window.addEventListener(
      'wheel',
      (e) => {
        if (!this._isGameTarget(e.target)) return;
        e.preventDefault();
        if (e.deltaY !== 0) {
          this._mouseWheel += Math.sign(e.deltaY);
          this._syncButtons();
        }
      },
      { passive: false },
    );
  }

  /** True while the most recent input came from the gamepad. */
  get usingGamepad() {
    return this.gamepad.lastInputType === 'gamepad';
  }

  /**
   * Sample the gamepad and synthesize its state. Call once per frame before
   * reading input (first call in a frame wins). `dt` is optional and only
   * used to make right-stick look framerate-independent.
   */
  poll(dt) {
    if (this._polledInFrame) return;
    this._polledInFrame = true;
    if (this._synthActive) return;
    this._sampleAndApply(dt);
  }

  isDown(code) {
    return this.keys.has(code) || this._padKeys.has(code);
  }

  wasPressed(code) {
    return this.pressed.has(code) || this._padPressed.has(code);
  }

  // ---- Gamepad queries (menus / pause / HUD wiring) ------------------------

  gamepadPressed(name) {
    return this.gamepad.isDown(name);
  }

  gamepadJustPressed(name) {
    return this.gamepad.justPressed(name);
  }

  gamepadJustReleased(name) {
    return this.gamepad.justReleased(name);
  }

  gamepadValue(name) {
    return this.gamepad.getButtonValue(name);
  }

  /** Shared { x: -1..1 (+right), y: -1..1 (+down) } menu navigation vector. */
  navAxis() {
    return this.gamepad.navAxis();
  }

  /** Optional haptics; delegates to the active pad's dual-rumble actuator. */
  rumble(strong = 0.6, weak = 0.3, ms = 120) {
    return this.gamepad.rumble(strong, weak, ms);
  }

  /** One-line controller hint using the active layout's button labels. */
  getControllerHint() {
    return describeGamepadControls(this.gamepad.layout);
  }

  /** Structured [{ action, control }] hints for the HUD / overlays. */
  getControllerHints() {
    return getGamepadHints(this.gamepad.layout);
  }

  /** Call once at the end of each simulation frame. */
  endFrame() {
    const polled = this._polledInFrame;
    this.pressed.clear();
    this._mouseLeftPressed = false;
    this._mouseRightPressed = false;
    this._mouseWheel = 0;
    this.mouseDX = 0;
    this.mouseDY = 0;
    this._clearPadSynth();
    this._polledInFrame = false;
    this._synthActive = false;
    this._syncButtons();
    if (!polled) {
      // The owner never called poll(): prepare gamepad state for the next
      // frame so gamepad controls still work with an unmodified game loop.
      this._sampleAndApply(0);
    }
  }

  /** Clear held/transient state when switching game modes. */
  reset() {
    this.keys.clear();
    this.pressed.clear();
    this._mouseLeft = false;
    this._mouseRight = false;
    this._mouseLeftPressed = false;
    this._mouseRightPressed = false;
    this._mouseWheel = 0;
    this.mouseDX = 0;
    this.mouseDY = 0;
    this._clearPadSynth();
    this._polledInFrame = false;
    this._synthActive = false;
    this.gamepad.reset();
    this._syncButtons();
  }

  // ---- Internals -----------------------------------------------------------

  /**
   * Mouse/wheel events count when pointer-locked, aimed at the canvas, or
   * aimed at non-interactive UI inside #app (fallback mode HUD overlays are
   * pointer-events:none, but some wrappers can still be the event target).
   * Buttons, links, form fields, menu overlays and the diagnostics panel keep
   * their native mouse handling.
   */
  _isGameTarget(target) {
    if (document.pointerLockElement === this.canvas) return true;
    if (!target) return false;
    if (target === this.canvas) return true;
    if (typeof target.closest !== 'function') return false;
    if (
      target.closest(
        'button, a, input, textarea, select, label, summary, [role="button"], [contenteditable="true"], .overlay, .diag-overlay, #loading-screen',
      )
    ) {
      return false;
    }
    const app = document.getElementById ? document.getElementById('app') : null;
    if (app) return app.contains(target);
    return !!(document.body && document.body.contains(target));
  }

  _releaseMouseButtons() {
    this._mouseLeft = false;
    this._mouseRight = false;
    this._mouseLeftPressed = false;
    this._mouseRightPressed = false;
    this._mouseWheel = 0;
    this._syncButtons();
  }

  _clearPadSynth() {
    this._padKeys.clear();
    this._padPressed.clear();
    this._padFire = false;
    this._padAim = false;
    this._padFirePressed = false;
    this._padAimPressed = false;
    this._padWheel = 0;
    this.gameMoveX = 0;
    this.gameMoveY = 0;
    this.gameLookX = 0;
    this.gameLookY = 0;
  }

  _handleGamepadChange() {
    // A pad connected / disconnected / was replaced between frames: release
    // any synthesized keys or buttons immediately. A fresh poll resumes from
    // the new connection state.
    this._clearPadSynth();
    this._synthActive = false;
    this._syncButtons();
  }

  _syncButtons() {
    this.left = this._mouseLeft || this._padFire;
    this.right = this._mouseRight || this._padAim;
    this.leftPressed = this._mouseLeftPressed || this._padFirePressed;
    this.rightPressed = this._mouseRightPressed || this._padAimPressed;
    this.wheel = this._mouseWheel + this._padWheel;
  }

  _sampleAndApply(dt) {
    this._clearPadSynth();

    const gp = this.gamepad;
    gp.poll();

    if (gp.connected) {
      // Left stick -> held WASD (Player reads key state; analog also exposed).
      const mx = gp.moveX;
      const my = gp.moveY; // raw axes convention: +Y is down
      this.gameMoveX = mx;
      this.gameMoveY = my === 0 ? 0 : -my;
      if (my <= -MOVE_KEY_THRESHOLD) this._padKeys.add('KeyW');
      else if (my >= MOVE_KEY_THRESHOLD) this._padKeys.add('KeyS');
      if (mx >= MOVE_KEY_THRESHOLD) this._padKeys.add('KeyD');
      else if (mx <= -MOVE_KEY_THRESHOLD) this._padKeys.add('KeyA');

      if (gp.isDown('l3')) this._padKeys.add('ShiftLeft');

      if (gp.isDown('a')) this._padKeys.add('Space');
      if (gp.justPressed('a')) this._padPressed.add('Space');

      if (gp.isDown('b')) this._padKeys.add('KeyR');
      if (gp.justPressed('b')) this._padPressed.add('KeyR');

      if (gp.isDown('start')) this._padKeys.add('Escape');
      if (gp.justPressed('start')) this._padPressed.add('Escape');

      if (gp.isDown('back')) this._padKeys.add('KeyM');
      if (gp.justPressed('back')) this._padPressed.add('KeyM');

      this._padFire = gp.isDown('rt');
      this._padFirePressed = gp.justPressed('rt');
      this._padAim = gp.isDown('lt');
      this._padAimPressed = gp.justPressed('lt');

      const nextWeapon = gp.justPressed('rb') || gp.justPressed('dpadRight') || gp.justPressed('x');
      const prevWeapon = gp.justPressed('lb') || gp.justPressed('dpadLeft') || gp.justPressed('y');
      if (nextWeapon) this._padWheel += 1;
      if (prevWeapon) this._padWheel -= 1;

      // D-pad Down -> ground slam (KeyC is read by Player.update while airborne)
      if (gp.justPressed('dpadDown')) this._padPressed.add('KeyC');

      // Right stick -> pointer-lock mouse delta and fallback arrow keys.
      const lx = gp.lookX;
      const ly = gp.lookY;
      this.gameLookX = lx;
      this.gameLookY = ly;
      if (lx !== 0 || ly !== 0) {
        let scale = LOOK_PIXELS_PER_FRAME;
        if (Number.isFinite(dt) && dt > 0) {
          scale *= Math.min(4, Math.max(0.25, dt * 60));
        }
        this.mouseDX += lx * scale;
        this.mouseDY += ly * scale;
      }
      if (lx >= LOOK_ARROW_THRESHOLD) this._padKeys.add('ArrowRight');
      else if (lx <= -LOOK_ARROW_THRESHOLD) this._padKeys.add('ArrowLeft');
      if (ly >= LOOK_ARROW_THRESHOLD) this._padKeys.add('ArrowDown');
      else if (ly <= -LOOK_ARROW_THRESHOLD) this._padKeys.add('ArrowUp');
    }

    this._synthActive = true;
    this._syncButtons();
  }
}
