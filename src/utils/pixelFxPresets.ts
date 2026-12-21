// Lightweight pure preset metadata & selectors for PixelFX so game views mount
// instantaneously without blocking on the 1.12 MB procedural PixelFX sprite pack.

export type PixelFxPackPreset = 'all' | 'elemental' | 'combat' | 'arcane_holy' | 'scifi_void';

export const PIXEL_FX_PACK_LABELS: Record<PixelFxPackPreset, string> = {
  all: 'Đa Hệ (246 FX)',
  elemental: 'Nguyên Tố',
  combat: 'Kiếm & Nổ',
  arcane_holy: 'Bí Thuật',
  scifi_void: 'Khoa Huyễn',
};

function pickFromList(list: readonly string[], seed: number): string {
  if (!list.length) return 'impacts/hit-flash';
  const idx = Math.abs(Math.floor(seed)) % list.length;
  return list[idx];
}

// =====================================================================
// Curated Domain Mappings Across All 21 PixelFX Categories (246 Effects)
// =====================================================================

const TD_TOWER_FX_BY_GUN: Record<string, readonly string[]> = {
  gatling: ['projectiles/muzzle-smg', 'impacts/bullet-impact', 'impacts/ricochet', 'moves/pistol-shots'],
  shotgun: ['projectiles/muzzle-shotgun', 'impacts/blunt-hit', 'melee/heavy-cleave', 'explosions/cartoon-pow'],
  flamer: ['fire/fire-breath', 'fire/flamethrower', 'fire/fireball', 'status/burning'],
  saw: ['melee/spin-slash', 'melee/double-slash', 'impacts/hit-spark', 'melee/sword-slash'],
  mortar: ['explosions/dirt-explosion', 'explosions/barrel-explosion', 'impacts/ground-slam', 'projectiles/cannonball'],
  missile: ['projectiles/homing-missile', 'explosions/small-explosion', 'moves/rocket-launcher', 'projectiles/rocket'],
  railgun: ['scifi/laser-grid', 'projectiles/laser-bolt', 'impacts/crit-hit', 'lightning/zap-hit'],
  prism_refract: ['arcane/arcane-beam', 'scifi/energy-core', 'holy/sunburst', 'pickups/crystal-shard'],
  orbital: ['holy/holy-pillar', 'scifi/tractor-beam', 'fire/flame-pillar', 'moves/holy-smite'],
  hyperion: ['fire/meteor', 'moves/meteor-call', 'explosions/big-explosion', 'fire/fire-ring'],
  singularity: ['shadow/black-hole', 'explosions/implosion', 'shadow/void-orb', 'shadow/dark-explosion'],
  mothership: ['scifi/warp-in', 'scifi/hologram', 'scifi/emp-blast', 'projectiles/energy-disc'],
  sovereign_fleet: ['moves/arrow-shot', 'scifi/warp-out', 'projectiles/flare', 'ui/combo-counter'],
  supernova: ['explosions/nuke', 'explosions/plasma-explosion', 'fire/fire-tornado', 'holy/smite'],
  chronos: ['arcane/time-stop', 'arcane/rune-circle', 'arcane/magic-circle-cast', 'status/slowed'],
  aegis_bastion: ['holy/divine-shield', 'impacts/shield-block', 'impacts/parry', 'holy/halo'],
  astral_ark: ['arcane/star-fall', 'weather/shooting-stars', 'arcane/arcane-missiles', 'holy/feather-burst'],
  aurelia_cannon: ['holy/sunburst', 'explosions/firework-burst', 'fire/spirit-flame', 'holy/blessing'],
  paradox_scythe: ['melee/scythe-reap', 'shadow/hex-sigil', 'shadow/soul-drain', 'melee/dagger-flurry'],
  nebula_core: ['arcane/arcane-orb', 'arcane/mana-burst', 'shadow/eclipse', 'weather/aurora'],
  tesla: ['lightning/tesla-coil', 'lightning/chain-lightning', 'lightning/spark-arc', 'lightning/electrified'],
  tempest: ['lightning/storm-cloud', 'lightning/lightning-strike', 'weather/storm', 'nature/tornado'],
  aurora_spire: ['weather/aurora', 'lightning/ball-lightning', 'arcane/spell-charge', 'holy/heal-aoe'],
  thunder_loom: ['lightning/thunderclap', 'lightning/charge-up', 'lightning/plasma-ball', 'moves/lightning-call'],
  beacon: ['holy/heal', 'holy/blessing', 'nature/healing-bloom', 'status/haste'],
  cryo: ['ice/frost-nova', 'ice/ice-shatter', 'ice/freeze', 'status/frozen', 'ice/blizzard-vortex'],
  radar: ['scifi/scanner', 'scifi/force-field', 'ui/exclamation', 'scifi/glitch'],
  quantum_prism: ['arcane/portal', 'scifi/teleporter-pad', 'arcane/blink-in', 'arcane/blink-out'],
};

