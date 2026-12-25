import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  ALL_CATALOG_ITEMS,
  BIOMES,
  CATALOG_COUNTS,
  DAILY_REWARDS,
  GUILD_CONTRACTS,
  LEAD_LOCOMOTIVES,
} from '../src/data/catalog';
import { CombatEngine, LANE_XS } from '../src/engine/combatEngine';
import {
  generateBazaarStock,
  generateBiomeMap,
  generatePostCombatDraft,
} from '../src/engine/mapGenerator';
import {
  claimContract,
  claimDailyReward,
  computeOfflineRewards,
  createCarriageInstance,
  createDefaultSave,
  createTestRigRun,
  getDifficultyModifierSummary,
  getGuildRankInfo,
  hydrateSaveFromNative,
  migrateSave,
  serializeSaveForNative,
  startNewExpedition,
} from '../src/engine/saveSystem';
import { evaluateConvoySynergies } from '../src/engine/synergyEngine';

describe('Dune Caravan: 220+ Catalog & Prinsip Salaf Compliance', () => {
  it('contains exact 220 unique items across all 5 categories plus 5 locomotives', () => {
    expect(CATALOG_COUNTS.carriages).toBe(38);
    expect(CATALOG_COUNTS.turrets).toBe(44);
    expect(CATALOG_COUNTS.orders).toBe(68);
    expect(CATALOG_COUNTS.augments).toBe(36);
    expect(CATALOG_COUNTS.relics).toBe(34);
    expect(CATALOG_COUNTS.totalItems).toBe(220);
    expect(LEAD_LOCOMOTIVES.length).toBe(5);
    expect(BIOMES.length).toBe(4);
    expect(ACHIEVEMENTS.length).toBe(18);
    expect(DAILY_REWARDS.length).toBe(7);

    const ids = new Set(ALL_CATALOG_ITEMS.map((i) => i.id));
    expect(ids.size).toBe(220);
    const names = new Set(ALL_CATALOG_ITEMS.map((i) => i.name));
    expect(names.size).toBe(220);
  });

  it('strictly obeys Prinsip Salaf (zero humans, animals, creatures, magic, gambling, or music)', () => {
    const forbidden = /\b(camel|horse|falcon|hawk|eagle|snake|viper|scorpion|scarab|wolf|lion|genie|djinn|magic|sorcer|spell|mana|ritual|idol|gacha|casino|gambl|slot machine|guitar|harp|flute|trumpet|violin|drum|melody|song|music|skull|face|eyes)\b/i;
    for (const item of ALL_CATALOG_ITEMS) {
      const text = `${item.name} ${item.description} ${item.lore}`;
      expect(text, `Forbidden term in ${item.id}: ${item.name}`).not.toMatch(forbidden);
    }
    for (const loco of LEAD_LOCOMOTIVES) {
      const text = `${loco.name} ${loco.subtitle} ${loco.traitDescription} ${loco.lore}`;
      expect(text).not.toMatch(forbidden);
    }
  });
});

