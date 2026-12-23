// ---------------------------------------------------------------------------
// Gamepad support for BREAKPOINT.
//
// Wraps navigator.getGamepads() and exposes a small, allocation-free per-frame
// snapshot:
//   - connect / disconnect tracking (USB and Bluetooth pads, including pads
//     paired after the page loaded; the list is also refreshed after a user
//     gesture because some browsers only populate it then),
//   - layout detection for Xbox / PlayStation / Switch pads. Modern browsers
//     expose these with the W3C "standard" mapping, which is positional, so
//     gameplay always uses the same logical button map (BUTTON_MAP) and only
//     the printed button labels differ for UI hints,
//   - radial deadzone + response curve on both sticks, analog triggers 0..1,
//     per-frame button edges, D-pad and left-stick menu navigation,
//   - guarded `dual-rumble` haptics with a short cooldown.
//
// Window events:
//   `gamepadchange` — dispatched on window whenever the active pad connects,
//   disconnects or is replaced. detail = { connected, name, layout,
//   layoutLabel, index, id }.
// ---------------------------------------------------------------------------

export const STICK_DEADZONE = 0.18;
export const STICK_EXPO = 1.6;
export const BUTTON_THRESHOLD = 0.5;
export const NAV_STICK_THRESHOLD = 0.4;
export const RUMBLE_COOLDOWN_MS = 50;

const MAX_BUTTONS = 32;

/**
 * Logical action name -> standard-mapping button index. Index 0 is the bottom
 * face button (Xbox A, PlayStation Cross, Switch B), index 1 is the right face
 * button, and so on. Standard mapping is positional so this works for all
 * supported layouts; `LAYOUTS[layout].buttons` maps the same names to the
 * labels printed on the pad for UI hints.
 */
export const BUTTON_MAP = Object.freeze({
  a: 0,
  b: 1,
  x: 2,
  y: 3,
  lb: 4,
  rb: 5,
  lt: 6,
  rt: 7,
  back: 8,
  start: 9,
  l3: 10,
  r3: 11,
  dpadUp: 12,
  dpadDown: 13,
  dpadLeft: 14,
  dpadRight: 15,
  guide: 16,
});

export const LAYOUTS = Object.freeze({
  xbox: Object.freeze({
    label: 'Xbox',
    buttons: Object.freeze({
      a: 'A',
      b: 'B',
      x: 'X',
      y: 'Y',
      lb: 'LB',
      rb: 'RB',
      lt: 'LT',
      rt: 'RT',
      back: 'View',
      start: 'Menu',
      l3: 'L3',
      r3: 'R3',
      dpadUp: 'D-pad Up',
      dpadDown: 'D-pad Down',
      dpadLeft: 'D-pad Left',
      dpadRight: 'D-pad Right',
      guide: 'Guide',
    }),
  }),
  playstation: Object.freeze({
    label: 'PlayStation',
    buttons: Object.freeze({
      a: 'Cross',
      b: 'Circle',
      x: 'Square',
      y: 'Triangle',
      lb: 'L1',
      rb: 'R1',
      lt: 'L2',
      rt: 'R2',
      back: 'Create',
      start: 'Options',
      l3: 'L3',
      r3: 'R3',
      dpadUp: 'D-pad Up',
      dpadDown: 'D-pad Down',
      dpadLeft: 'D-pad Left',
      dpadRight: 'D-pad Right',
      guide: 'PS',
    }),
  }),
  switch: Object.freeze({
    label: 'Nintendo Switch',
    buttons: Object.freeze({
      a: 'B',
      b: 'A',
      x: 'Y',
      y: 'X',
      lb: 'L',
      rb: 'R',
      lt: 'ZL',
      rt: 'ZR',
      back: 'Minus',
      start: 'Plus',
      l3: 'L3',
      r3: 'R3',
      dpadUp: 'D-pad Up',
      dpadDown: 'D-pad Down',
      dpadLeft: 'D-pad Left',
      dpadRight: 'D-pad Right',
      guide: 'Home',
    }),
  }),
  generic: Object.freeze({
    label: 'Controller',
    buttons: Object.freeze({
      a: 'A',
      b: 'B',
      x: 'X',
      y: 'Y',
      lb: 'LB',
      rb: 'RB',
      lt: 'LT',
      rt: 'RT',
      back: 'Back',
      start: 'Start',
      l3: 'L3',
      r3: 'R3',
      dpadUp: 'D-pad Up',
      dpadDown: 'D-pad Down',
      dpadLeft: 'D-pad Left',
      dpadRight: 'D-pad Right',
      guide: 'Guide',
    }),
  }),
});

