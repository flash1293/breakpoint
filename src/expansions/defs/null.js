// NULL DRONE — unarmed air T3 electronic-warfare jammer. Its amber aura jams
// player jetpack regen and support deployables; the dish face is a weak point.
export default {
  id: 'null',
  name: 'NULL DRONE',
  ground: false,
  noShoot: true,
  hp: 135,
  score: 240,
  speed: 4.0,
  accel: 7,
  // Orbit inside the 13 m aura (horizontal prefDist + 7 m hover) so the jammer
  // actually threatens the player instead of drifting outside its own bubble.
  prefDist: 8.5,
  hover: 7.0,
  centerH: 0,
  radius: 0.9,
  scale: 1.35,
  color: 16761418,
  projectileColor: 16761418,
  deathRadius: 2.4,
  deathBlockDamage: 55,
  deathPlayerDamage: 5,
  fireMin: 99,
  fireMax: 99,
  shotSpeed: 0,
  shotRadius: 0,
  shotBlockDamage: 0,
  shotPlayerDamage: 0,
  directPlayerDamage: 0,
  // Ambient spawn table gating.
  pickMinDepth: 0.32,
  pickWeightEarly: 0.008,
  pickWeightLate: 0.035,
  maxAlive: 2,
};