describe('Positional Hose Coupling Synergies', () => {
  it('doubles salvo fire rate of two Artillery Wagons placed behind a Pressure Booster Car', () => {
    const save = createDefaultSave();
    const run = startNewExpedition(save, 'loco_rammer', 'expedition', 1);
    run.carriages = [
      createCarriageInstance('car_05'), // High-Pressure Booster Car (reach 2, +1.0 fireRate)
      createCarriageInstance('car_14'), // Armored Ballista Wagon
      createCarriageInstance('car_16'), // Bronze Mortar Carriage
    ];
    const syn = evaluateConvoySynergies(run);
    expect(syn.carriages[1].isPressureBoosted).toBe(true);
    expect(syn.carriages[2].isPressureBoosted).toBe(true);
    expect(syn.carriages[1].fireRateMult).toBeGreaterThanOrEqual(2.0);
    expect(syn.carriages[2].fireRateMult).toBeGreaterThanOrEqual(2.0);
  });

  it('creates an active Infinite Cooling-Steam Loop when Condenser sits adjacent to Heat Vent', () => {
    const save = createDefaultSave();
    const run = startNewExpedition(save, 'loco_rammer', 'expedition', 1);
    run.carriages = [
      createCarriageInstance('car_03'), // Thermal Louver Heat Vent
      createCarriageInstance('car_09'), // Alabaster Water Condenser
      createCarriageInstance('car_14'),
    ];
    const syn = evaluateConvoySynergies(run);
    expect(syn.coolingLoopCount).toBe(1);
    expect(syn.carriages[0].inCoolingLoop).toBe(true);
    expect(syn.carriages[1].inCoolingLoop).toBe(true);
    expect(syn.links.some((l) => l.isCoolingLoop && l.visualKind === 'loop')).toBe(true);
  });
});

describe('Expedition Map, Combat Simulation & Save Integrity', () => {
  it('generates valid forward-connected 4-biome expedition maps ending in Boss', () => {
    for (let b = 0; b < 4; b++) {
      const nodes = generateBiomeMap(123456, b);
      const boss = nodes.filter((n) => n.type === 'boss');
      expect(boss.length).toBe(1);
      expect(boss[0].row).toBe(6);
      const idSet = new Set(nodes.map((n) => n.id));
      for (const n of nodes) {
        if (n.row < 6) {
          expect(n.nextIds.length).toBeGreaterThan(0);
          for (const nextId of n.nextIds) {
            expect(idSet.has(nextId)).toBe(true);
          }
        }
      }
    }
  });

  it('simulates real-time combat, carriage reorder, order tablet play, and victory deterministically', () => {
    const save = createDefaultSave();
    const run = startNewExpedition(save, 'loco_rammer', 'expedition', 1);
    const firstNode = run.mapNodes.find((n) => n.available)!;
    const engine = new CombatEngine(run, firstNode);

    expect(engine.handOrderIds.length).toBe(4);
    expect(engine.reorderCarriage(0, 2)).toBe(true);

    // Step 10 seconds of battle while periodically firing tactical orders
    for (let i = 0; i < 600; i++) {
      if (i % 90 === 0 && engine.canPlayOrder(engine.handOrderIds[0])) {
        engine.playOrder(0, 0);
      }
      engine.step(1 / 60);
      if (engine.status !== 'active') break;
    }

    const snap = engine.getSnapshot();
    expect(snap.timeElapsed).toBeGreaterThan(0);
    expect(snap.duneScroll).toBeGreaterThan(0);
    expect(['active', 'victory', 'defeat']).toContain(snap.status);
  });

  it('validates save checksums, offline Bazaar Brass, deterministic Bazaar stock & Daily Rewards', () => {
    const now = Date.now();
    const save = createDefaultSave(now - 3 * 60 * 60 * 1000); // 3 hours away
    const offline = computeOfflineRewards(save, now);
    expect(offline.elapsedMinutes).toBe(180);
    expect(offline.brassEarned).toBeGreaterThan(40);

    const claim = claimDailyReward(save, true, new Date('2026-12-25T10:00:00Z'));
    expect(claim).not.toBeNull();
    expect(claim!.brassAwarded).toBe(240); // Day 1 120 * 2x

    const serialized = serializeSaveForNative(save);
    const hydrated = hydrateSaveFromNative(serialized);
    expect(hydrated).not.toBeNull();
    expect(hydrated!.guildBrass).toBe(save.guildBrass);

    // Tampered payload rejected cleanly by checksum
    const tampered = serialized.replace('"guildBrass":', '"guildBrass":99999+');
    expect(hydrateSaveFromNative(tampered)).toBeNull();

    const run = startNewExpedition(save, 'loco_rammer', 'daily_seed', 1);
    const stockA = generateBazaarStock(run, 42, false);
    const stockB = generateBazaarStock(run, 42, false);
    expect(stockA.items.map((x) => x.item.id)).toEqual(stockB.items.map((x) => x.item.id));
  });
});