const TD_OVERHEAT_FX_MAP: Record<string, readonly string[]> = {
  phoenix: ['fire/fire-tornado', 'fire/flame-pillar', 'holy/feather-burst'],
  vortex: ['water/whirlpool', 'nature/tornado', 'ice/blizzard-vortex'],
  cyclone: ['nature/leaf-storm', 'weather/storm', 'melee/spin-slash'],
  hex_lattice: ['arcane/rune-circle', 'shadow/hex-sigil', 'scifi/laser-grid'],
  target_lock: ['scifi/scanner', 'impacts/crit-hit', 'ui/exclamation'],
  solar_flare: ['holy/sunburst', 'fire/fire-ring', 'fire/meteor'],
  radar_sweep: ['scifi/scanner', 'scifi/force-field', 'scifi/hologram'],
  emp_ring: ['scifi/emp-blast', 'lightning/thunderclap', 'impacts/impact-frame'],
  supernova_nova: ['explosions/nuke', 'explosions/plasma-explosion', 'fire/fire-ring'],
  chrono_collapse: ['arcane/time-stop', 'arcane/magic-circle-cast', 'transitions/diamond-wipe'],
  void_cataclysm: ['shadow/black-hole', 'shadow/dark-explosion', 'shadow/grasping-hands'],
  quantum_singularity: ['shadow/void-orb', 'explosions/implosion', 'scifi/warp-in'],
  prism_web: ['arcane/arcane-beam', 'lightning/chain-lightning', 'arcane/star-fall'],
  doomsday_blast: ['explosions/big-explosion', 'moves/meteor-call', 'nature/quake'],
  aurora_storm: ['weather/aurora', 'lightning/lightning-strike', 'weather/shooting-stars'],
  solar_bounty: ['pickups/loot-beam', 'pickups/coin-spin', 'ui/coin-collect'],
  paradox_rift: ['arcane/portal', 'transitions/glitch-wipe', 'shadow/shadow-tendrils'],
  nebula_swarm: ['arcane/arcane-missiles', 'critters/wisp', 'pickups/power-star'],
  aegis_nova: ['holy/divine-shield', 'holy/holy-pillar', 'holy/heal-aoe'],
  phase2_surge: ['status/rage', 'lightning/charge-up', 'fire/spirit-flame'],
  thunder_matrix: ['lightning/tesla-coil', 'lightning/ball-lightning', 'lightning/thunderclap'],
  overdrive_apex: ['moves/sword-combo', 'explosions/firework-burst', 'ui/level-up'],
};

const TD_MILESTONE_FX_MAP: Record<string, readonly string[]> = {
  build: ['spawn/summon-rise', 'impacts/heavy-landing', 'arcane/rune-circle'],
  upgrade: ['ui/level-up', 'pickups/power-star', 'holy/blessing'],
  sell: ['spawn/coin-drop', 'pickups/coin-spin', 'spawn/poof'],
  wave_start: ['spawn/spawn-portal', 'arcane/portal', 'ui/countdown'],
  wave_clear: ['ui/quest-complete', 'ui/confetti', 'explosions/firework-rocket'],
  boss_spawn: ['shadow/eclipse', 'lightning/lightning-strike', 'shadow/necro-skulls'],
  fortress_hit: ['impacts/ground-slam', 'ui/heart-lost', 'explosions/smoke-bomb'],
  victory: ['ui/achievement', 'ui/confetti', 'explosions/firework-burst', 'holy/resurrection'],
  enemy_death_normal: ['spawn/poof', 'spawn/disintegrate', 'spawn/shatter-death', 'spawn/soul-rise', 'pickups/xp-orb'],
  enemy_death_heavy: ['explosions/small-explosion', 'spawn/dissolve-burn', 'explosions/grenade', 'pickups/gem-spin'],
  enemy_death_boss: ['explosions/big-explosion', 'explosions/firework-burst', 'pickups/chest-open'],
  enemy_hit_frost: ['ice/ice-crystal', 'ice/snowflake-burst', 'water/splash'],
  enemy_hit_poison: ['nature/acid-splash', 'nature/poison-cloud', 'nature/spore-burst', 'status/poisoned'],
  enemy_hit_fire: ['fire/candle', 'fire/torch', 'explosions/smoke-bomb'],
  enemy_hit_electric: ['lightning/zap-hit', 'lightning/spark-arc', 'impacts/hit-flash'],
  enemy_hit_physical: ['impacts/hit-spark', 'impacts/hit-flash', 'melee/thrust'],
};

