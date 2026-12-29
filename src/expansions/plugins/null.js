// NULL DRONE — unarmed air T3 electronic-warfare jammer.
// Hovers/orbits on the shared air base, projects a subtle 13 m amber static
// bubble that jams jetpack regen and support deployables inside it, and takes
// extra damage on its dish face.
import * as THREE from 'three';

const AURA_RADIUS = 13;
const AURA_RADIUS_SQ = AURA_RADIUS * AURA_RADIUS;
// system.orbGeo is a radius-0.19 sphere; scale it to the aura shell radius.
const ORB_HELPER_RADIUS = 0.19;
const AURA_SCALE = AURA_RADIUS / ORB_HELPER_RADIUS;
const AURA_WIRE_OPACITY = 0.065;
const AURA_HAZE_OPACITY = 0.02;

// Dish weak point in root-local (pre-scale) coordinates, matching the mesh.
const DISH_LOCAL_X = 0;
const DISH_LOCAL_Y = 0.26;
const DISH_LOCAL_Z = -0.54;
const DISH_RADIUS = 0.3;
const DISH_DAMAGE_MULT = 1.6;

const JAM_DELAY = 0.2;
const JAM_REFRESH = 0.25;
const OVERLAY_ID = 'null-jam-overlay';
const OVERLAY_STYLE_ID = 'null-jam-style';

const OVERLAY_CSS = `
#${OVERLAY_ID} {
  position: fixed;
  inset: 0;
  z-index: 15;
  display: none;
  pointer-events: none;
  mix-blend-mode: screen;
  background:
    repeating-linear-gradient(
      0deg,
      rgba(255, 176, 58, 0.06) 0px,
      rgba(255, 176, 58, 0.06) 1px,
      transparent 1px,
      transparent 4px
    ),
    radial-gradient(ellipse at 50% 50%, rgba(255, 150, 36, 0.0) 42%, rgba(255, 140, 28, 0.13) 100%);
  box-shadow: inset 0 0 140px rgba(255, 150, 40, 0.14);
  animation: null-jam-flicker 1.7s steps(2, end) infinite;
}
#${OVERLAY_ID}.is-active { display: block; }
@keyframes null-jam-flicker {
  0%, 100% { opacity: 0.82; }
  50% { opacity: 1; }
}
`;

// Live per-enemy states (for reset safety) and the enemies currently jamming
// the player (aura does not stack; any live jammer keeps the overlay on).
const liveStates = new Set();
const playerJammers = new Set();
let overlayEl = null;
let overlayStyleEl = null;

function ensureOverlay() {
  if (typeof document === 'undefined' || !document.head || !document.body) return null;
  if (!overlayEl) {
    if (!overlayStyleEl) {
      overlayStyleEl = document.createElement('style');
      overlayStyleEl.id = OVERLAY_STYLE_ID;
      overlayStyleEl.textContent = OVERLAY_CSS;
      document.head.appendChild(overlayStyleEl);
    }
    overlayEl = document.createElement('div');
    overlayEl.id = OVERLAY_ID;
    overlayEl.setAttribute('aria-hidden', 'true');
    document.body.appendChild(overlayEl);
  }
  return overlayEl;
}

function syncOverlay() {
  const active = playerJammers.size > 0;
  if (active) {
    const el = ensureOverlay();
    if (el) el.classList.add('is-active');
  } else if (overlayEl) {
    overlayEl.classList.remove('is-active');
  }
}

function teardownOverlay() {
  if (overlayEl && overlayEl.parentNode) overlayEl.parentNode.removeChild(overlayEl);
  if (overlayStyleEl && overlayStyleEl.parentNode) overlayStyleEl.parentNode.removeChild(overlayStyleEl);
  overlayEl = null;
  overlayStyleEl = null;
  playerJammers.clear();
}

function clearJammedDeployables(system) {
  const game = system && system.game;
  const list = game && game.deployables && game.deployables.list;
  if (!Array.isArray(list)) return;
  for (let i = 0; i < list.length; i++) {
    const d = list[i];
    if (d && d.jamT > 0 && d.jamT <= JAM_REFRESH + 0.05) d.jamT = 0;
  }
}

function disposeState(state, system) {
  if (!state) return;
  if (state.bubble) {
    if (state.bubble.parent) state.bubble.parent.remove(state.bubble);
    else if (system && system.group) system.group.remove(state.bubble);
    state.bubble = null;
  }
  if (state.shellMat) {
    state.shellMat.dispose();
    state.shellMat = null;
  }
  if (state.hazeMat) {
    state.hazeMat.dispose();
    state.hazeMat = null;
  }
  state.wires = null;
  state.haze = null;
  state.antenna = null;
}

function clearEnemyState(system, enemy) {
  const state = enemy && enemy.expNull;
  if (enemy) enemy.expNull = null;
  if (state) {
    liveStates.delete(state);
    disposeState(state, system);
  }
  if (enemy) playerJammers.delete(enemy);
  syncOverlay();
  // Another live Null may still be covering the same deployables: only clear
  // their jam state once no live jammers remain.
  if (liveStates.size === 0) clearJammedDeployables(system);
}