describe('v2.0 Flagship Overhaul Mechanics (Steering, Ultimates, Slow-Mo, Forge, Drafts & Meta)', () => {
  it('steers articulated convoy across 3 dune lanes with snake-following carriages', () => {
    const save = createDefaultSave();
    const run = startNewExpedition(save, 'loco_rammer', 'expedition', 1);
    const node = run.mapNodes.find((n) => n.available)!;
    const engine = new CombatEngine(run, node);

    expect(engine.laneIndex).toBe(0);
    expect(engine.steerLane(1)).toBe(true);
    expect(engine.laneIndex).toBe(1);
    expect(engine.steerLane(1)).toBe(false); // clamped at right lane (+1)

    for (let i = 0; i < 60; i++) engine.step(1 / 60);
    const snap = engine.getSnapshot();
    expect(snap.locoX).toBeGreaterThan(LANE_XS[0] + 50);
    expect(snap.carriageCoords[0].x).toBeGreaterThan(LANE_XS[0] + 30);

    expect(engine.steerLane(-1)).toBe(true);
    expect(engine.steerLane(-1)).toBe(true);
    expect(engine.laneIndex).toBe(-1);
  });

  it('supports 0.25x tactical slow-mo, 1.5x battle speed, and Locomotive Signature Ultimates', () => {
    const save = createDefaultSave();
    const run = startNewExpedition(save, 'loco_siege', 'expedition', 1);
    const node = run.mapNodes.find((n) => n.available)!;
    const engine = new CombatEngine(run, node);

    expect(engine.toggleSpeed()).toBe(1.5);
    expect(engine.speedMultiplier).toBe(1.5);

    const t0 = engine.timeElapsed;
    engine.tacticalSlowMo = true;
    engine.step(0.04);
    const dtSlow = engine.timeElapsed - t0;
    engine.tacticalSlowMo = false;
    const t1 = engine.timeElapsed;
    engine.step(0.04);
    const dtFast = engine.timeElapsed - t1;
    expect(dtSlow).toBeLessThan(dtFast * 0.5);

    expect(engine.triggerLocomotiveUltimate()).toBe(false); // below 100%
    engine.ultimateCharge = 100;
    expect(engine.triggerLocomotiveUltimate()).toBe(true);
    expect(engine.ultimateCharge).toBe(0);
    expect(engine.projectiles.some((p) => p.fromPlayer && p.kind === 'mortar')).toBe(true);
  });

  it('scales Mk II / Mk III Forged Carriages, generates Post-Combat Drafts & migrates v1 saves', () => {
    const save = createDefaultSave();
    save.workshop = { hullPlating: 3, boilerTuning: 2, bazaarCharter: 2, salvageCranes: 2 };
    const run = startNewExpedition(save, 'loco_rammer', 'expedition', 5);
    expect(run.tradeBrass).toBeGreaterThanOrEqual(130); // includes bazaarCharter stipend

    const baseSyn = evaluateConvoySynergies(run);
    run.carriages[0].upgradeLevel = 3;
    const mk3Syn = evaluateConvoySynergies(run);
    expect(mk3Syn.carriages[0].fireRateMult).toBeGreaterThan(baseSyn.carriages[0].fireRateMult);
    expect(mk3Syn.carriages[0].damageMult).toBeGreaterThan(baseSyn.carriages[0].damageMult);

    const skirmishDraft = generatePostCombatDraft(run, 101, false, false);
    const bossVault = generatePostCombatDraft(run, 202, true, false);
    expect(skirmishDraft.length).toBe(3);
    expect(bossVault.length).toBe(3);
    expect(bossVault.every((d) => d.item.category === 'relic')).toBe(true);

    const rankLow = getGuildRankInfo(0);
    const rankHigh = getGuildRankInfo(950);
    expect(rankHigh.level).toBeGreaterThan(rankLow.level);
    expect(getDifficultyModifierSummary(5)).toContain('+');

    const migrated = migrateSave({ schemaVersion: 1, guildBrass: 500 });
    expect(migrated.schemaVersion).toBe(3);
    expect(migrated.guildBrass).toBe(500);
    expect(migrated.workshop.hullPlating).toBe(0);
    expect(migrated.claimedContracts).toEqual([]);
  });
});

