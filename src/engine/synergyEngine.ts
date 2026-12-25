import {
  AUGMENT_BY_ID,
  CARRIAGE_BY_ID,
  LOCOMOTIVE_BY_ID,
  RELIC_BY_ID,
  TURRET_BY_ID,
} from '../data/catalog';
import {
  ALL_SYNERGY_TAGS,
  type ActiveRunState,
  type CarriageComputedStats,
  type ConvoySynergySnapshot,
  type LinkEvaluation,
  type SynergyTag,
} from '../data/types';

const SYNERGY_DESCRIPTIONS: Record<SynergyTag, [string, string, string]> = {
  'Steam-Chain': [
    '+20% coupled hose pressure flow',
    '+42% hose pressure & +15% turret fire rate',
    '+75% hose pressure & +32% turret fire rate',
  ],
  'Wind-Sail': [
    '+12 Convoy Speed & +8% flank evasion',
    '+24 Speed, +16% evasion & +12% reload',
    '+38 Speed, +26% evasion & +24% reload',
  ],
  'Sand-Armor': [
    '+10 Convoy Armor across all cars',
    '+22 Armor & +12% impact reduction',
    '+38 Armor & +24% impact reduction',
  ],
  Artillery: [
    '+16% roof turret shell damage',
    '+34% turret damage & +18% blast radius',
    '+58% turret damage & +35% blast radius',
  ],
  Condenser: [
    '+2.5 Water/s & +20% Cooling-Loop yield',
    '+5.5 Water/s & +45% Cooling-Loop yield',
    '+9.5 Water/s & +80% Cooling-Loop yield',
  ],
  'Ram-Momentum': [
    '+30% Lead Prow Ramming Impact',
    '+65% Ramming Impact & wider shockwave',
    '+115% Ramming Impact & armor shatter',
  ],
  'Salvage-Scrap': [
    '+20% Bazaar Trade Brass from wreckage',
    '+42% Trade Brass & +1.5 Hull/s repair',
    '+70% Trade Brass & +3.2 Hull/s repair',
  ],
};

function isHeatSourceRole(role: string): boolean {
  return role === 'boiler' || role === 'heat_vent' || role === 'booster';
}

/**
 * Computes full positional hose-coupling synergies across the linked Sandship Convoy.
 * Slot 0 represents the Lead Locomotive (implicit upstream pressure source),
 * followed by `run.carriages[0..N-1]` in vertical linked order.
 */
