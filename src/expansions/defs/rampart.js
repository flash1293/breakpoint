// Expansion enemy definition — OWNER: rampart worker.
// RAMPART ENGINEER: tracked ground support that anchors destructible energy
// barricades between itself and its threat. No direct gun; barricades are
// plugin-owned expTargets (see plugins/rampart.js).
export default {
  id: 'rampart',
  name: 'RAMPART ENGINEER',
  ground: true,
  hp: 165,
  score: 250,
  speed: 2.3,
  accel: 6,
  prefDist: 18,
  hover: 0,
  centerH: 1.2,
  radius: 0.82,
  scale: 1.3,
  color: 7002623,
  projectileColor: 7002623,
  deathRadius: 2.4,
  deathBlockDamage: 60,
  deathPlayerDamage: 5,
  fireMin: 99,
  fireMax: 99,
  noShoot: true,
  shotSpeed: 0,
  shotRadius: 0,
  shotBlockDamage: 0,
  shotPlayerDamage: 0,
  directPlayerDamage: 0,
  // Ambient spawn table gating: joins from the second district onward.
  pickMinDepth: 0.32,
  pickWeightEarly: 0.012,
  pickWeightLate: 0.035,
  maxAlive: 2,
};
