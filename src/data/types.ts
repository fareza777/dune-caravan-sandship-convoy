export type SynergyTag =
  | 'Steam-Chain'
  | 'Wind-Sail'
  | 'Sand-Armor'
  | 'Artillery'
  | 'Condenser'
  | 'Ram-Momentum'
  | 'Salvage-Scrap';

export const ALL_SYNERGY_TAGS: SynergyTag[] = [
  'Steam-Chain',
  'Wind-Sail',
  'Sand-Armor',
  'Artillery',
  'Condenser',
  'Ram-Momentum',
  'Salvage-Scrap',
];

export type ItemCategory = 'carriage' | 'turret' | 'order' | 'augment' | 'relic';
export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'Masterwork';
export type ThemeMode = 'light' | 'dark';
export type GameMode = 'expedition' | 'daily_seed' | 'endless';
export type ConvoyStance = 'tight' | 'broadside' | 'wedge';
export type EnemyArchetype = 'standard' | 'mine_layer' | 'mirror_relay' | 'shield_plow';
export type EliteModifier = 'ARMORED HULL' | 'TWIN BOILER' | 'SAND-CLOAK' | 'OVERCHARGED';
export type LaneHazardKind = 'boulder' | 'slipstream' | 'quicksand' | 'salvage_crate' | 'sand_mine';

export type BiomeId = 'salt_flats' | 'red_canyon' | 'obsidian_ridge' | 'citadel_oasis';

export type CarriageSpriteId =
  | 'loco_rammer'
  | 'loco_glider'
  | 'loco_solar'
  | 'loco_hauler'
  | 'loco_siege'
  | 'car_boiler'
  | 'car_sail'
  | 'car_cistern'
  | 'car_artillery'
  | 'car_vault'
  | 'car_booster';

export type TurretSpriteId =
  | 'turret_ballista'
  | 'turret_blaster'
  | 'turret_mortar'
  | 'turret_mirror';

export type EnemySpriteId =
  | 'enemy_skiff'
  | 'enemy_driller'
  | 'enemy_guntruck'
  | 'enemy_mortar_rig'
  | 'boss_dreadnought';

export type CarriageRole =
  | 'boiler'
  | 'booster'
  | 'condenser'
  | 'heat_vent'
  | 'artillery'
  | 'sail'
  | 'armor'
  | 'vault'
  | 'ram_support';

export interface BaseCatalogItem {
  id: string;
  name: string;
  category: ItemCategory;
  rarity: Rarity;
  tags: SynergyTag[];
  iconIndex: number; // 0..31 bespoke Nano Banana 3 mechanical emblem index
  sealHue: number; // subtle hammered-metal patina accent (copper/brass/teal/iron/gold)
  cost: number; // Bazaar Trade Brass price
  description: string; // Concise tactical rule
  lore: string; // Justified cartographer's compendium engineering entry
}

export interface CarriageDef extends BaseCatalogItem {
  category: 'carriage';
  role: CarriageRole;
  sprite: CarriageSpriteId;
  maxHp: number;
  armor: number;
  steamGen: number; // Steam pressure produced per cycle
  waterGen: number; // Condensed water produced per cycle
  speedBonus: number;
  hasTurretMount: boolean;
  defaultTurretId?: string;
  boosterReach: number; // How many downstream carriages this boosts (e.g. 2 for Pressure Booster)
  boosterFireRateBonus: number; // e.g., 1.0 adds +100% (2.0x total) fire rate
  boosterDamageBonus: number;
}

export interface TurretDef extends BaseCatalogItem {
  category: 'turret';
  sprite: TurretSpriteId;
  weaponType: 'ballista' | 'blaster' | 'mortar' | 'mirror' | 'ram';
  damage: number;
  fireRate: number; // shots per second
  range: number; // world units (0..600)
  aoeRadius: number;
  projectileSpeed: number;
  armorShred: number;
  steamPerShot: number;
  salvoCount: number;
}

export type OrderTargetType = 'convoy' | 'carriage' | 'battlefield';