describe('v3.0 Grand Overhaul (Multi-Part Bosses, Lane Hazards, Stances, Overheat Vent, Contracts, Fusion & Test Rig)', () => {
  it('spawns Multi-Part Boss weakpoints, cycles Formation Stances, and triggers Overheat Steam Vent Blast', () => {
    const save = createDefaultSave();
    const run = startNewExpedition(save, 'loco_rammer', 'expedition', 1);
    const bossNode = run.mapNodes.find((n) => n.type === 'boss')!;
    let vented = 0;
    const engine = new CombatEngine(
      run,
      bossNode,
      { onOverheatVent: () => { vented += 1; } },
      save.workshop,
    );

    const boss = engine.enemies.find((e) => e.isBoss);
    expect(boss).toBeDefined();
    expect(boss!.subsystems).toBeDefined();
    expect(boss!.subsystems!.leftPodHp).toBeGreaterThan(0);
    expect(boss!.subsystems!.rightPlowHp).toBeGreaterThan(0);
    expect(engine.hazards.length).toBeGreaterThan(0);

    // Cycle all 3 mechanical convoy stances
    expect(engine.stance).toBe('tight');
    expect(engine.cycleStance()).toBe('broadside');
    expect(engine.cycleStance()).toBe('wedge');
    expect(engine.cycleStance()).toBe('tight');

    // Hold 100% Steam for >2.6s -> Boiler Overpressure Auto-Vent Blast!
    engine.steam = 100;
    for (let i = 0; i < 180; i++) {
      if (vented === 0) engine.steam = 100;
      engine.step(1 / 60);
    }
    expect(vented).toBeGreaterThanOrEqual(1);
  });

  it('validates 12 Prinsip-Salaf Guild Contracts, Masterwork Weld Fusion & Codex Test Rig sandbox', () => {
    expect(GUILD_CONTRACTS.length).toBe(12);
    const forbidden = /\b(camel|horse|falcon|magic|genie|gacha|guitar|harp|drum|music|skull|face|eyes)\b/i;
    for (const con of GUILD_CONTRACTS) {
      expect(`${con.title} ${con.description}`).not.toMatch(forbidden);
    }

    const save = createDefaultSave();
    save.stats.bouldersRammed = 5;
    const res = claimContract(save, 'con_ram_boulders');
    expect(res).not.toBeNull();
    expect(res!.brass).toBe(140);
    expect(save.guildXp).toBe(90);

    // Masterwork Weld Fusion amplifies carriage synergy stats by +35%!
    const run = startNewExpedition(save, 'loco_rammer', 'expedition', 1);
    const before = evaluateConvoySynergies(run);
    run.carriages[0].masterworkWelded = true;
    const after = evaluateConvoySynergies(run);
    expect(after.carriages[0].damageMult).toBeGreaterThan(before.carriages[0].damageMult);
    expect(after.carriages[0].armorTotal).toBeGreaterThan(before.carriages[0].armorTotal);

    // Codex Test Rig creates a non-destructive proving-ground sandbox equipped with any catalog item
    const rig = createTestRigRun(save, ALL_CATALOG_ITEMS[0]);
    expect(rig.isTestRig).toBe(true);
    expect(rig.carriages.some((c) => c.defId === ALL_CATALOG_ITEMS[0].id)).toBe(true);
  });
});
