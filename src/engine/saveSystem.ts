import {
  ACHIEVEMENTS,
  CARRIAGE_BY_ID,
  DAILY_REWARDS,
  LOCOMOTIVE_BY_ID,
} from '../data/catalog';
import type {
  ActiveRunState,
  ConvoyCarriageInstance,
  GameMode,
  PlayerStats,
  SaveData,
} from '../data/types';
import { generateBiomeMap } from './mapGenerator';
import { getDailyDesertSeed, getTodayDateKey } from './rng';

export const SAVE_SCHEMA_VERSION = 2;
const PRIMARY_KEY = 'dune_caravan_save_v2_primary';
const BACKUP_KEY = 'dune_caravan_save_v2_backup';
const LEGACY_V1_KEY = 'dune_caravan_save_v1_primary';

interface SaveEnvelope {
  schemaVersion: number;
  checksum: number;
  payload: SaveData;
}

function fnv1aChecksum(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createDefaultStats(): PlayerStats {
  return {
    runsStarted: 0,
    runsWon: 0,
    enemiesDestroyed: 0,
    bossesDefeated: 0,
    coolingLoopsBuilt: 0,
    ordersPlayed: 0,
    carriagesReordered: 0,
    ramKills: 0,
    bazaarPurchases: 0,
    highestDifficultyCleared: 0,
    endlessBestNodes: 0,
    dailySeedBestScore: 0,
    totalBrassEarned: 0,
    itemsDiscoveredCount: 12,
  };
}

export function createDefaultSave(now: number = Date.now()): SaveData {
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    updatedAt: now,
    onboardingCompleted: false,
    settings: {
      theme: 'light', // F7 Developer Mandatory Default: Light Mode!
      sfxEnabled: true,
      sfxVolume: 0.82,
      ambientEnabled: true,
      ambientVolume: 0.52,
      hapticsEnabled: true,
    },
    removeAdsOwned: false,
    guildBrass: 220,
    guildXp: 0,
    unlockedLocomotives: ['loco_rammer'],
    maxCouplingTier: 0, // +0 -> base 5, tier 1 -> 6, tier 2 -> 7
    unlockedBlueprintPacks: 0,
    workshop: {
      hullPlating: 0,
      boilerTuning: 0,
      bazaarCharter: 0,
      salvageCranes: 0,
    },
    discoveredItemIds: [
      'car_01',
      'car_06',
      'car_14',
      'tur_01',
      'ord_01',
      'ord_02',
      'ord_04',
      'ord_05',
      'ord_07',
      'ord_08',
      'ord_10',
      'ord_12',
    ],
    claimedAchievements: [],
    dailyRewardDay: 0,
    lastDailyClaimDate: null,
    lastActiveTimestamp: now,
    lastInterstitialTimestamp: 0,
    stats: createDefaultStats(),
    activeRun: null,
    dailyCompletedDate: null,
  };
}

function parseEnvelope(raw: string | null): SaveData | null {
  if (!raw) return null;
  try {
    const env = JSON.parse(raw) as SaveEnvelope;
    if (!env || typeof env !== 'object' || !env.payload) return null;
    const serialized = JSON.stringify(env.payload);
    if (fnv1aChecksum(serialized) !== env.checksum) {
      return null;
    }
    return migrateSave(env.payload);
  } catch {
    return null;
  }
}

export function migrateSave(raw: Partial<SaveData>): SaveData {
  const base = createDefaultSave();
  return {
    ...base,
    ...raw,
    schemaVersion: SAVE_SCHEMA_VERSION,
    settings: {
      ...base.settings,
      ...(raw.settings ?? {}),
    },
    stats: {
      ...base.stats,
      ...(raw.stats ?? {}),
    },
    guildXp: typeof raw.guildXp === 'number' ? raw.guildXp : 0,
    workshop: {
      ...base.workshop,
      ...(raw.workshop ?? {}),
    },
    activeRun: raw.activeRun
      ? {
          ...raw.activeRun,
          carriages: (raw.activeRun.carriages ?? []).map((c) => ({
            ...c,
            upgradeLevel: c.upgradeLevel ?? 1,
          })),
        }
      : null,
    unlockedLocomotives:
      Array.isArray(raw.unlockedLocomotives) && raw.unlockedLocomotives.length > 0
        ? raw.unlockedLocomotives
        : base.unlockedLocomotives,
    discoveredItemIds: Array.isArray(raw.discoveredItemIds)
      ? raw.discoveredItemIds
      : base.discoveredItemIds,
    claimedAchievements: Array.isArray(raw.claimedAchievements)
      ? raw.claimedAchievements
      : [],
  };
}