export function pickTdTowerFx(
  gunType: string,
  seed: number,
  preset: PixelFxPackPreset = 'all'
): string {
  if (preset === 'elemental') {
    const elPool = [
      'fire/fireball',
      'fire/flame-pillar',
      'ice/frost-nova',
      'ice/ice-spikes',
      'water/water-jet',
      'water/geyser',
      'lightning/lightning-strike',
      'nature/earth-spike',
      'nature/acid-splash',
    ];
    return pickFromList(elPool, seed);
  }
  if (preset === 'combat') {
    const combatPool = [
      'melee/sword-slash',
      'melee/heavy-cleave',
      'melee/spin-slash',
      'explosions/small-explosion',
      'explosions/grenade',
      'impacts/crit-hit',
      'projectiles/muzzle-shotgun',
      'moves/dash-strike',
    ];
    return pickFromList(combatPool, seed);
  }
  if (preset === 'arcane_holy') {
    const arcPool = [
      'arcane/arcane-orb',
      'arcane/mana-burst',
      'arcane/star-fall',
      'holy/holy-pillar',
      'holy/smite',
      'holy/sunburst',
      'shadow/hex-sigil',
    ];
    return pickFromList(arcPool, seed);
  }
  if (preset === 'scifi_void') {
    const sciPool = [
      'scifi/emp-blast',
      'scifi/laser-grid',
      'scifi/energy-core',
      'shadow/black-hole',
      'shadow/void-orb',
      'explosions/plasma-explosion',
    ];
    return pickFromList(sciPool, seed);
  }
  const pool = TD_TOWER_FX_BY_GUN[gunType] ?? TD_TOWER_FX_BY_GUN.gatling;
  return pickFromList(pool, seed);
}

export function pickTdOverheatFx(kind: string, seed: number): string {
  const pool = TD_OVERHEAT_FX_MAP[kind] ?? TD_OVERHEAT_FX_MAP.supernova_nova;
  return pickFromList(pool, seed);
}

export function pickTdMilestoneFx(
  event: keyof typeof TD_MILESTONE_FX_MAP,
  seed: number
): string {
  const pool = TD_MILESTONE_FX_MAP[event] ?? TD_MILESTONE_FX_MAP.enemy_death_normal;
  return pickFromList(pool, seed);
}

// =====================================================================
// Chess & Xiangqi Event FX Mappings
// =====================================================================

export type BoardFxEventKind =
  | 'move'
  | 'castle'
  | 'capture_light'
  | 'capture_medium'
  | 'capture_heavy'
  | 'check'
  | 'promotion'
  | 'victory'
  | 'draw';