/** Detect the controller family from its raw `Gamepad.id`. */
export function detectGamepadLayout(id = '') {
  const s = String(id).toLowerCase();
  if (/(xbox|xinput|x-box|microsoft|045e)/.test(s)) return 'xbox';
  if (/(dualsense|dualshock|playstation|sony|054c|wireless controller)/.test(s)) return 'playstation';
  if (/(switch|joy-?con|nintendo|057e)/.test(s)) return 'switch';
  return 'generic';
}

function cleanGamepadName(id, layout) {
  let name = typeof id === 'string' ? id : '';
  name = name
    .replace(/\s*\((?:[^()]*Vendor:[^()]*)\)\s*$/i, '')
    .replace(/\s*\((?:XInput\s+)?STANDARD GAMEPAD\)\s*$/i, '')
    .trim();
  if (!name) name = `${LAYOUTS[layout].label} Controller`;
  return name;
}

function clampAxis(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n === 0) return 0;
  return n < -1 ? -1 : n > 1 ? 1 : n;
}

function clamp01(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return n < 0 ? 0 : n > 1 ? 1 : n;
}

function buttonValue(button) {
  if (!button) return 0;
  if (typeof button === 'number') return clamp01(button);
  const value = Number(button.value);
  if (Number.isFinite(value)) return clamp01(value);
  return button.pressed === true ? 1 : 0;
}

function isUsablePad(pad) {
  return (
    !!pad &&
    pad.connected !== false &&
    !!pad.buttons &&
    typeof pad.buttons.length === 'number' &&
    pad.buttons.length > 0 &&
    !!pad.axes &&
    typeof pad.axes.length === 'number'
  );
}

function resolveButtonIndex(nameOrIndex) {
  if (typeof nameOrIndex === 'number') {
    return Number.isInteger(nameOrIndex) && nameOrIndex >= 0 && nameOrIndex < MAX_BUTTONS
      ? nameOrIndex
      : -1;
  }
  if (typeof nameOrIndex === 'string' && Object.prototype.hasOwnProperty.call(BUTTON_MAP, nameOrIndex)) {
    return BUTTON_MAP[nameOrIndex];
  }
  return -1;
}

function nowMs() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  return Date.now();
}

/** Human-readable control hints for a layout, for the HUD / overlay UI. */
export function getGamepadHints(layout = 'generic') {
  const labels = (LAYOUTS[layout] || LAYOUTS.generic).buttons;
  return [
    { action: 'Move', control: 'Left Stick' },
    { action: 'Look', control: 'Right Stick' },
    { action: 'Fire', control: labels.rt },
    { action: 'Aim', control: labels.lt },
    { action: 'Jump', control: labels.a },
    { action: 'Reload', control: labels.b },
    { action: 'Next / Prev Weapon', control: `${labels.rb} / ${labels.lb}` },
    { action: 'Sprint', control: labels.l3 },
    { action: 'Pause', control: labels.start },
    { action: 'Mute', control: labels.back },
  ];
}

export function describeGamepadControls(layout = 'generic') {
  const b = (LAYOUTS[layout] || LAYOUTS.generic).buttons;
  return `${b.rt} fire · ${b.lt} aim · ${b.a} jump · ${b.b} reload · ${b.lb}/${b.rb} weapon · ${b.l3} sprint · ${b.start} pause · ${b.back} mute`;
}