export type OrderEffectKind =
  | 'overpressurize'
  | 'divert_power'
  | 'sand_brake'
  | 'dust_screen'
  | 'broadside_volley'
  | 'vent_condenser'
  | 'ram_surge'
  | 'hull_patch'
  | 'scrap_magnet'
  | 'sail_tack'
  | 'cooling_flush'
  | 'mortar_barrage'
  | 'focus_salvo'
  | 'coupling_surge';

export interface OrderDef extends BaseCatalogItem {
  category: 'order';
  targetType: OrderTargetType;
  steamCost: number;
  waterCost: number;
  effectKind: OrderEffectKind;
  power: number; // Primary numeric magnitude
  durationSec: number;
}

export interface AugmentDef extends BaseCatalogItem {
  category: 'augment';
  statKey:
    | 'steamFlow'
    | 'waterFlow'
    | 'fireRate'
    | 'turretDamage'
    | 'hullArmor'
    | 'convoySpeed'
    | 'ramForce'
    | 'salvageYield'
    | 'coolingEfficiency'
    | 'critChance';
  bonusValue: number;
}

export interface RelicDef extends BaseCatalogItem {
  category: 'relic';
  passiveKey:
    | 'starting_steam'
    | 'starting_water'
    | 'bazaar_discount'
    | 'loop_amplifier'
    | 'armor_regen'
    | 'brass_multiplier'
    | 'boss_slayer'
    | 'first_salvo_double'
    | 'sandstorm_shield'
    | 'oasis_bonus'
    | 'tread_momentum'
    | 'extra_draw';
  magnitude: number;
}

export type AnyCatalogItem =
  | CarriageDef
  | TurretDef
  | OrderDef
  | AugmentDef
  | RelicDef;

export interface LeadLocomotiveDef {
  id: string;
  name: string;
  subtitle: string;
  sprite: CarriageSpriteId;
  unlockCost: number; // Guild Brass in Drydock (0 for starter)
  baseHp: number;
  baseArmor: number;
  steamOutput: number;
  waterCapacity: number;
  ramDamage: number;
  maxCarriagesBase: number;
  primaryTags: SynergyTag[];
  startingCarriages: string[];
  startingOrders: string[];
  traitName: string;
  traitDescription: string;
  lore: string;
}

export interface ConvoyCarriageInstance {
  uid: string;
  defId: string;
  hp: number;
  maxHp: number;
  upgradeLevel: number; // 1 = Mk I, 2 = Mk II (+30%), 3 = Mk III (+65%)
  masterworkWelded?: boolean; // Bazaar Foundry Masterwork Weld Fusion (+35% output!)
  turretId: string | null;
  augmentIds: string[];
  overdriveTimer: number;
  shieldTimer: number;
  fireCooldown: number;
  turretAngle: number;
  recoil: number;
}

export interface LinkEvaluation {
  fromIndex: number;
  toIndex: number;
  steamFlow: number;
  waterFlow: number;
  visualKind: 'steam' | 'water' | 'loop' | 'overdrive';
  isCoolingLoop: boolean;
  isBoosted: boolean;
}

export interface CarriageComputedStats {
  index: number;
  fireRateMult: number;
  damageMult: number;
  armorTotal: number;
  steamContribution: number;
  waterContribution: number;
  inCoolingLoop: boolean;
  isPressureBoosted: boolean;
  hoseCharge: number;
}

export interface ConvoySynergySnapshot {
  links: LinkEvaluation[];
  carriages: CarriageComputedStats[];
  tagCounts: Record<SynergyTag, number>;
  activeSynergyTiers: { tag: SynergyTag; count: number; tier: 1 | 2 | 3; summary: string }[];
  totalSteamPerSec: number;
  totalWaterPerSec: number;
  totalSpeed: number;
  totalRamDamage: number;
  coolingLoopCount: number;
  salvageMult: number;
  evasionChance: number;
}

export type MapNodeType =
  | 'skirmish'
  | 'elite'
  | 'bazaar'
  | 'salvage'
  | 'sandstorm'
  | 'boss';

export interface MapNode {
  id: string;
  biomeIndex: number; // 0..3
  row: number; // 0..6
  col: number; // 0..2
  xNorm: number; // 0.16..0.84
  yNorm: number; // 0.08..0.90
  type: MapNodeType;
  label: string;
  eliteModifier?: EliteModifier;
  nextIds: string[];
  visited: boolean;
  available: boolean;
  seedOffset: number;
}

