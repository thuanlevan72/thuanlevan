import {
  applyDamageToEnemy,
  applyEnemyCrowdControl,
  applyStaticChargeStack,
  buildWaveSpawns,
  computeElectricWetSynergy,
  computeTeamSupportBuffAtTile,
  computeWaveClearBonus,
  createEnemyForWave,
  DifficultyId,
  GameModeId,
  getEffectiveMapSetup,
  getGunCatalogItem,
  getGunCombatProfile,
  getGunUpgradeCost,
  getPowerPadBuffAtTile,
  getTileKind,
  gridToWorldCenter,
  GunType,
  MAX_GUN_LEVEL,
  OVERDRIVE_CONFIG,
  PlacedGun,
  PRISM_MAPS,
  stepEnemies,
  TdEnemy,
  TdMapDef,
  TILE_SIZE,
} from './prismTdEngine';

export interface WaveBalanceMetrics {
  readonly wave: number;
  readonly enemyCount: number;
  readonly bossCount: number;
  readonly avgRegularKillTrackPct: number;
  readonly minRegularKillTrackPct: number;
  readonly maxRegularKillTrackPct: number;
  readonly avgBossKillTrackPct: number | null;
  readonly avgRegularTtkSec: number;
  readonly avgBossTtkSec: number | null;
  readonly leaks: number;
  readonly coreHpRemaining: number;
  readonly energyEarned: number;
  readonly avgTowerLevel: number;
  readonly placedCount: number;
}

export interface HeadlessSimOptions {
  readonly mapId?: string;
  readonly waves?: number;
  readonly difficulty?: DifficultyId;
  readonly mode?: GameModeId;
  readonly baselineDeck?: readonly GunType[];
}

export interface HeadlessSimResult {
  readonly mapId: string;
  readonly wavesSimulated: number;
  readonly finalCoreHp: number;
  readonly totalLeaks: number;
  readonly survivedAllWaves: boolean;
  readonly waveMetrics: readonly WaveBalanceMetrics[];
  readonly avgRegularTrackPctAcrossRun: number;
  readonly avgBossTrackPctAcrossRun: number | null;
}

export function computeMapTotalPathLengthPx(map: TdMapDef): number {
  let len = 0;
  for (let i = 0; i < map.path.length - 1; i++) {
    const a = gridToWorldCenter(map.path[i].col, map.path[i].row);
    const b = gridToWorldCenter(map.path[i + 1].col, map.path[i + 1].row);
    len += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return Math.max(TILE_SIZE, len);
}

interface CandidateSlot {
  col: number;
  row: number;
  x: number;
  y: number;
  isPowerPad: boolean;
  midCoverageScore: number;
  avgTrackProgress: number;
}

function samplePathPoints(map: TdMapDef): { x: number; y: number; progress: number }[] {
  const totalLen = computeMapTotalPathLengthPx(map);
  const pts: { x: number; y: number; progress: number }[] = [];
  let accum = 0;
  for (let i = 0; i < map.path.length - 1; i++) {
    const a = gridToWorldCenter(map.path[i].col, map.path[i].row);
    const b = gridToWorldCenter(map.path[i + 1].col, map.path[i + 1].row);
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    const steps = Math.max(2, Math.ceil(segLen / 18));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      pts.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        progress: (accum + segLen * t) / totalLen,
      });
    }
    accum += segLen;
  }
  return pts;
}