export function loadSaveData(): SaveData {
  try {
    const primary = parseEnvelope(localStorage.getItem(PRIMARY_KEY));
    if (primary) return primary;
    const backup = parseEnvelope(localStorage.getItem(BACKUP_KEY));
    if (backup) return backup;
    const legacy = parseEnvelope(localStorage.getItem(LEGACY_V1_KEY));
    if (legacy) return legacy;
  } catch {
    // Fallback cleanly if storage unavailable
  }
  return createDefaultSave();
}

export function persistSaveData(data: SaveData): void {
  data.schemaVersion = SAVE_SCHEMA_VERSION;
  data.updatedAt = Date.now();
  data.stats.itemsDiscoveredCount = data.discoveredItemIds.length;
  const serialized = JSON.stringify(data);
  const env: SaveEnvelope = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    checksum: fnv1aChecksum(serialized),
    payload: data,
  };
  const wrapped = JSON.stringify(env);
  try {
    // Crash-safe dual-slot write: mirror backup before updating primary
    const existingPrimary = localStorage.getItem(PRIMARY_KEY);
    if (existingPrimary) {
      localStorage.setItem(BACKUP_KEY, existingPrimary);
    }
    localStorage.setItem(PRIMARY_KEY, wrapped);
  } catch {
    // Storage quota or private mode safeguard
  }
}

export function serializeSaveForNative(data: SaveData): string {
  const serialized = JSON.stringify(data);
  return JSON.stringify({
    schemaVersion: SAVE_SCHEMA_VERSION,
    checksum: fnv1aChecksum(serialized),
    payload: data,
  } as SaveEnvelope);
}

export function hydrateSaveFromNative(raw: string | null): SaveData | null {
  return parseEnvelope(raw);
}

/**
 * Computes offline Bazaar Trade Brass accrued while player was away.
 * Capped at 12 hours, scales with unlocked locomotives & Drydock upgrades.
 */
export function computeOfflineRewards(
  save: SaveData,
  now: number = Date.now(),
): { elapsedMinutes: number; brassEarned: number } {
  const deltaMs = Math.max(0, now - save.lastActiveTimestamp);
  const elapsedMinutes = Math.floor(deltaMs / 60_000);
  if (elapsedMinutes < 5) {
    return { elapsedMinutes, brassEarned: 0 };
  }
  const cappedMinutes = Math.min(12 * 60, elapsedMinutes);
  const ratePerHour =
    18 +
    save.unlockedLocomotives.length * 6 +
    save.maxCouplingTier * 8 +
    save.unlockedBlueprintPacks * 5;
  const brassEarned = Math.max(8, Math.round((cappedMinutes / 60) * ratePerHour));
  return { elapsedMinutes: cappedMinutes, brassEarned };
}

export function canClaimDailyReward(save: SaveData, now: Date = new Date()): boolean {
  const today = getTodayDateKey(now);
  return save.lastDailyClaimDate !== today;
}

export function claimDailyReward(
  save: SaveData,
  doubled: boolean = false,
  now: Date = new Date(),
): { reward: (typeof DAILY_REWARDS)[number]; brassAwarded: number } | null {
  if (!canClaimDailyReward(save, now)) return null;
  const idx = save.dailyRewardDay % DAILY_REWARDS.length;
  const reward = DAILY_REWARDS[idx];
  const brassAwarded = reward.brass * (doubled ? 2 : 1);
  save.guildBrass += brassAwarded;
  save.stats.totalBrassEarned += brassAwarded;
  save.dailyRewardDay = (idx + 1) % DAILY_REWARDS.length;
  save.lastDailyClaimDate = getTodayDateKey(now);
  persistSaveData(save);
  return { reward, brassAwarded };
}

export function getUnclaimedAchievements(save: SaveData) {
  return ACHIEVEMENTS.filter(
    (ach) =>
      !save.claimedAchievements.includes(ach.id) &&
      save.stats[ach.statKey] >= ach.target,
  );
}

export function claimAchievement(save: SaveData, achievementId: string): number {
  const ach = ACHIEVEMENTS.find((a) => a.id === achievementId);
  if (!ach) return 0;
  if (save.claimedAchievements.includes(ach.id)) return 0;
  if (save.stats[ach.statKey] < ach.target) return 0;
  save.claimedAchievements.push(ach.id);
  save.guildBrass += ach.rewardBrass;
  save.stats.totalBrassEarned += ach.rewardBrass;
  persistSaveData(save);
  return ach.rewardBrass;
}

export function markDiscovered(save: SaveData, itemIds: string[]): void {
  let changed = false;
  for (const id of itemIds) {
    if (id && !save.discoveredItemIds.includes(id)) {
      save.discoveredItemIds.push(id);
      changed = true;
    }
  }
  if (changed) {
    save.stats.itemsDiscoveredCount = save.discoveredItemIds.length;
  }
}

