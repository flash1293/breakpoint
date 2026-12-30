// Expansion enemy definition — MAGCRANE (ground T4 heavy elite / mini-boss).
// Four-legged yard-crane walker that magnetically locks a scrap prop, lifts it
// and hurls it along a marked ballistic arc. Breaking the CRANE ARM weak point
// permanently disables hurling and drops it into a slow close-range stomp.
export default {
  id: 'magcrane',
  name: 'MAGCRANE',
  ground: true,
  noShoot: true,
  hp: 1300,
  score: 950,
  speed: 2.0,
  accel: 4,
  prefDist: 18,
  hover: 0,
  centerH: 2.42,
  radius: 1.6,
  scale: 2.2,
  color: 8382719,
  projectileColor: 8382719,
  // Direct impact damage when the thrown scrap prop actually strikes the player
  // (the blast's own playerDamage is applied separately by enemyExplode).
  directPlayerDamage: 20,
  deathRadius: 5.4,
  deathBlockDamage: 180,
  deathPlayerDamage: 13,
  spawnBig: true,
  fireMin: 99,
  fireMax: 99,
  shotSpeed: 0,
  shotRadius: 0,
  shotBlockDamage: 0,
  shotPlayerDamage: 0,
  // Ambient spawn table gating (heavy elite: late-route, one alive-or-pending).
  pickMinDepth: 0.42,
  pickWeightEarly: 0.006,
  pickWeightLate: 0.024,
  maxAlive: 1,
  // Boss model: single destructible crane arm. Breaking it drops the magnet and
  // forces the close-range stomp loop. Phase at 55% hull HP enrages the walker.
  boss: {
    staggerMax: 100,
    staggerDuration: 2.0,
    staggerDamageMult: 1.25,
    staggerDecay: 6,
    staggerDelay: 1.6,
    staggerResistMult: 1.2,
    staggerResistCap: 2.4,
    bodyStaggerFrac: 90,
    weakPointStaggerFrac: 300,
    breakStagger: 32,
    phases: [
      {
        hp: 0.55,
        glowMult: 1.4,
      },
    ],
    weakPoints: [
      {
        id: 'craneArm',
        name: 'CRANE ARM',
        // Local mesh coordinates (root origin at enemy.pos, -Z forward).
        // World radius in metres; the claw/boom geometry sits at this offset.
        offset: [0.86, 0.6, -0.62],
        radius: 1.4,
        hpFrac: 0.16,
        damageMult: 1.8,
        breakDamageFrac: 0.06,
        staggerAdd: 34,
        effect: 'craneArm',
        color: '#7fe8ff',
      },
    ],
    phaseColor: '#7fe8ff',
    fxColor: '#7fe8ff',
  },
};
