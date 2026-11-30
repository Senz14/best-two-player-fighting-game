// fighters.js — the two combatants of Cinder Clash.
// Each fighter is a plain data table: body, speed, health, and a move list.
// Moves carry their own reach, damage, startup, active and recovery frames,
// so the two fighters genuinely play differently.

export const ARENA = {
  width: 1280,
  height: 720,
  floorY: 600,
  leftWall: 70,
  rightWall: 1210,
};

export function makeFighterDef(kind) {
  if (kind === 'pyra') {
    return {
      id: 'pyra',
      name: 'PYRA',
      title: 'Ember Dancer',
      color: '#ff7a2f',
      dark: '#c22e12',
      glow: '#ffb347',
      skin: '#f2c29b',
      hair: '#ff3d00',
      height: 168,
      width: 52,
      walkSpeed: 4.6,
      jumpPower: 15.5,
      health: 100,
      // light, quick, shorter reach
      jab:    { name: 'Ember Jab',   damage: 4,  range: 78,  startup: 4,  active: 3, recovery: 9,  knockback: 3,  hitstun: 11 },
      heavy:  { name: 'Flame Kick',  damage: 8,  range: 108, startup: 10, active: 4, recovery: 17, knockback: 7,  hitstun: 16 },
      upper:  { name: 'Rising Cinder', damage: 9, range: 70, startup: 8, active: 5, recovery: 20, knockback: 9, hitstun: 18, launches: true },
      special:{ name: 'Fireball',    damage: 10, range: 0,  startup: 14, active: 2, recovery: 24, knockback: 5, hitstun: 14, projectile: true, meterCost: 50 },
      taunt: 'The mountain burns for me.',
    };
  }
  return {
    id: 'rok',
    name: 'ROK',
    title: 'Stone Brawler',
    color: '#3fae9c',
    dark: '#1d5c52',
    glow: '#7fe0cd',
    skin: '#c9a184',
    hair: '#2e2a26',
    height: 188,
    width: 66,
    walkSpeed: 3.2,
    jumpPower: 13.5,
    health: 100,
    // slow, heavy, longer reach
    jab:    { name: 'Stone Jab',   damage: 5,  range: 84,  startup: 6,  active: 3, recovery: 12, knockback: 4,  hitstun: 12 },
    heavy:  { name: 'Quake Slam',  damage: 12, range: 118, startup: 15, active: 5, recovery: 24, knockback: 11, hitstun: 22 },
    upper:  { name: 'Summit Upper', damage: 11, range: 76, startup: 11, active: 5, recovery: 22, knockback: 10, hitstun: 20, launches: true },
    special:{ name: 'Shockwave',   damage: 9,  range: 0,  startup: 18, active: 2, recovery: 26, knockback: 6, hitstun: 15, projectile: true, meterCost: 50 },
    taunt: 'Stone does not hurry. Stone wins.',
  };
}

// A live fighter in a match: position, velocity, state and timers.
export function spawnFighter(def, x, facingRight) {
  return {
    def,
    x,
    y: ARENA.floorY,
    vx: 0,
    vy: 0,
    facing: facingRight ? 1 : -1,
    health: def.health,
    meter: 25,
    state: 'idle',        // idle | walk | jump | crouch | block | attack | hit | ko | win
    stateT: 0,            // frames spent in this state
    attack: null,         // active move table entry
    attackPhase: '',      // startup | active | recovery
    attackHasHit: false,
    roundsWon: 0,
    blocking: false,
    airborne: false,
    flash: 0,             // white hit flash frames
  };
}