export function getMaxCarriagesForRun(save: SaveData, locomotiveId: string): number {
  const loco = LOCOMOTIVE_BY_ID[locomotiveId] ?? LOCOMOTIVE_BY_ID.loco_rammer;
  return Math.min(7, loco.maxCarriagesBase + save.maxCouplingTier);
}

export function getGuildRankInfo(xp: number): {
  level: number;
  title: string;
  currentXp: number;
  nextXp: number;
  pct: number;
} {
  const titles = [
    'Apprentice Surveyor',
    'Brass Riveter',
    'Boiler Journeyman',
    'Condenser Engineer',
    'Caravan Captain',
    'Dune Tactician',
    'Foundry Master',
    'Oasis Sovereign',
  ];
  let level = 1;
  let rem = Math.max(0, Math.floor(xp));
  let req = 250;
  while (rem >= req && level < 30) {
    rem -= req;
    level += 1;
    req = Math.round(250 + (level - 1) * 140);
  }
  const title = titles[Math.min(titles.length - 1, Math.floor((level - 1) / 2))];
  return {
    level,
    title,
    currentXp: rem,
    nextXp: req,
    pct: Math.min(100, Math.round((rem / req) * 100)),
  };
}

export function getDifficultyModifierSummary(tier: number): string {
  if (tier <= 1) return 'Standard Crossing · Balanced Skiffs & Drillers';
  if (tier <= 3) return `+${(tier - 1) * 16}% Enemy Hull · Faster Flank Cadence`;
  if (tier <= 6) return `+${(tier - 1) * 16}% Enemy Hull · Heavy Armor & Tighter Coal`;
  if (tier <= 10) return `+${(tier - 1) * 16}% Enemy Hull · Aggressive Elite Escorts`;
  return `Masterwork Tier ${tier} · Relentless Multi-Flank Dreadnoughts`;
}

let uidCounter = 1;
export function createCarriageInstance(defId: string): ConvoyCarriageInstance {
  const def = CARRIAGE_BY_ID[defId];
  return {
    uid: `car_${Date.now().toString(36)}_${uidCounter++}`,
    defId,
    hp: def?.maxHp ?? 120,
    maxHp: def?.maxHp ?? 120,
    upgradeLevel: 1,
    turretId: def?.defaultTurretId ?? null,
    augmentIds: [],
    overdriveTimer: 0,
    shieldTimer: 0,
    fireCooldown: 0,
    turretAngle: 0,
    recoil: 0,
  };
}

/**
 * Starts a brand-new desert expedition run (Standard, Daily Seed, or Endless),
 * applying permanent Caravan Guild Drydock Workshop upgrades cleanly.
 */
export function startNewExpedition(
  save: SaveData,
  locomotiveId: string,
  mode: GameMode,
  difficultyTier: number,
): ActiveRunState {
  const loco = LOCOMOTIVE_BY_ID[locomotiveId] ?? LOCOMOTIVE_BY_ID.loco_rammer;
  const seed =
    mode === 'daily_seed'
      ? getDailyDesertSeed()
      : Math.floor(Math.random() * 0x7fffffff) ^ Date.now();

  const hullScale = 1 + (save.workshop?.hullPlating ?? 0) * 0.08;
  const carriages = loco.startingCarriages.map((cid) => createCarriageInstance(cid));
  const totalHull = Math.round(
    (loco.baseHp + carriages.reduce((acc, c) => acc + c.maxHp, 0)) * hullScale,
  );
  const startBrass =
    90 +
    save.unlockedBlueprintPacks * 25 +
    (save.workshop?.bazaarCharter ?? 0) * 20;

  const run: ActiveRunState = {
    seed: seed >>> 0,
    mode,
    difficultyTier: Math.max(1, Math.min(15, difficultyTier)),
    locomotiveId: loco.id,
    biomeIndex: 0,
    nodesCleared: 0,
    hullHp: totalHull,
    hullMaxHp: totalHull,
    water: loco.waterCapacity,
    maxWater: loco.waterCapacity,
    coal: 100,
    maxCoal: 100,
    tradeBrass: startBrass,
    carriages,
    deckOrderIds: [...loco.startingOrders],
    relicIds: [],
    mapNodes: generateBiomeMap(seed >>> 0, 0),
    currentNodeId: null,
    emergencyPatchUsed: false,
    extraBazaarUsedNodeId: null,
    enemiesDestroyed: 0,
    bossesDefeated: 0,
    score: 0,
    startedAt: Date.now(),
  };

  save.activeRun = run;
  save.stats.runsStarted += 1;
  markDiscovered(save, [
    ...loco.startingCarriages,
    ...loco.startingOrders,
    ...carriages.map((c) => c.turretId ?? '').filter(Boolean),
  ]);
  persistSaveData(save);
  return run;
}