export function evaluateConvoySynergies(run: ActiveRunState): ConvoySynergySnapshot {
  const loco = LOCOMOTIVE_BY_ID[run.locomotiveId];
  const tagCounts: Record<SynergyTag, number> = {
    'Steam-Chain': 0,
    'Wind-Sail': 0,
    'Sand-Armor': 0,
    Artillery: 0,
    Condenser: 0,
    'Ram-Momentum': 0,
    'Salvage-Scrap': 0,
  };

  // Count tags from locomotive, carriages, turrets, augments, and relics
  for (const t of loco.primaryTags) tagCounts[t]++;
  for (const car of run.carriages) {
    const cDef = CARRIAGE_BY_ID[car.defId];
    if (cDef) {
      for (const t of cDef.tags) tagCounts[t]++;
    }
    if (car.turretId) {
      const tDef = TURRET_BY_ID[car.turretId];
      if (tDef) {
        for (const t of tDef.tags) tagCounts[t]++;
      }
    }
    for (const augId of car.augmentIds) {
      const aDef = AUGMENT_BY_ID[augId];
      if (aDef) {
        for (const t of aDef.tags) tagCounts[t]++;
      }
    }
  }
  for (const relId of run.relicIds) {
    const rDef = RELIC_BY_ID[relId];
    if (rDef) {
      for (const t of rDef.tags) tagCounts[t]++;
    }
  }

  // Evaluate tiered synergy bonuses (2 / 4 / 6)
  const activeSynergyTiers: ConvoySynergySnapshot['activeSynergyTiers'] = [];
  const tierFor = (tag: SynergyTag): 0 | 1 | 2 | 3 => {
    const c = tagCounts[tag];
    if (c >= 6) return 3;
    if (c >= 4) return 2;
    if (c >= 2) return 1;
    return 0;
  };
  for (const tag of ALL_SYNERGY_TAGS) {
    const tier = tierFor(tag);
    if (tier !== 0) {
      activeSynergyTiers.push({
        tag,
        count: tagCounts[tag],
        tier,
        summary: SYNERGY_DESCRIPTIONS[tag][tier - 1],
      });
    }
  }

  // Aggregate global augment & relic modifiers
  let augSteam = 0;
  let augWater = 0;
  let augFireRate = 0;
  let augDamage = 0;
  let augArmor = 0;
  let augSpeed = 0;
  let augRam = 0;
  let augSalvage = 0;
  let augCoolingEff = 0;

  for (const car of run.carriages) {
    for (const augId of car.augmentIds) {
      const a = AUGMENT_BY_ID[augId];
      if (!a) continue;
      if (a.statKey === 'steamFlow') augSteam += a.bonusValue;
      else if (a.statKey === 'waterFlow') augWater += a.bonusValue;
      else if (a.statKey === 'fireRate') augFireRate += a.bonusValue;
      else if (a.statKey === 'turretDamage') augDamage += a.bonusValue;
      else if (a.statKey === 'hullArmor') augArmor += a.bonusValue;
      else if (a.statKey === 'convoySpeed') augSpeed += a.bonusValue;
      else if (a.statKey === 'ramForce') augRam += a.bonusValue;
      else if (a.statKey === 'salvageYield') augSalvage += a.bonusValue;
      else if (a.statKey === 'coolingEfficiency') augCoolingEff += a.bonusValue;
    }
  }

  let relicLoopAmp = 0;
  let relicBrassMult = 0;
  let relicRamMult = 0;
  let relicEvasion = 0;
  let relicArmorBonus = 0;

  for (const relId of run.relicIds) {
    const r = RELIC_BY_ID[relId];
    if (!r) continue;
    if (r.passiveKey === 'loop_amplifier') relicLoopAmp += r.magnitude;
    if (r.passiveKey === 'brass_multiplier') relicBrassMult += r.magnitude;
    if (r.passiveKey === 'tread_momentum') relicRamMult += r.magnitude;
    if (r.passiveKey === 'sandstorm_shield') relicEvasion += r.magnitude;
    if (r.id === 'rel_22') relicArmorBonus += 6;
  }

  // Tag tier bonuses
  const steamTier = tierFor('Steam-Chain');
  const sailTier = tierFor('Wind-Sail');
  const armorTier = tierFor('Sand-Armor');
  const artTier = tierFor('Artillery');
  const condTier = tierFor('Condenser');
  const ramTier = tierFor('Ram-Momentum');
  const scrapTier = tierFor('Salvage-Scrap');

  const steamChainMult = 1 + [0, 0.2, 0.42, 0.75][steamTier];
  const globalFireRateBonus =
    augFireRate + [0, 0, 0.15, 0.32][steamTier] + [0, 0, 0.12, 0.24][sailTier];
  const globalDamageBonus =
    augDamage +
    [0, 0.16, 0.34, 0.58][artTier] +
    (loco.id === 'loco_siege' ? 0.25 : 0);
  const globalArmorBonus =
    augArmor + [0, 10, 22, 38][armorTier] + relicArmorBonus;
  const loopMultiplier =
    1 +
    augCoolingEff +
    relicLoopAmp +
    [0, 0.2, 0.45, 0.8][condTier] +
    (loco.id === 'loco_solar' ? 0.35 : 0);

  // Per-carriage positional link computation (scaled by Forge Mk I/II/III + Masterwork Weld Fusion!)
  const n = run.carriages.length;
  const carriageStats: CarriageComputedStats[] = run.carriages.map((car, idx) => {
    const def = CARRIAGE_BY_ID[car.defId];
    const mk = Math.max(1, car.upgradeLevel ?? 1);
    const weld = car.masterworkWelded ? 1.35 : 1.0;
    const mkScale = (mk === 3 ? 1.55 : mk === 2 ? 1.25 : 1.0) * weld;
    return {
      index: idx,
      fireRateMult:
        (1 + globalFireRateBonus + (def?.id === 'car_18' ? 0.25 : 0)) *
        (mk === 3 ? 1.24 : mk === 2 ? 1.12 : 1.0) *
        (car.masterworkWelded ? 1.25 : 1.0),
      damageMult: (1 + globalDamageBonus) * mkScale,
      armorTotal:
        Math.round((def?.armor ?? 8) * mkScale) +
        globalArmorBonus +
        (car.masterworkWelded ? 12 : 0),
      steamContribution: Math.round((def?.steamGen ?? 0) * mkScale) + (car.masterworkWelded ? 3 : 0),
      waterContribution: Math.round((def?.waterGen ?? 0) * mkScale),
      inCoolingLoop: false,
      isPressureBoosted: false,
      hoseCharge: car.masterworkWelded ? 0.85 : 0.4,
    };
  });

  // 1. Downstream Pressure Booster propagation:
  // Placing a Pressure Booster Car directly ahead of two Artillery Wagons doubles their salvo rate!
  for (let i = 0; i < n; i++) {
    const srcDef = CARRIAGE_BY_ID[run.carriages[i].defId];
    if (!srcDef || srcDef.boosterReach <= 0) continue;
    for (let step = 1; step <= srcDef.boosterReach; step++) {
      const targetIdx = i + step;
      if (targetIdx >= n) break;
      carriageStats[targetIdx].fireRateMult += srcDef.boosterFireRateBonus;
      carriageStats[targetIdx].damageMult += srcDef.boosterDamageBonus;
      carriageStats[targetIdx].isPressureBoosted = true;
      carriageStats[targetIdx].hoseCharge = Math.min(1.5, carriageStats[targetIdx].hoseCharge + 0.65);
    }
  }

  // 2. Adjacent Armor Bulkhead shielding & Sail Slipstream
  for (let i = 0; i < n; i++) {
    const def = CARRIAGE_BY_ID[run.carriages[i].defId];
    if (!def) continue;
    if (def.role === 'armor') {
      if (i > 0) carriageStats[i - 1].armorTotal += 8;
      if (i + 1 < n) carriageStats[i + 1].armorTotal += 8;
    }
  }

  // 3. Evaluate links (from Lead Locomotive -> car 0, then car i -> car i+1)
  const links: LinkEvaluation[] = [];
  let coolingLoopCount = 0;
  let runningSteam = loco.steamOutput + augSteam + (loco.id === 'loco_solar' ? 3 : 0);
  let runningWater = [0, 2.5, 5.5, 9.5][condTier] + augWater;

  // Link from Lead Locomotive (-1) to first carriage (0)
  if (n > 0) {
    const firstDef = CARRIAGE_BY_ID[run.carriages[0].defId];
    const locoLoop = firstDef?.role === 'condenser' && loco.id === 'loco_solar';
    if (locoLoop) {
      coolingLoopCount++;
      carriageStats[0].inCoolingLoop = true;
      runningSteam += 3.5 * loopMultiplier;
      runningWater += 3.5 * loopMultiplier;
    }
    links.push({
      fromIndex: -1,
      toIndex: 0,
      steamFlow: Math.max(2, runningSteam * 0.4),
      waterFlow: Math.max(1, (firstDef?.waterGen ?? 0) + (locoLoop ? 3 : 0)),
      visualKind: locoLoop ? 'loop' : 'steam',
      isCoolingLoop: locoLoop,
      isBoosted: carriageStats[0].isPressureBoosted,
    });
  }

  // Links between consecutive carriages (i -> i+1)
  for (let i = 0; i < n; i++) {
    const cDef = CARRIAGE_BY_ID[run.carriages[i].defId];
    if (!cDef) continue;
    runningSteam += cDef.steamGen;
    runningWater += cDef.waterGen;

    if (i + 1 < n) {
      const nextDef = CARRIAGE_BY_ID[run.carriages[i + 1].defId];
      // Infinite Cooling-Steam Loop: Condenser directly adjacent to Heat Vent / Boiler / Booster!
      const isCoolingLoop =
        (cDef.role === 'condenser' && nextDef && isHeatSourceRole(nextDef.role)) ||
        (isHeatSourceRole(cDef.role) && nextDef?.role === 'condenser');

      const isBoosted = cDef.boosterReach > 0 || carriageStats[i + 1].isPressureBoosted;

      if (isCoolingLoop) {
        coolingLoopCount++;
        carriageStats[i].inCoolingLoop = true;
        carriageStats[i + 1].inCoolingLoop = true;
        carriageStats[i].fireRateMult += 0.25 * loopMultiplier;
        carriageStats[i + 1].fireRateMult += 0.25 * loopMultiplier;
        runningSteam += 3.2 * loopMultiplier;
        runningWater += 3.6 * loopMultiplier;
      }

      let visualKind: LinkEvaluation['visualKind'] = 'steam';
      if (isCoolingLoop) visualKind = 'loop';
      else if (isBoosted) visualKind = 'overdrive';
      else if (cDef.role === 'condenser' || nextDef?.role === 'condenser') visualKind = 'water';

      links.push({
        fromIndex: i,
        toIndex: i + 1,
        steamFlow: Math.max(1, (runningSteam * steamChainMult) / Math.max(1, n)),
        waterFlow: Math.max(0.5, cDef.waterGen + (nextDef?.waterGen ?? 0) + (isCoolingLoop ? 3 : 0)),
        visualKind,
        isCoolingLoop,
        isBoosted,
      });
    }
  }

  // Convoy Speed, Ram Damage, Salvage Multiplier, Evasion
  let totalSpeed = 48 + augSpeed + [0, 12, 24, 38][sailTier];
  if (loco.id === 'loco_glider') totalSpeed *= 1.25;

  let ramBase = loco.ramDamage + augRam;
  let salvageMult = 1 + augSalvage + relicBrassMult + [0, 0.2, 0.42, 0.7][scrapTier];
  if (loco.id === 'loco_hauler') salvageMult += 0.3;

  for (const car of run.carriages) {
    const def = CARRIAGE_BY_ID[car.defId];
    if (!def) continue;
    totalSpeed += def.speedBonus;
    if (def.id === 'car_33') ramBase += 28;
    if (def.id === 'car_34') ramBase += 40;
    if (def.id === 'car_37') ramBase += 18;
    if (def.id === 'car_30') salvageMult += 0.18;
    if (def.id === 'car_31') salvageMult += 0.22;
    if (def.id === 'car_35') salvageMult += 0.32;
    if (def.id === 'car_38') salvageMult += 0.3;
    if (car.turretId === 'tur_33') ramBase += 24;
    if (car.turretId === 'tur_34') ramBase += 28;
    if (car.turretId === 'tur_44') ramBase += 55;
  }

  const ramMult =
    1 +
    [0, 0.3, 0.65, 1.15][ramTier] +
    relicRamMult +
    (loco.id === 'loco_rammer' ? 0.35 : 0) +
    Math.max(0, (totalSpeed - 48) * 0.006);

  const totalRamDamage = Math.round(ramBase * ramMult);
  const evasionChance = Math.min(
    0.58,
    [0, 0.08, 0.16, 0.26][sailTier] +
      (loco.id === 'loco_glider' ? 0.12 : 0) +
      relicEvasion,
  );

  return {
    links,
    carriages: carriageStats,
    tagCounts,
    activeSynergyTiers,
    totalSteamPerSec: Math.max(4, +(runningSteam * steamChainMult * 0.45).toFixed(1)),
    totalWaterPerSec: Math.max(0.5, +(runningWater * 0.42).toFixed(1)),
    totalSpeed: Math.round(totalSpeed),
    totalRamDamage,
    coolingLoopCount,
    salvageMult: +salvageMult.toFixed(2),
    evasionChance: +evasionChance.toFixed(2),
  };
}