export interface BiomeDef {
  id: BiomeId;
  index: number;
  name: string;
  subtitle: string;
  bossName: string;
  bossSubtitle: string;
  sandColorLight: [number, number, number];
  duneShadowLight: [number, number, number];
  sandColorDark: [number, number, number];
  duneShadowDark: [number, number, number];
  accentHex: string;
  lore: string;
}

export interface ActiveRunState {
  seed: number;
  mode: GameMode;
  difficultyTier: number; // 1..15
  locomotiveId: string;
  biomeIndex: number; // 0..3 (or higher in endless)
  nodesCleared: number;
  hullHp: number;
  hullMaxHp: number;
  water: number;
  maxWater: number;
  coal: number;
  maxCoal: number;
  tradeBrass: number;
  carriages: ConvoyCarriageInstance[];
  deckOrderIds: string[];
  relicIds: string[];
  mapNodes: MapNode[];
  currentNodeId: string | null;
  emergencyPatchUsed: boolean;
  extraBazaarUsedNodeId: string | null;
  enemiesDestroyed: number;
  bossesDefeated: number;
  bouldersRammed?: number;
  mortarsDodged?: number;
  isTestRig?: boolean;
  score: number;
  startedAt: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardBrass: number;
  iconIndex: number;
  target: number;
  statKey: keyof PlayerStats;
}

export interface GuildContractDef {
  id: string;
  title: string;
  description: string;
  rewardBrass: number;
  rewardXp: number;
  iconIndex: number;
  target: number;
  statKey: keyof PlayerStats;
}

export interface DailyRewardDef {
  day: number; // 1..7
  title: string;
  brass: number;
  bonusLabel: string;
  iconIndex: number;
}

export interface PlayerStats {
  runsStarted: number;
  runsWon: number;
  enemiesDestroyed: number;
  bossesDefeated: number;
  coolingLoopsBuilt: number;
  ordersPlayed: number;
  carriagesReordered: number;
  ramKills: number;
  bazaarPurchases: number;
  highestDifficultyCleared: number;
  endlessBestNodes: number;
  dailySeedBestScore: number;
  totalBrassEarned: number;
  itemsDiscoveredCount: number;
  bouldersRammed: number;
  mortarsDodged: number;
  bossPodsDestroyed: number;
  overheatVents: number;
  masterworkWelds: number;
  carriagesForged: number;
  contractsCompleted: number;
}

export interface UserSettings {
  theme: ThemeMode; // Default 'light'
  sfxEnabled: boolean;
  sfxVolume: number;
  ambientEnabled: boolean;
  ambientVolume: number;
  hapticsEnabled: boolean;
}

export interface DrydockWorkshopLevels {
  hullPlating: number;    // 0..5 (+8% max hull per lvl)
  boilerTuning: number;   // 0..5 (+8% steam regen per lvl)
  bazaarCharter: number;  // 0..5 (+4% Bazaar discount + 20 starting brass per lvl)
  salvageCranes: number;  // 0..5 (+8% salvage brass yield per lvl)
}

export interface SaveData {
  schemaVersion: number;
  updatedAt: number;
  onboardingCompleted: boolean;
  settings: UserSettings;
  removeAdsOwned: boolean;
  guildBrass: number;
  guildXp: number;
  unlockedLocomotives: string[];
  maxCouplingTier: number; // 0..2 (+0, +1, +2 extra carriages up to 7)
  unlockedBlueprintPacks: number; // 0..3
  workshop: DrydockWorkshopLevels;
  discoveredItemIds: string[];
  claimedAchievements: string[];
  claimedContracts: string[];
  dailyRewardDay: number; // 0..6 (next day index to claim)
  lastDailyClaimDate: string | null; // YYYY-MM-DD
  lastActiveTimestamp: number; // For offline Bazaar Trade Brass calculation
  lastInterstitialTimestamp: number;
  stats: PlayerStats;
  activeRun: ActiveRunState | null;
  dailyCompletedDate: string | null;
}