function buildAura(system, enemy) {
  const state = {
    bubble: null,
    wires: null,
    haze: null,
    shellMat: null,
    hazeMat: null,
    antenna: enemy.visual && enemy.visual.antenna ? enemy.visual.antenna : null,
    playerJammed: false,
  };
  if (system.orbGeo) {
    const shellMat = new THREE.MeshBasicMaterial({
      color: 0xffb23c,
      wireframe: true,
      transparent: true,
      opacity: AURA_WIRE_OPACITY,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const hazeMat = new THREE.MeshBasicMaterial({
      color: 0xff9a2e,
      transparent: true,
      opacity: AURA_HAZE_OPACITY,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
    });
    const bubble = new THREE.Group();
    bubble.name = 'null-aura';
    const wires = new THREE.Mesh(system.orbGeo, shellMat);
    wires.scale.setScalar(AURA_SCALE);
    wires.frustumCulled = false;
    wires.renderOrder = 1;
    const haze = new THREE.Mesh(system.orbGeo, hazeMat);
    haze.scale.setScalar(AURA_SCALE * 0.995);
    haze.frustumCulled = false;
    haze.renderOrder = 0;
    bubble.add(wires, haze);
    bubble.position.copy(enemy.pos);
    if (system.group) system.group.add(bubble);
    state.bubble = bubble;
    state.wires = wires;
    state.haze = haze;
    state.shellMat = shellMat;
    state.hazeMat = hazeMat;
  }
  liveStates.add(state);
  return state;
}

export default {
  id: 'null',

  buildMesh(system, typeId) {
    const root = new THREE.Group();
    root.name = 'null-drone';
    const accentBase = new THREE.MeshStandardMaterial({
      color: 0xf2a83a,
      roughness: 0.42,
      metalness: 0.4,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x2a1400,
      emissive: 0xffb038,
      emissiveIntensity: 3.4,
      roughness: 0.26,
    });
    const { body, dark, steel, armor } = system.mats;

    const tilt = new THREE.Group();
    root.add(tilt);

    const add = (parent, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(system.unitBox, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const addPart = (parent, geo, mat, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0) => {
      const m = new THREE.Mesh(geo, mat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      m.castShadow = true;
      parent.add(m);
      return m;
    };

    // ---- fuselage (forward = -Z), dark dish-faced jammer hull -----------
    add(tilt, body, 0.78, 0.26, 0.74, 0, -0.04, 0.1);
    add(tilt, dark, 0.58, 0.12, 0.64, 0, -0.18, 0.1);
    add(tilt, accentBase, 0.46, 0.06, 0.5, 0, 0.11, 0.12);
    add(tilt, armor, 0.09, 0.2, 0.58, -0.44, -0.02, 0.1);
    add(tilt, armor, 0.09, 0.2, 0.58, 0.44, -0.02, 0.1);
    add(tilt, dark, 0.34, 0.16, 0.22, 0, 0.02, 0.5);
    add(tilt, dark, 0.07, 0.34, 0.3, 0, 0.27, 0.46);

    // ---- dish face (weak point): cone bowl + rim + amber emitter --------
    // system.thrusterGeo is an open cone (rim at -Z, apex at +Z).
    addPart(tilt, system.thrusterGeo, dark, 1.18, 1.18, 0.22, 0, DISH_LOCAL_Y, -0.4);
    addPart(tilt, system.orbGeo, dark, 2.6, 2.6, 0.55, 0, DISH_LOCAL_Y, -0.46);
    const dishRim = addPart(tilt, system.coilGeo, accentBase, 1.85, 1.85, 1.85, 0, DISH_LOCAL_Y, -0.535);
    dishRim.rotation.x = Math.PI / 2;
    addPart(tilt, system.orbGeo, eyeMat, 0.85, 0.85, 0.85, 0, DISH_LOCAL_Y, DISH_LOCAL_Z);
    add(tilt, steel, 0.18, 0.08, 0.24, 0, DISH_LOCAL_Y - 0.02, -0.3);

    // ---- side hover nacelles --------------------------------------------
    for (const sx of [-1, 1]) {
      addPart(tilt, system.cylGeo, dark, 0.1, 0.1, 0.5, sx * 0.5, -0.1, 0.22);
      add(tilt, accentBase, 0.07, 0.07, 0.2, sx * 0.5, -0.1, 0.42);
    }

    // ---- rotating antenna ring with amber sensor tips -------------------
    const antenna = new THREE.Group();
    antenna.position.set(0, 0.12, 0.08);
    tilt.add(antenna);
    // coilGeo already lies in the XZ plane (horizontal).
    addPart(antenna, system.coilGeo, steel, 2.4, 2.4, 2.4, 0, 0, 0);
    for (let i = 0; i < 3; i++) {
      const a = i * ((Math.PI * 2) / 3);
      const px = Math.cos(a) * 0.72;
      const pz = Math.sin(a) * 0.72;
      add(antenna, dark, 0.055, 0.3, 0.055, px, 0.15, pz);
      add(antenna, eyeMat, 0.085, 0.085, 0.085, px, 0.32, pz);
    }

    // ---- amber sensor glow + engine glow sprites ------------------------
    const eyeGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: system.fx.glowTexture,
        color: 0xffb23c,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        fog: false,
      }),
    );
    eyeGlow.scale.setScalar(0.85);
    eyeGlow.position.set(0, DISH_LOCAL_Y, -0.62);
    tilt.add(eyeGlow);

    const engineGlow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: system.fx.glowTexture,
        color: 0xff9a2e,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        fog: false,
      }),
    );
    engineGlow.scale.setScalar(1.0);
    engineGlow.position.set(0, -0.06, 0.56);
    tilt.add(engineGlow);

    return {
      root,
      tilt,
      accentMat: accentBase,
      eyeMat,
      rotors: [],
      legs: [],
      wheels: [],
      eyeGlow,
      engineGlow,
      antenna,
    };
  },

  init(system, enemy) {
    enemy.expNull = buildAura(system, enemy);
  },

  update(system, enemy, dt, playing, tx, ty, tz) {
    // Shared air hover/orbit base; noShoot keeps it from firing any shots.
    system._updateAirEnemy(enemy, dt, playing, tx, ty, tz);

    const state = enemy.expNull;
    if (!state) return;
    const time = system.time;

    // Aura shell follows the hull and breathes subtly; antenna ring turns.
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.6 + enemy.phase);
    if (state.bubble) state.bubble.position.copy(enemy.pos);
    if (state.wires) state.wires.rotation.y = time * 0.18;
    if (state.shellMat) state.shellMat.opacity = AURA_WIRE_OPACITY * 0.8 + pulse * 0.03;
    if (state.hazeMat) state.hazeMat.opacity = AURA_HAZE_OPACITY * 0.7 + pulse * 0.012;
    if (state.antenna) state.antenna.rotation.y = time * 1.45 + enemy.phase;

    const game = system.game;
    const active = !!playing && !!game && game.state === 'playing';
    const player = system.player;
    const ep = enemy.pos;

    // Player inside the bubble: hold jetpack regen off and tint the HUD.
    let playerInside = false;
    if (active && player && player.pos && !player.dead) {
      const pdx = player.pos.x - ep.x;
      const pdy = player.pos.y - ep.y;
      const pdz = player.pos.z - ep.z;
      playerInside = pdx * pdx + pdy * pdy + pdz * pdz <= AURA_RADIUS_SQ;
    }
    if (playerInside) {
      player.jetRegenDelay = Math.max(player.jetRegenDelay || 0, JAM_DELAY);
      if (!state.playerJammed) {
        state.playerJammed = true;
        playerJammers.add(enemy);
        syncOverlay();
      }
    } else if (state.playerJammed) {
      state.playerJammed = false;
      playerJammers.delete(enemy);
      syncOverlay();
    }

    // Deployables inside the bubble: refresh jamT every frame so
    // DeployableSystem skips their update/fire and aggro ignores them.
    if (active && game.deployables && Array.isArray(game.deployables.list)) {
      const list = game.deployables.list;
      for (let i = 0; i < list.length; i++) {
        const d = list[i];
        if (!d || !d.alive || !d.pos) continue;
        const ddx = d.pos.x - ep.x;
        const ddy = d.pos.y - ep.y;
        const ddz = d.pos.z - ep.z;
        if (ddx * ddx + ddy * ddy + ddz * ddz <= AURA_RADIUS_SQ) {
          d.jamT = Math.max(d.jamT || 0, JAM_REFRESH);
        }
      }
    }
  },

  // Dish face takes extra damage; transform the hit point into root-local space.
  modifyDamage(system, enemy, amount, hitPos, dir, isBlast) {
    if (!enemy || !hitPos) return 1;
    const scale = enemy.scale || (enemy.spec && enemy.spec.scale) || 1;
    const cos = Math.cos(enemy.yaw || 0);
    const sin = Math.sin(enemy.yaw || 0);
    const dx = hitPos.x - enemy.pos.x;
    const dy = hitPos.y - enemy.pos.y;
    const dz = hitPos.z - enemy.pos.z;
    const lx = (dx * cos - dz * sin) / scale - DISH_LOCAL_X;
    const ly = dy / scale - DISH_LOCAL_Y;
    const lz = (dx * sin + dz * cos) / scale - DISH_LOCAL_Z;
    if (lx * lx + ly * ly + lz * lz <= DISH_RADIUS * DISH_RADIUS) return DISH_DAMAGE_MULT;
    return 1;
  },

  onDeath(system, enemy) {
    clearEnemyState(system, enemy);
  },

  onRemove(system, enemy) {
    clearEnemyState(system, enemy);
  },

  onReset(system) {
    for (const state of liveStates) disposeState(state, system);
    liveStates.clear();
    teardownOverlay();
  },
};