const BOARD_FX_POOLS: Record<BoardFxEventKind, Record<PixelFxPackPreset, readonly string[]>> = {
  move: {
    all: ['impacts/heavy-landing', 'water/ripples', 'arcane/blink-in', 'spawn/poof', 'weather/cherry-blossoms'],
    elemental: ['water/ripples', 'nature/leaf-storm', 'ice/snowflake-burst', 'fire/candle'],
    combat: ['impacts/heavy-landing', 'melee/thrust', 'impacts/parry'],
    arcane_holy: ['arcane/blink-in', 'holy/feather-burst', 'arcane/rune-circle'],
    scifi_void: ['scifi/warp-in', 'scifi/teleporter-pad', 'scifi/glitch'],
  },
  castle: {
    all: ['holy/divine-shield', 'arcane/rune-circle', 'impacts/shield-block', 'scifi/force-field'],
    elemental: ['nature/earth-spike', 'ice/freeze', 'water/water-orb'],
    combat: ['impacts/shield-block', 'impacts/parry', 'moves/ground-pound'],
    arcane_holy: ['holy/divine-shield', 'arcane/magic-circle-cast', 'holy/halo'],
    scifi_void: ['scifi/force-field', 'scifi/warp-out', 'scifi/energy-core'],
  },
  capture_light: {
    all: ['melee/sword-slash', 'impacts/hit-spark', 'melee/dagger-flurry', 'impacts/hit-flash', 'spawn/shatter-death'],
    elemental: ['fire/fireball', 'ice/ice-shatter', 'lightning/zap-hit', 'water/splash'],
    combat: ['melee/sword-slash', 'melee/dagger-flurry', 'impacts/hit-spark'],
    arcane_holy: ['arcane/mana-burst', 'holy/smite', 'shadow/dark-explosion'],
    scifi_void: ['projectiles/plasma-shot', 'scifi/glitch', 'impacts/bullet-impact'],
  },
  capture_medium: {
    all: ['melee/double-slash', 'melee/spear-sweep', 'explosions/small-explosion', 'impacts/crit-hit', 'lightning/spark-arc'],
    elemental: ['fire/fire-ring', 'ice/ice-spikes', 'lightning/chain-lightning', 'nature/thorns'],
    combat: ['melee/double-slash', 'melee/hammer-smash', 'explosions/small-explosion'],
    arcane_holy: ['arcane/arcane-orb', 'holy/sunburst', 'shadow/void-orb'],
    scifi_void: ['explosions/plasma-explosion', 'scifi/emp-blast', 'projectiles/laser-bolt'],
  },
  capture_heavy: {
    all: ['melee/heavy-cleave', 'explosions/cartoon-pow', 'explosions/big-explosion', 'moves/dash-strike', 'melee/scythe-reap'],
    elemental: ['fire/flame-pillar', 'ice/frost-nova', 'lightning/lightning-strike', 'nature/quake'],
    combat: ['melee/heavy-cleave', 'explosions/big-explosion', 'moves/sword-combo'],
    arcane_holy: ['arcane/star-fall', 'holy/holy-pillar', 'shadow/black-hole'],
    scifi_void: ['explosions/nuke', 'shadow/dark-explosion', 'scifi/warp-in'],
  },
  check: {
    all: ['holy/holy-pillar', 'lightning/lightning-strike', 'ui/exclamation', 'status/rage', 'shadow/curse'],
    elemental: ['lightning/lightning-strike', 'fire/fire-tornado', 'ice/blizzard-vortex'],
    combat: ['impacts/ground-slam', 'moves/earth-stomp', 'status/rage'],
    arcane_holy: ['holy/holy-pillar', 'shadow/curse', 'arcane/time-stop'],
    scifi_void: ['scifi/scanner', 'scifi/emp-blast', 'shadow/eclipse'],
  },
  promotion: {
    all: ['ui/level-up', 'pickups/power-star', 'holy/divine-shield', 'holy/blessing'],
    elemental: ['fire/spirit-flame', 'weather/aurora', 'nature/healing-bloom'],
    combat: ['ui/level-up', 'pickups/power-star', 'melee/uppercut'],
    arcane_holy: ['holy/blessing', 'holy/resurrection', 'arcane/spell-charge'],
    scifi_void: ['scifi/energy-core', 'scifi/hologram', 'pickups/power-star'],
  },
  victory: {
    all: ['ui/confetti', 'explosions/firework-burst', 'ui/achievement', 'holy/sunburst'],
    elemental: ['explosions/firework-burst', 'weather/shooting-stars', 'weather/aurora'],
    combat: ['ui/confetti', 'ui/achievement', 'explosions/firework-rocket'],
    arcane_holy: ['holy/sunburst', 'holy/resurrection', 'ui/confetti'],
    scifi_void: ['explosions/firework-burst', 'scifi/warp-out', 'ui/achievement'],
  },
  draw: {
    all: ['weather/cherry-blossoms', 'holy/heal-aoe', 'water/fountain', 'weather/fireflies'],
    elemental: ['weather/cherry-blossoms', 'water/fountain', 'weather/fireflies'],
    combat: ['impacts/parry', 'water/ripples', 'weather/clouds'],
    arcane_holy: ['holy/heal-aoe', 'holy/halo', 'arcane/star-fall'],
    scifi_void: ['scifi/hologram', 'weather/aurora', 'water/ripples'],
  },
};

export function pickBoardPixelFx(
  kind: BoardFxEventKind,
  seed: number,
  preset: PixelFxPackPreset = 'all'
): string {
  const pool = BOARD_FX_POOLS[kind]?.[preset] ?? BOARD_FX_POOLS.move.all;
  return pickFromList(pool, seed);
}