export class GamepadManager {
  constructor() {
    // Connection / identity.
    this.connected = false;
    this.index = -1;
    this.id = '';
    this.name = '';
    this.mapping = '';
    this.layout = 'generic';
    this.layoutLabel = LAYOUTS.generic.label;
    this.buttonMap = BUTTON_MAP;
    this.buttonLabels = LAYOUTS.generic.buttons;

    // Who produced the most recent input: 'gamepad' | 'keyboard' | 'mouse'.
    this.lastInputType = 'keyboard';

    // Processed stick values after radial deadzone + expo. moveX/lookX are
    // +right, moveY/lookY are +down (matching raw gamepad axes and mouse DY).
    this.moveX = 0;
    this.moveY = 0;
    this.lookX = 0;
    this.lookY = 0;

    // Analog trigger values 0..1 (raw, no deadzone).
    this.leftTrigger = 0;
    this.rightTrigger = 0;

    // Menu navigation: D-pad (digital, preferred) or left stick beyond
    // NAV_STICK_THRESHOLD (analog). navX is +right, navY is +down.
    this.navX = 0;
    this.navY = 0;
    this._navAxis = { x: 0, y: 0 };

    this._pad = null;
    this.onChange = null;
    this._values = new Float32Array(MAX_BUTTONS);
    this._pressed = new Uint8Array(MAX_BUTTONS);
    this._prevPressed = new Uint8Array(MAX_BUTTONS);
    this._justPressed = new Uint8Array(MAX_BUTTONS);
    this._justReleased = new Uint8Array(MAX_BUTTONS);

    this._rumbleLast = -Infinity;
    this._rumbleCooldown = RUMBLE_COOLDOWN_MS;

    this._onKeyDown = () => {
      this.setLastInputType('keyboard');
      // Some browsers only populate the gamepad list after a user gesture.
      if (!this.connected) this._refresh();
    };
    this._onMouse = () => {
      this.setLastInputType('mouse');
    };
    this._onGesture = () => {
      if (!this.connected) this._refresh();
    };
    this._onConnected = (event) => this._handleConnected(event);
    this._onDisconnected = (event) => this._handleDisconnected(event);

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('mousedown', this._onMouse);
      window.addEventListener('mousemove', this._onMouse, { passive: true });
      window.addEventListener('wheel', this._onMouse, { passive: true });
      window.addEventListener('pointerdown', this._onGesture, { passive: true });
      window.addEventListener('touchstart', this._onGesture, { passive: true });
      window.addEventListener('gamepadconnected', this._onConnected);
      window.addEventListener('gamepaddisconnected', this._onDisconnected);
    }
  }

  setLastInputType(type) {
    if (type !== 'gamepad' && type !== 'keyboard' && type !== 'mouse') return;
    if (this.lastInputType !== type) this.lastInputType = type;
  }

  /**
   * Poll once per frame. Safe to call every frame even when no pad is attached;
   * also discovers pads that connected without a `gamepadconnected` event
   * (common with Bluetooth controllers on macOS).
   */
  poll() {
    this._refresh();
    this._readState(this.connected ? this._pad : null);
  }

  /** Logical button name or raw index -> held state (>= BUTTON_THRESHOLD). */
  isDown(nameOrIndex) {
    const index = resolveButtonIndex(nameOrIndex);
    return index >= 0 ? this._pressed[index] === 1 : false;
  }

  /** True only on the poll where the button crossed the press threshold. */
  justPressed(nameOrIndex) {
    const index = resolveButtonIndex(nameOrIndex);
    return index >= 0 ? this._justPressed[index] === 1 : false;
  }

  /** True only on the poll where the button crossed back below the threshold. */
  justReleased(nameOrIndex) {
    const index = resolveButtonIndex(nameOrIndex);
    return index >= 0 ? this._justReleased[index] === 1 : false;
  }

  /** Raw analog button value 0..1 (useful for triggers / partial pulls). */
  getButtonValue(nameOrIndex) {
    const index = resolveButtonIndex(nameOrIndex);
    return index >= 0 ? this._values[index] : 0;
  }

  /** Shared { x, y } nav vector (-1..1, +right / +down); do not retain it. */
  navAxis() {
    return this._navAxis;
  }

  getHints() {
    return getGamepadHints(this.layout);
  }

  /** Clear edge state; held buttons must be released before they edge again. */
  reset() {
    this._justPressed.fill(0);
    this._justReleased.fill(0);
  }

  /**
   * Optional dual-rumble. Returns false when unsupported, disconnected or
   * throttled by the cooldown (RUMBLE_COOLDOWN_MS). Never throws.
   */
  rumble(strong = 0.6, weak = 0.3, ms = 120) {
    if (!this.connected || !this._pad) return false;
    const actuator = this._pad.vibrationActuator;
    if (!actuator || typeof actuator.playEffect !== 'function') return false;

    const now = nowMs();
    if (now - this._rumbleLast < this._rumbleCooldown) return false;

    const duration = Math.min(2000, Math.max(10, Math.round(Number(ms) || 120)));
    const strongMagnitude = clamp01(strong);
    const weakMagnitude = clamp01(weak);
    try {
      const result = actuator.playEffect('dual-rumble', {
        startDelay: 0,
        duration,
        strongMagnitude,
        weakMagnitude,
      });
      if (result && typeof result.catch === 'function') result.catch(() => {});
      this._rumbleLast = now;
      return true;
    } catch {
      return false;
    }
  }

  // -------------------------------------------------------------------------
  // Internals
  // -------------------------------------------------------------------------

  _refresh() {
    let list = null;
    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
      try {
        list = navigator.getGamepads();
      } catch {
        list = null;
      }
    }

    let chosen = null;
    if (list) {
      // Keep the active pad if it is still present and usable; if it is not
      // standard-mapped, prefer a standard-mapped pad when one appears.
      if (this.index >= 0) {
        const current = list[this.index];
        if (isUsablePad(current) && (!this.id || current.id === this.id)) {
          if (current.mapping === 'standard') {
            chosen = current;
          } else {
            for (let i = 0; i < list.length; i++) {
              const pad = list[i];
              if (isUsablePad(pad) && pad.mapping === 'standard') {
                chosen = pad;
                break;
              }
            }
            if (!chosen) chosen = current;
          }
        }
      }

      // Otherwise take the first connected standard-mapping pad, falling back
      // to any connected pad. Empty / disconnected slots are ignored.
      if (!chosen) {
        let fallback = null;
        for (let i = 0; i < list.length; i++) {
          const pad = list[i];
          if (!isUsablePad(pad)) continue;
          if (pad.mapping === 'standard') {
            chosen = pad;
            break;
          }
          if (!fallback) fallback = pad;
        }
        if (!chosen) chosen = fallback;
      }
    }

    if (chosen) {
      const mapping = typeof chosen.mapping === 'string' ? chosen.mapping : '';
      const id = typeof chosen.id === 'string' ? chosen.id : '';
      const index = typeof chosen.index === 'number' ? chosen.index : -1;
      if (!this.connected || index !== this.index || id !== this.id || mapping !== this.mapping) {
        this._activate(chosen);
      } else {
        this._pad = chosen;
      }
    } else if (this.connected) {
      this._deactivate();
    }
  }

  _activate(pad) {
    const id = typeof pad.id === 'string' ? pad.id : '';
    const layout = detectGamepadLayout(id);
    const mapping = typeof pad.mapping === 'string' ? pad.mapping : '';

    this.connected = true;
    this._pad = pad;
    this.index = typeof pad.index === 'number' ? pad.index : -1;
    this.id = id;
    this.mapping = mapping;
    this.layout = layout;
    this.layoutLabel = LAYOUTS[layout].label;
    this.buttonLabels = LAYOUTS[layout].buttons;
    this.name = cleanGamepadName(id, layout);
    this.lastInputType = 'gamepad';
    this._resetState();
    this._emitChange();
  }

  _deactivate() {
    this.connected = false;
    this._pad = null;
    this.index = -1;
    this.id = '';
    this.mapping = '';
    this.name = '';
    this.layout = 'generic';
    this.layoutLabel = LAYOUTS.generic.label;
    this.buttonLabels = LAYOUTS.generic.buttons;
    if (this.lastInputType === 'gamepad') this.lastInputType = 'keyboard';
    this._resetState();
    this._emitChange();
  }

  _resetState() {
    this.moveX = 0;
    this.moveY = 0;
    this.lookX = 0;
    this.lookY = 0;
    this.leftTrigger = 0;
    this.rightTrigger = 0;
    this.navX = 0;
    this.navY = 0;
    this._navAxis.x = 0;
    this._navAxis.y = 0;
    this._values.fill(0);
    this._pressed.fill(0);
    this._prevPressed.fill(0);
    this._justPressed.fill(0);
    this._justReleased.fill(0);
  }

  _handleConnected(event) {
    const pad = event && event.gamepad;
    this.setLastInputType('gamepad');
    this._refresh();
    if (!this.connected && pad && isUsablePad(pad)) {
      // The browser has not refreshed getGamepads() yet; adopt the event pad
      // until the next poll sees it in the list.
      this._activate(pad);
    }
  }

  _handleDisconnected(event) {
    const pad = event && event.gamepad;
    if (!this.connected) return;
    if (pad && typeof pad.index === 'number' && pad.index !== this.index) return;
    if (pad && pad.id && this.id && pad.id !== this.id) return;
    this._deactivate();
    this._refresh();
  }

  _readState(pad) {
    const axes = pad && pad.axes ? pad.axes : null;
    const buttons = pad && pad.buttons ? pad.buttons : null;

    const lx = axes ? clampAxis(axes[0]) : 0;
    const ly = axes ? clampAxis(axes[1]) : 0;
    const rx = axes ? clampAxis(axes[2]) : 0;
    const ry = axes ? clampAxis(axes[3]) : 0;

    const lmag = Math.hypot(lx, ly);
    if (lmag > STICK_DEADZONE) {
      const norm = Math.min(1, (lmag - STICK_DEADZONE) / (1 - STICK_DEADZONE));
      const scale = Math.pow(norm, STICK_EXPO) / lmag;
      this.moveX = lx * scale;
      this.moveY = ly * scale;
    } else {
      this.moveX = 0;
      this.moveY = 0;
    }

    const rmag = Math.hypot(rx, ry);
    if (rmag > STICK_DEADZONE) {
      const norm = Math.min(1, (rmag - STICK_DEADZONE) / (1 - STICK_DEADZONE));
      const scale = Math.pow(norm, STICK_EXPO) / rmag;
      this.lookX = rx * scale;
      this.lookY = ry * scale;
    } else {
      this.lookX = 0;
      this.lookY = 0;
    }

    const pressed = this._pressed;
    const prev = this._prevPressed;
    const values = this._values;
    let anyPressed = false;
    for (let i = 0; i < MAX_BUTTONS; i++) {
      const button = buttons && i < buttons.length ? buttons[i] : null;
      const value = buttonValue(button);
      values[i] = value;
      const down =
        value >= BUTTON_THRESHOLD || (button !== null && typeof button === 'object' && button.pressed === true);
      const downBit = down ? 1 : 0;
      const prevBit = prev[i];
      this._justPressed[i] = downBit === 1 && prevBit === 0 ? 1 : 0;
      this._justReleased[i] = downBit === 0 && prevBit === 1 ? 1 : 0;
      pressed[i] = downBit;
      prev[i] = downBit;
      if (downBit === 1) anyPressed = true;
    }

    this.leftTrigger = values[BUTTON_MAP.lt];
    this.rightTrigger = values[BUTTON_MAP.rt];

    // Menu navigation: D-pad wins, else left stick. +X right, +Y down.
    let navX = (pressed[BUTTON_MAP.dpadRight] ? 1 : 0) - (pressed[BUTTON_MAP.dpadLeft] ? 1 : 0);
    if (navX === 0 && Math.abs(this.moveX) >= NAV_STICK_THRESHOLD) navX = this.moveX;
    let navY = (pressed[BUTTON_MAP.dpadDown] ? 1 : 0) - (pressed[BUTTON_MAP.dpadUp] ? 1 : 0);
    if (navY === 0 && Math.abs(this.moveY) >= NAV_STICK_THRESHOLD) navY = this.moveY;
    this.navX = navX;
    this.navY = navY;
    this._navAxis.x = navX;
    this._navAxis.y = navY;

    if (
      pad &&
      (lmag > STICK_DEADZONE ||
        rmag > STICK_DEADZONE ||
        anyPressed ||
        this.leftTrigger > 0.2 ||
        this.rightTrigger > 0.2)
    ) {
      this.setLastInputType('gamepad');
    }
  }

  _emitChange() {
    const detail = {
      connected: this.connected,
      name: this.name,
      layout: this.layout,
      layoutLabel: this.layoutLabel,
      index: this.index,
      id: this.id,
    };
    if (typeof this.onChange === 'function') {
      try {
        this.onChange(detail);
      } catch {
        // A listener error must never break gamepad polling.
      }
    }
    if (typeof window === 'undefined' || typeof window.dispatchEvent !== 'function') return;
    const event =
      typeof CustomEvent === 'function'
        ? new CustomEvent('gamepadchange', { detail })
        : { type: 'gamepadchange', detail };
    try {
      window.dispatchEvent(event);
    } catch {
      // Dispatch can fail in non-browser harnesses; connection state is still
      // readable from the manager fields.
    }
  }
}
