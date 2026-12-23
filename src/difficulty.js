// ---------------------------------------------------------------------------
// BREAKPOINT — difficulty modes (EASY / HARD)
// ---------------------------------------------------------------------------
// Every mode is a flat preset consumed by main.js (ENEMIES / PLAYER mutation,
// damage, drops, waves, rank thresholds) and by the HUD (labels + taglines).

export const DIFFICULTY_STORAGE_KEY = 'breakpoint.difficulty.v1';

export const DIFFICULTY_MODES = ['easy', 'hard'];

export const DEFAULT_DIFFICULTY = 'easy';

export const DIFFICULTY_PRESETS = {
  easy: {
    id: 'easy',
    label: 'EASY',
    tagline: 'Gentle waves, featherweight hits, stronger weapons, rapid regen and generous drops — recommended first run.',
    // Spawner
    enemyMaxAlive: 7,
    enemyInitial: 2,
    spawnIntervalMult: 2.0,
    spawnDelayBonus: 3.0,
    waveSizeScale: 0.55,
    // Enemy durability (HARD scales hulls and bulwark shields; EASY keeps 1.0)
    enemyHpMult: 1.0,
    enemyShieldMult: 1.0,
    // Damage taken / dealt
    incomingDamageMult: 0.35,
    selfDamageMult: 0.45,
    playerDamageMult: 1.5,
    enemyWorldDamageMult: 0.55,
    // Health regeneration
    regenDelay: 1.6,
    regenRate: 18,
    // Rewards
    dropChanceMult: 2.0,
    pickupHealBonus: 0.35,
    // Rank thresholds
    rankTimeMult: 1.3,
    // Extraction uplink hold finale (seconds the player must defend the beacon)
    holdSeconds: 50,
    holdWaveScale: 0.55,
    // HARD-only interim objectives + checkpoint respawns
    hardObjectives: false,
    checkpointRespawn: false,
  },
  hard: {
    id: 'hard',
    label: 'HARD',
    tagline: 'Tough escalating waves, tougher enemies, scarce drops — plus interim district objectives and checkpoint respawns in every district.',
    // Spawner
    enemyMaxAlive: 21,
    enemyInitial: 4,
    spawnIntervalMult: 0.84,
    spawnDelayBonus: 0.7,
    waveSizeScale: 1.14,
    // Enemy durability (moderately tougher hulls and bulwark shields)
    enemyHpMult: 1.32,
    enemyShieldMult: 1.3,
    // Damage taken / dealt
    incomingDamageMult: 1.22,
    selfDamageMult: 1.05,
    playerDamageMult: 0.94,
    enemyWorldDamageMult: 1.15,
    // Health regeneration
    regenDelay: 4.6,
    regenRate: 7.0,
    // Rewards
    dropChanceMult: 0.76,
    pickupHealBonus: 0.05,
    // Rank thresholds
    rankTimeMult: 0.92,
    // Extraction uplink hold finale (seconds the player must defend the beacon)
    holdSeconds: 68,
    holdWaveScale: 1.0,
    // HARD-only interim objectives + checkpoint respawns
    hardObjectives: true,
    checkpointRespawn: true,
  },
};

/** Coerce any stored / user value to a valid mode key (falls back to default). */
export function normalizeDifficulty(mode) {
  if (typeof mode !== 'string') return DEFAULT_DIFFICULTY;
  const key = mode.trim().toLowerCase();
  return DIFFICULTY_MODES.includes(key) ? key : DEFAULT_DIFFICULTY;
}

/** Return the preset for `mode` (invalid or missing mode resolves to default). */
export function getPreset(mode) {
  return DIFFICULTY_PRESETS[normalizeDifficulty(mode)];
}

/** Load the persisted difficulty (falls back to default if storage is unavailable). */
export function loadDifficulty() {
  try {
    return normalizeDifficulty(localStorage.getItem(DIFFICULTY_STORAGE_KEY));
  } catch (err) {
    return DEFAULT_DIFFICULTY;
  }
}

/** Persist the difficulty and return the normalized mode that was saved. */
export function saveDifficulty(mode) {
  const key = normalizeDifficulty(mode);
  try {
    localStorage.setItem(DIFFICULTY_STORAGE_KEY, key);
  } catch (err) {
    /* storage unavailable — keep the in-memory mode */
  }
  return key;
}