function selectBaselineSlots(map: TdMapDef, countNeeded: number): CandidateSlot[] {
  const samples = samplePathPoints(map);
  const candidates: CandidateSlot[] = [];

  for (let r = 0; r < map.rows; r++) {
    for (let c = 0; c < map.cols; c++) {
      if (getTileKind(map, c, r) !== 'empty') continue;
      const pt = gridToWorldCenter(c, r);
      const pad = getPowerPadBuffAtTile(map, c, r);
      let midHits = 0;
      let weightedProg = 0;
      let earlyOverlap = 0;
      for (const sp of samples) {
        const d = Math.hypot(sp.x - pt.x, sp.y - pt.y);
        if (d <= TILE_SIZE * 2.5) {
          if (sp.progress < 0.28) earlyOverlap += 1;
          const zoneWeight = sp.progress >= 0.36 && sp.progress <= 0.88 ? 2.0 : 0.08;
          midHits += zoneWeight;
          weightedProg += sp.progress * zoneWeight;
        }
      }
      if (midHits <= 0) continue;
      const entrancePenalty = earlyOverlap > 0 ? earlyOverlap * 2.4 : 0;
      candidates.push({
        col: c,
        row: r,
        x: pt.x,
        y: pt.y,
        isPowerPad: pad !== null,
        midCoverageScore: midHits - entrancePenalty + (pad ? 16 : 0),
        avgTrackProgress: weightedProg / midHits,
      });
    }
  }

  candidates.sort((a, b) => b.midCoverageScore - a.midCoverageScore);
  // Greedily pick spread-out mid/back slots so 8 towers cover 35%-85% rather than piling onto one bend
  const chosen: CandidateSlot[] = [];
  const remaining = [...candidates];
  while (chosen.length < countNeeded && remaining.length > 0) {
    let bestIdx = 0;
    let bestScore = -Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const cand = remaining[i];
      const tooClose = chosen.some((ch) => Math.hypot(ch.col - cand.col, ch.row - cand.row) <= 1.25);
      const spreadBonus = tooClose ? -8 : 0;
      const score = cand.midCoverageScore + spreadBonus;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    chosen.push(remaining.splice(bestIdx, 1)[0]);
  }
  return chosen;
}

const DEFAULT_BASELINE_DECK: readonly GunType[] = [
  // 6 DPS towers + 2 Support/CC towers
  'gatling',
  'shotgun',
  'tesla',
  'cryo',
  'beacon',
  'railgun',
  'missile',
  'astral_ark',
];

/**
 * Runs a pure headless 50-wave balance simulation at 100x-500x speed using a standard
 * 8-tower Baseline Formation (6 DPS + 2 Support/CC) upgraded via real earned energy.
 */
