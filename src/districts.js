// Per-district gameplay mechanics module.
// Owns transient district-specific hazards/events (Harbor monsoon lightning,
// Ironworks furnace vents, Old Town gas mains/eclipse, Civic Aegis sweep,
// Core reactor pulses). Baseline district visuals/lighting live in world.js.
export class DistrictMechanics {
  constructor(game) {
    this.game = game;
    this.district = 0;
    this.phase = 'idle';
    this.time = 0;
  }

  reset() {
    this.district = 0;
    this.phase = 'idle';
    this.time = 0;
  }

  update(dt) {
    this.time += dt;
    const game = this.game;
    if (game && game.world && game.player) {
      this.district = game.world.chunkIndexAtZ(game.player.pos.z);
    }
  }

  getDebugState() {
    return {
      district: this.district,
      phase: this.phase,
      time: +(this.time || 0).toFixed(2),
    };
  }
}