export function runHeadlessBalanceSimulation(
  opts: HeadlessSimOptions = {}
): HeadlessSimResult {
  const map = PRISM_MAPS.find((m) => m.id === (opts.mapId ?? 'sector-01')) ?? PRISM_MAPS[0];
  const totalWaves = opts.waves ?? 50;
  const difficulty: DifficultyId = opts.difficulty ?? 'normal';
  const mode: GameModeId = opts.mode ?? 'campaign';
  const deck = opts.baselineDeck ?? DEFAULT_BASELINE_DECK;

  const setup = getEffectiveMapSetup(map, difficulty, mode);
  let energy = setup.startEnergy;
  let coreHp = Math.max(setup.startCoreHp, 25);
  const totalPathPx = computeMapTotalPathLengthPx(map);

  // Pick optimal mid/back-map slots (Power Pads prioritized for high-tier DPS)
  const slots = selectBaselineSlots(map, deck.length);
  const padSlots = slots.filter((s) => s.isPowerPad);
  const normalSlots = slots.filter((s) => !s.isPowerPad);
  const orderedSlots: CandidateSlot[] = [];
  let padIdx = 0;
  let normIdx = 0;
  for (const gunType of deck) {
    const isSup = gunType === 'beacon' || gunType === 'cryo' || gunType === 'radar' || gunType === 'quantum_prism';
    if (!isSup && padIdx < padSlots.length) {
      orderedSlots.push(padSlots[padIdx++]);
    } else if (normIdx < normalSlots.length) {
      orderedSlots.push(normalSlots[normIdx++]);
    } else if (padIdx < padSlots.length) {
      orderedSlots.push(padSlots[padIdx++]);
    }
  }

  const guns: PlacedGun[] = [];
  let nextSlotIdx = 0;

  const tryInvestEnergy = () => {
    let progressed = true;
    while (progressed) {
      progressed = false;
      // Phase 1: deploy initial baseline towers up to 8 towers (6 DPS + 2 Support)
      if (nextSlotIdx < orderedSlots.length && nextSlotIdx < deck.length) {
        const tType = deck[nextSlotIdx];
        const cost = getGunCatalogItem(tType).cost;
        if (energy >= cost) {
          const sl = orderedSlots[nextSlotIdx];
          guns.push({
            id: `sim-g-${nextSlotIdx}`,
            col: sl.col,
            row: sl.row,
            type: tType,
            level: 1,
            variant: nextSlotIdx % 2 === 0 ? 'alpha' : 'omega',
            priority: tType === 'railgun' || tType === 'hyperion' ? 'strongest' : 'first',
            chargeTimer: 0,
            aimAngle: 0,
            recoil: 0,
            totalDamageDealt: 0,
            kills: 0,
          });
          energy -= cost;
          nextSlotIdx++;
          progressed = true;
          continue;
        }
        // Only hold cash for an expensive mid/late tower if we already have >= 3 towers
        if (guns.length >= 3 && cost >= 450 && energy < cost) {
          // Allow upgrading existing Lv1->Lv2 cheap towers first if stuck
          const cheapUp = guns
            .filter((g) => g.level < 3)
            .map((g) => ({ gun: g, upCost: getGunUpgradeCost(g.type, g.level) ?? 999999 }))
            .sort((a, b) => a.upCost - b.upCost)[0];
          if (cheapUp && cheapUp.upCost <= energy && cheapUp.upCost <= 240) {
            energy -= cheapUp.upCost;
            cheapUp.gun.level += 1;
            progressed = true;
            continue;
          }
          break;
        }
      }

      // Phase 2: upgrade lowest-cost carry DPS (or support up to Lv5) selectively
      if (nextSlotIdx >= Math.min(orderedSlots.length, deck.length) || guns.length >= 4) {
        const upgradeChoices = guns
          .filter((g) => g.level < MAX_GUN_LEVEL)
          .map((g) => {
            const upCost = getGunUpgradeCost(g.type, g.level);
            if (!upCost) return null;
            const isSup = g.type === 'beacon' || g.type === 'cryo' || g.type === 'radar';
            // Keep supports at reasonable level vs DPS carries
            const weight = isSup && g.level >= 4 ? upCost * 2.2 : upCost;
            return { gun: g, upCost, weight };
          })
          .filter((x): x is { gun: PlacedGun; upCost: number; weight: number } => x !== null)
          .sort((a, b) => a.weight - b.weight);

        if (upgradeChoices.length > 0 && energy >= upgradeChoices[0].upCost) {
          // If still missing late towers in deck, save if close (>60% cost)
          if (nextSlotIdx < orderedSlots.length && nextSlotIdx < deck.length) {
            const nextCost = getGunCatalogItem(deck[nextSlotIdx]).cost;
            if (energy >= nextCost * 0.6) break;
          }
          energy -= upgradeChoices[0].upCost;
          upgradeChoices[0].gun.level += 1;
          progressed = true;
        }
      }
    }
  };

  let nextEnemyId = 1;
  let overdriveCharge = 0;
  let overdriveTimer = 0;
  const dt = 0.05;
  const waveMetrics: WaveBalanceMetrics[] = [];
  let totalLeaks = 0;

  for (let wave = 1; wave <= totalWaves; wave++) {
    tryInvestEnergy();

    const spawnPlan = buildWaveSpawns(wave, totalWaves, difficulty, mode);
    let spawnCursor = 0;
    let waveElapsed = 0;
    let waveEnergyEarned = 0;
    let waveLeaks = 0;

    const activeEnemies: TdEnemy[] = [];
    const spawnTimeById = new Map<number, number>();
    const regTrackPcts: number[] = [];
    const regTtks: number[] = [];
    const bossTrackPcts: number[] = [];
    const bossTtks: number[] = [];

    const recordDeath = (en: TdEnemy, killTime: number) => {
      const pct = Math.min(1, (en.distanceTraveledPx ?? 0) / totalPathPx);
      const ttk = Math.max(0.05, killTime - (spawnTimeById.get(en.id) ?? killTime));
      if (en.kind === 'boss' || en.kind === 'super_boss') {
        bossTrackPcts.push(pct);
        bossTtks.push(ttk);
      } else {
        regTrackPcts.push(pct);
        regTtks.push(ttk);
      }
    };

    // Guard cap so pathological stall never hangs
    let safetyTicks = 0;
    while ((spawnCursor < spawnPlan.length || activeEnemies.length > 0) && safetyTicks < 6000) {
      safetyTicks++;
      waveElapsed += dt;

      while (spawnCursor < spawnPlan.length && spawnPlan[spawnCursor].delaySec <= waveElapsed) {
        const sp = spawnPlan[spawnCursor++];
        const en = createEnemyForWave(
          nextEnemyId++,
          sp.kind,
          wave,
          map,
          sp.isElite,
          difficulty,
          mode,
          totalWaves
        );
        spawnTimeById.set(en.id, waveElapsed);
        activeEnemies.push(en);
      }

      if (overdriveTimer > 0) {
        overdriveTimer = Math.max(0, overdriveTimer - dt);
      } else if (activeEnemies.length > 0) {
        overdriveCharge = Math.min(100, overdriveCharge + OVERDRIVE_CONFIG.chargePerSec * dt);
        if (
          overdriveCharge >= 100 &&
          (activeEnemies.some((e) => e.kind === 'boss' || e.kind === 'super_boss') || activeEnemies.length >= 6)
        ) {
          overdriveCharge = 0;
          overdriveTimer = OVERDRIVE_CONFIG.durationSec;
        }
      }

      const odActive = overdriveTimer > 0;
      const odAttackDmg = odActive ? OVERDRIVE_CONFIG.damageMult : 1;
      const odAttackSpd = odActive ? OVERDRIVE_CONFIG.speedMult : 1;
      const odSupport = odActive ? OVERDRIVE_CONFIG.supportAuraMult : 1;
      const odSkill = odActive ? OVERDRIVE_CONFIG.skillPowerMult : 1;

      // Step towers
      for (const g of guns) {
        const variant = g.variant ?? 'alpha';
        const prof = getGunCombatProfile(g.type, g.level, variant);
        const buff = computeTeamSupportBuffAtTile(guns, g.col, g.row, odSupport, map);
        const gPt = gridToWorldCenter(g.col, g.row);
        const rangePx = prof.rangePx + buff.rangeBonusTiles * TILE_SIZE;

        g.chargeTimer -= dt * odAttackSpd;
        if (g.chargeTimer > 0) continue;

        const inRange = activeEnemies.filter(
          (e) => e.hp > 0 && e.koTimer <= 0 && Math.hypot(e.x - gPt.x, e.y - gPt.y) <= rangePx
        );
        if (inRange.length === 0) continue;

        g.chargeTimer = prof.cooldownSec;

        if (g.type === 'beacon' || g.type === 'radar' || g.type === 'quantum_prism') {
          if (g.type === 'radar') {
            for (const e of inRange.slice(0, g.level >= 5 ? 3 : 2)) {
              e.markedTimer = Math.max(e.markedTimer, 2.2);
              e.markedBonus = Math.max(e.markedBonus, prof.brittleBonus);
            }
          } else if (g.type === 'quantum_prism') {
            for (const e of inRange.slice(0, prof.chainCount)) {
              applyEnemyCrowdControl(e, 'silence', 1.2 * odSkill);
            }
          }
          continue;
        }

        if (g.type === 'cryo') {
          for (const e of inRange) {
            e.slowTimer = Math.max(e.slowTimer, 2.1);
            e.slowFactor = Math.min(e.slowFactor, 1 - prof.slowPct);
            e.brittleBonus = Math.max(e.brittleBonus, prof.brittleBonus);
            e.wetTimer = Math.max(e.wetTimer, 1.5);
          }
          continue;
        }

        // Attack & Electric targeting
        inRange.sort((a, b) =>
          g.priority === 'strongest'
            ? b.hp + b.shield - (a.hp + a.shield)
            : (b.distanceTraveledPx ?? 0) - (a.distanceTraveledPx ?? 0)
        );
        const primary = inRange[0];
        const critHit = buff.critChance > 0 && ((safetyTicks + g.col) % 100) / 100 < buff.critChance;
        const hitMult = buff.damageMult * odAttackDmg * (critHit ? buff.critMult : 1);
        const armorPierce = Math.min(1, prof.armorPierce + buff.armorPierceBonus);
        const shieldMult = prof.shieldMult + buff.shieldMultBonus;

        // Overheat burst modeling (triggers when heat reaches 100)
        const catMeta = getGunCatalogItem(g.type);
        const curHeat = (g.heat ?? 0) + catMeta.overheatSkill.heatPerShot;
        let overheatBurstMult = 1;
        if (curHeat >= 100) {
          g.heat = 0;
          overheatBurstMult = 2.4 * odSkill;
        } else {
          g.heat = curHeat;
        }

        // Approximate multi-projectile / splash impact per gun archetype cleanly
        let perShotDmg = prof.damage * hitMult * overheatBurstMult;
        if (g.type === 'shotgun') {
          perShotDmg *= Math.min(5.2, prof.projectilesPerShot * 0.56);
        } else if (g.type === 'gatling' || g.type === 'missile') {
          perShotDmg *= 1 + (prof.projectilesPerShot - 1) * 0.35 + buff.bonusMultishot * 0.25;
        } else if (g.type === 'hyperion') {
          perShotDmg *= prof.projectilesPerShot >= 2 ? 1.55 : 1.15;
        } else if (g.type === 'tesla' || g.type === 'tempest' || g.type === 'aurora_spire' || g.type === 'thunder_loom') {
          const wet = computeElectricWetSynergy(primary, g.level);
          perShotDmg *= wet.damageMult;
          const stack = applyStaticChargeStack(primary, 1);
          if (stack.triggeredShortCircuit) {
            const burst = Math.round(perShotDmg * 2.25 * odSkill);
            const scRes = applyDamageToEnemy(primary, burst, { armorPierce: 1, shieldMult: shieldMult + 0.5 });
            if (scRes.killed) {
              energy += primary.reward;
              waveEnergyEarned += primary.reward;
              recordDeath(primary, waveElapsed);
            }
          }
        }

        // Direct hit
        if (primary.hp > 0 && primary.koTimer <= 0) {
          const res = applyDamageToEnemy(primary, perShotDmg, { armorPierce, shieldMult });
          if (res.killed) {
            energy += primary.reward + buff.energyHarvestBonus;
            waveEnergyEarned += primary.reward + buff.energyHarvestBonus;
            recordDeath(primary, waveElapsed);
            if (primary.kind === 'splitter') {
              for (let s = 0; s < 2; s++) {
                const mini = createEnemyForWave(
                  nextEnemyId++,
                  'scout',
                  wave,
                  map,
                  false,
                  difficulty,
                  mode,
                  totalWaves
                );
                mini.hp = Math.max(24, Math.round(primary.maxHp * 0.36));
                mini.maxHp = mini.hp;
                mini.shield = 0;
                mini.maxShield = 0;
                mini.x = primary.x + (s === 0 ? -7 : 7);
                mini.y = primary.y;
                mini.waypointIndex = primary.waypointIndex;
                mini.distanceTraveledPx = primary.distanceTraveledPx;
                mini.spawnProtectTimer = 0;
                mini.speed = Math.round(primary.speed * 1.18);
                spawnTimeById.set(mini.id, waveElapsed);
                activeEnemies.push(mini);
              }
            }
          }
        }

        // Splash / Chain cleave
        if (prof.splashRadius > 0 || prof.chainCount > 1) {
          const splashTargets = activeEnemies.filter(
            (e) =>
              e.id !== primary.id &&
              e.hp > 0 &&
              e.koTimer <= 0 &&
              Math.hypot(e.x - primary.x, e.y - primary.y) <= Math.max(prof.splashRadius, 85)
          );
          const cap = Math.max(1, prof.chainCount > 1 ? prof.chainCount - 1 : 3);
          for (const alt of splashTargets.slice(0, cap)) {
            const splashRatio = prof.splashRadius > 0 ? 0.65 : 0.58;
            const res = applyDamageToEnemy(alt, perShotDmg * splashRatio, { armorPierce, shieldMult });
            if (res.killed) {
              energy += alt.reward;
              waveEnergyEarned += alt.reward;
              recordDeath(alt, waveElapsed);
            }
          }
        }
      }

      // Step enemy movement & abilities
      const prevHpSnapshot = new Set(activeEnemies.filter((e) => e.hp > 0 && e.koTimer <= 0).map((e) => e.id));
      const stepRes = stepEnemies(activeEnemies, map, dt);
      if (stepRes.coreDamageTaken > 0) {
        coreHp = Math.max(0, coreHp - stepRes.coreDamageTaken);
        waveLeaks += stepRes.coreDamageTaken;
        totalLeaks += stepRes.coreDamageTaken;
      }
      if (stepRes.outcome.energyGained > 0) {
        energy += stepRes.outcome.energyGained;
        waveEnergyEarned += stepRes.outcome.energyGained;
      }
      for (const sr of stepRes.outcome.spawnRequests) {
        const mini = createEnemyForWave(nextEnemyId++, sr.kind, wave, map, false, difficulty, mode, totalWaves);
        mini.hp = sr.baseHp;
        mini.maxHp = sr.baseHp;
        mini.shield = 0;
        mini.maxShield = 0;
        mini.x = sr.x;
        mini.y = sr.y;
        mini.heading = sr.heading;
        mini.waypointIndex = sr.waypointIndex;
        mini.speed = sr.speed;
        mini.spawnProtectTimer = 0;
        let estDist = 0;
        for (let k = 0; k < Math.max(0, sr.waypointIndex - 1); k++) {
          const pA = gridToWorldCenter(map.path[k].col, map.path[k].row);
          const pB = gridToWorldCenter(map.path[k + 1].col, map.path[k + 1].row);
          estDist += Math.hypot(pB.x - pA.x, pB.y - pA.y);
        }
        if (sr.waypointIndex > 0 && sr.waypointIndex < map.path.length) {
          const prevWp = gridToWorldCenter(map.path[sr.waypointIndex - 1].col, map.path[sr.waypointIndex - 1].row);
          estDist += Math.hypot(sr.x - prevWp.x, sr.y - prevWp.y);
        }
        mini.distanceTraveledPx = Math.max(TILE_SIZE * 2.5, estDist);
        spawnTimeById.set(mini.id, waveElapsed);
        activeEnemies.push(mini);
      }

      for (let i = activeEnemies.length - 1; i >= 0; i--) {
        const e = activeEnemies[i];
        if (e.hp <= 0 && prevHpSnapshot.has(e.id) && e.koTimer > 0) {
          // Killed by burn DoT inside stepEnemies
          recordDeath(e, waveElapsed);
        }
        if (e.hp <= 0 && e.koTimer <= 0) {
          activeEnemies.splice(i, 1);
        }
      }

      if (coreHp <= 0) break;
    }

    const waveClear = computeWaveClearBonus(wave, difficulty, mode);
    energy += waveClear;
    waveEnergyEarned += waveClear;

    const avgRegTrack =
      regTrackPcts.length > 0 ? regTrackPcts.reduce((a, b) => a + b, 0) / regTrackPcts.length : 0;
    const minRegTrack = regTrackPcts.length > 0 ? Math.min(...regTrackPcts) : 0;
    const maxRegTrack = regTrackPcts.length > 0 ? Math.max(...regTrackPcts) : 0;
    const avgBossTrack =
      bossTrackPcts.length > 0 ? bossTrackPcts.reduce((a, b) => a + b, 0) / bossTrackPcts.length : null;
    const avgRegTtk = regTtks.length > 0 ? regTtks.reduce((a, b) => a + b, 0) / regTtks.length : 0;
    const avgBossTtk = bossTtks.length > 0 ? bossTtks.reduce((a, b) => a + b, 0) / bossTtks.length : null;
    const avgLv =
      guns.length > 0 ? Number((guns.reduce((s, g) => s + g.level, 0) / guns.length).toFixed(2)) : 0;

    waveMetrics.push({
      wave,
      enemyCount: spawnPlan.length,
      bossCount: spawnPlan.filter((s) => s.kind === 'boss' || s.kind === 'super_boss').length,
      avgRegularKillTrackPct: Number(avgRegTrack.toFixed(3)),
      minRegularKillTrackPct: Number(minRegTrack.toFixed(3)),
      maxRegularKillTrackPct: Number(maxRegTrack.toFixed(3)),
      avgBossKillTrackPct: avgBossTrack !== null ? Number(avgBossTrack.toFixed(3)) : null,
      avgRegularTtkSec: Number(avgRegTtk.toFixed(2)),
      avgBossTtkSec: avgBossTtk !== null ? Number(avgBossTtk.toFixed(2)) : null,
      leaks: waveLeaks,
      coreHpRemaining: coreHp,
      energyEarned: waveEnergyEarned,
      avgTowerLevel: avgLv,
      placedCount: guns.length,
    });

    if (coreHp <= 0) break;
  }

  const allReg = waveMetrics.map((m) => m.avgRegularKillTrackPct).filter((v) => v > 0);
  const allBoss = waveMetrics.map((m) => m.avgBossKillTrackPct).filter((v): v is number => v !== null);

  return {
    mapId: map.id,
    wavesSimulated: waveMetrics.length,
    finalCoreHp: coreHp,
    totalLeaks,
    survivedAllWaves: coreHp > 0 && waveMetrics.length === totalWaves,
    waveMetrics,
    avgRegularTrackPctAcrossRun:
      allReg.length > 0 ? Number((allReg.reduce((a, b) => a + b, 0) / allReg.length).toFixed(3)) : 0,
    avgBossTrackPctAcrossRun:
      allBoss.length > 0 ? Number((allBoss.reduce((a, b) => a + b, 0) / allBoss.length).toFixed(3)) : null,
  };
}
