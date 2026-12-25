import type { FoleySfxId, RadioVoId } from '../audio/foleyAudio';
import {
  BIOMES,
  LOCOMOTIVE_BY_ID,
  ORDER_BY_ID,
  RELIC_BY_ID,
  TURRET_BY_ID,
} from '../data/catalog';
import type {
  ActiveRunState,
  ConvoyStance,
  ConvoySynergySnapshot,
  DrydockWorkshopLevels,
  EliteModifier,
  EnemyArchetype,
  EnemySpriteId,
  LaneHazardKind,
  MapNode,
  OrderDef,
} from '../data/types';
import { SeededRng } from './rng';
import { evaluateConvoySynergies } from './synergyEngine';

export const WORLD_W = 450;
export const WORLD_H = 800;
export const LANE_XS: Record<-1 | 0 | 1, number> = {
  [-1]: 132,
  [0]: 225,
  [1]: 318,
};

export interface BossSubsystems {
  leftPodHp: number;
  leftPodMaxHp: number;
  rightPlowHp: number;
  rightPlowMaxHp: number;
}

export interface LaneHazard {
  id: number;
  kind: LaneHazardKind;
  lane: -1 | 0 | 1;
  x: number;
  y: number;
  radius: number;
  hp: number;
  triggered: boolean;
  pulse: number;
}

export interface EnemyUnit {
  id: number;
  sprite: EnemySpriteId;
  archetype: EnemyArchetype;
  eliteModifier?: EliteModifier;
  name: string;
  isBoss: boolean;
  isElite: boolean;
  bossPhase: 1 | 2 | 3;
  subsystems?: BossSubsystems;
  frontShieldActive?: boolean;
  beamTelegraphTimer?: number;
  beamTargetX?: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  angle: number;
  radius: number;
  hp: number;
  maxHp: number;
  armor: number;
  fireCooldown: number;
  fireInterval: number;
  damage: number;
  brassReward: number;
  hitFlash: number;
  hitKnockX: number;
  hitKnockY: number;
  ramming: boolean;
  telegraphTimer: number;
  telegraphX: number;
  telegraphY: number;
  spawnScale: number;
}

export interface Projectile {
  id: number;
  fromPlayer: boolean;
  kind: 'ballista' | 'blaster' | 'mortar' | 'mirror' | 'ram' | 'enemy_shot' | 'enemy_mortar';
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  damage: number;
  isCrit?: boolean;
  aoeRadius: number;
  armorShred: number;
  life: number;
  maxLife: number;
  trailTick: number;
}

export interface FlyingBrassCoin {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
}

export interface VfxParticle {
  active: boolean;
  kind: 'sand' | 'steam' | 'explosion' | 'water' | 'spark' | 'heat_trail';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  endSize: number;
  alpha: number;
  age: number;
  life: number;
  rot: number;
  vRot: number;
  flipbookRow: number;
}

export interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  age: number;
  life: number;
}

export interface MuzzleFlash {
  x: number;
  y: number;
  angle: number;
  color: string;
  size: number;
  age: number;
  life: number;
}

export interface ScorchedCrater {
  x: number;
  y: number;
  radius: number;
  alpha: number;
}

export interface DesertProp {
  sprite: 'prop_mesa' | 'prop_spire' | 'prop_ruin_wall';
  x: number;
  y: number;
  scale: number;
  rot: number;
}

export interface FloatingCallout {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  text: string;
  color: string;
  age: number;
  life: number;
  scale: number;
}

export interface CombatCallbacks {
  onSfx?: (id: FoleySfxId, volume?: number, pan?: number) => void;
  onRadio?: (id: RadioVoId, urgent?: boolean) => void;
  onHaptic?: (style: 'light' | 'medium' | 'heavy') => void;
  onCoolingLoopTriggered?: () => void;
  onOrderPlayed?: () => void;
  onRamKill?: () => void;
  onCarriageReordered?: () => void;
  onBoulderRam?: () => void;
  onMortarDodged?: () => void;
  onBossPodDestroyed?: () => void;
  onOverheatVent?: () => void;
}

export interface CarriagePose {
  x: number;
  y: number;
  tilt: number;
}

export interface CombatSnapshot {
  status: 'active' | 'victory' | 'defeat';
  timeElapsed: number;
  duneScroll: number;
  windAngle: number;
  steam: number;
  maxSteam: number;
  water: number;
  maxWater: number;
  coal: number;
  lowCoalWarning: boolean;
  hullHp: number;
  hullMaxHp: number;
  waveIndex: number;
  totalWaves: number;
  enemiesRemaining: number;
  focusX: number;
  focusY: number;
  focusActive: boolean;
  laneIndex: -1 | 0 | 1;
  stance: ConvoyStance;
  locoX: number;
  locoY: number;
  locoTilt: number;
  locoLungeY: number;
  carriageCoords: CarriagePose[];
  ultimateCharge: number; // 0..100
  ultimateName: string;
  overheatProgress: number; // 0..1 towards auto Steam Vent Blast!
  slipstreamTimer: number;
  bossIntroTimer: number;
  speedMultiplier: 1 | 1.5;
  tacticalSlowMo: boolean;
  handOrderIds: string[];
  drawPileCount: number;
  discardPileCount: number;
  activeBuffs: {
    sandBrakeTimer: number;
    dustScreenTimer: number;
    overpressureTimer: number;
    ramSurgeTimer: number;
    sailTackTimer: number;
    focusSalvoTimer: number;
    firstOrderBonusReady: boolean;
  };
  synergy: ConvoySynergySnapshot;
  enemies: EnemyUnit[];
  hazards: LaneHazard[];
  projectiles: Projectile[];
  particles: VfxParticle[];
  shockwaves: ShockwaveRing[];
  muzzleFlashes: MuzzleFlash[];
  brassCoins: FlyingBrassCoin[];
  craters: ScorchedCrater[];
  props: DesertProp[];
  callouts: FloatingCallout[];
  hitstopTimer: number;
  shakeTimer: number;
  shakeIntensity: number;
  brassEarned: number;
  enemiesKilled: number;
  bossDefeated: boolean;
  isBossFight: boolean;
  bossName: string;
  bossPhase: 1 | 2 | 3;
}

const MAX_PARTICLES = 220;

const LOCO_ULTIMATE_NAMES: Record<string, string> = {
  loco_rammer: 'Juggernaut Ram',
  loco_glider: 'Sirocco Gale',
  loco_solar: 'Zenith Mirror',
  loco_hauler: 'Salvage Rain',
  loco_siege: 'Citadel Bombard',
};

export class CombatEngine {
  readonly run: ActiveRunState;
  readonly node: MapNode;
  readonly callbacks: CombatCallbacks;
  private readonly workshop: DrydockWorkshopLevels;
  private rng: SeededRng;
  private nextEntityId = 1;

  status: 'active' | 'victory' | 'defeat' = 'active';
  timeElapsed = 0;
  duneScroll = 0;
  windAngle = -0.35;

  steam = 40;
  maxSteam = 100;
  waveIndex = 0;
  totalWaves = 3;
  waveSpawnTimer = 0.85;
  enemiesPerWave = 3;

  focusX = WORLD_W * 0.5;
  focusY = 145;
  focusActive = false;

  // Articulated 3-lane Convoy Steering, Formation Stance & Snake-Follow Physics!
  laneIndex: -1 | 0 | 1 = 0;
  stance: ConvoyStance = 'tight';
  locoX = LANE_XS[0];
  locoY = 256;
  locoTilt = 0;
  locoLungeY = 0;
  carriageTargetY: number[] = [];
  carriageCoords: CarriagePose[] = [];
  private visualYByUid = new Map<string, number>();
  private visualXByUid = new Map<string, number>();

  // Locomotive Signature Throttle Ultimate, Overheat Risk-Reward & Battle Speed Controls
  ultimateCharge = 25;
  readonly ultimateName: string;
  overheatTimer = 0;
  slipstreamTimer = 0;
  bossIntroTimer = 0;
  speedMultiplier: 1 | 1.5 = 1;
  tacticalSlowMo = false;
  private ultRadioFired = false;
  private lowHullRadioFired = false;
  private hazardSpawnTimer = 2.6;
  private damageSmokeAccum = 0;

  synergy: ConvoySynergySnapshot;
  enemies: EnemyUnit[] = [];
  hazards: LaneHazard[] = [];
  projectiles: Projectile[] = [];
  particles: VfxParticle[] = [];
  shockwaves: ShockwaveRing[] = [];
  muzzleFlashes: MuzzleFlash[] = [];
  brassCoins: FlyingBrassCoin[] = [];
  craters: ScorchedCrater[] = [];
  props: DesertProp[] = [];
  callouts: FloatingCallout[] = [];

  drawPile: string[] = [];
  handOrderIds: string[] = [];
  discardPile: string[] = [];
  maxHandSize = 4;

  sandBrakeTimer = 0;
  sandBrakeReduction = 0.45;
  dustScreenTimer = 0;
  dustScreenMiss = 0.65;
  overpressureTimer = 0;
  overpressureFireBonus = 0.4;
  ramSurgeTimer = 0;
  ramSurgeMult = 1.0;
  sailTackTimer = 0;
  sailTackSpeedBonus = 0.4;
  focusSalvoTimer = 0;
  focusSalvoBonus = 0.55;
  firstOrderBonusReady = false;

  hitstopTimer = 0;
  shakeTimer = 0;
  shakeIntensity = 0;
  private wakeAccum = 0;
  private loopFxAccum = 0;
  private loopAchNotified = false;
  private siegeNoseCooldown = 1.8;

  brassEarned = 0;
  enemiesKilled = 0;
  bossDefeated = false;
  bossPhase: 1 | 2 | 3 = 1;
  readonly isBossFight: boolean;
  readonly bossName: string;

  constructor(
    run: ActiveRunState,
    node: MapNode,
    callbacks: CombatCallbacks = {},
    workshop: DrydockWorkshopLevels = { hullPlating: 0, boilerTuning: 0, bazaarCharter: 0, salvageCranes: 0 },
  ) {
    this.run = run;
    this.node = node;
    this.callbacks = callbacks;
    this.workshop = workshop;
    this.rng = new SeededRng((run.seed ^ node.seedOffset ^ 0x9b31) >>> 0);
    this.isBossFight = node.type === 'boss';
    const biome = BIOMES[run.biomeIndex % BIOMES.length];
    this.bossName = biome.bossName;
    this.ultimateName = LOCO_ULTIMATE_NAMES[run.locomotiveId] ?? 'Full Steam';

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        kind: 'sand',
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 16,
        endSize: 40,
        alpha: 0,
        age: 0,
        life: 1,
        rot: 0,
        vRot: 0,
        flipbookRow: 0,
      });
    }

    const propTypes: DesertProp['sprite'][] = ['prop_mesa', 'prop_spire', 'prop_ruin_wall'];
    for (let i = 0; i < 6; i++) {
      const left = i % 2 === 0;
      this.props.push({
        sprite: this.rng.pick(propTypes),
        x: left ? this.rng.int(16, 54) : this.rng.int(WORLD_W - 54, WORLD_W - 16),
        y: (i / 6) * (WORLD_H + 160) - 80,
        scale: 0.72 + this.rng.next() * 0.42,
        rot: (this.rng.next() - 0.5) * 0.36,
      });
    }

    this.synergy = evaluateConvoySynergies(this.run);
    this.recomputeConvoyLayout(true);

    let startSteam = 40;
    let startWater = 0;
    for (const relId of this.run.relicIds) {
      const r = RELIC_BY_ID[relId];
      if (!r) continue;
      if (r.passiveKey === 'starting_steam') startSteam += r.magnitude;
      if (r.passiveKey === 'starting_water') startWater += r.magnitude;
      if (r.passiveKey === 'extra_draw') this.maxHandSize = Math.min(5, this.maxHandSize + r.magnitude);
      if (r.passiveKey === 'first_salvo_double') this.firstOrderBonusReady = true;
      if (r.id === 'rel_34') startSteam += 25;
    }
    this.steam = Math.min(this.maxSteam, startSteam);
    if (startWater > 0) {
      this.run.water = Math.min(this.run.maxWater, this.run.water + startWater);
    }

    if (this.isBossFight) {
      this.totalWaves = 2;
      this.enemiesPerWave = 3;
    } else if (node.type === 'elite') {
      this.totalWaves = 3;
      this.enemiesPerWave = 3 + Math.floor(run.difficultyTier / 4);
    } else {
      this.totalWaves = 3;
      this.enemiesPerWave = 3 + Math.floor((run.biomeIndex + 1) / 2);
    }

    this.drawPile = this.rng.shuffle(this.run.deckOrderIds);
    for (let i = 0; i < this.maxHandSize; i++) {
      this.drawOneOrder();
    }

    for (const car of this.run.carriages) {
      car.fireCooldown = 0.2 + this.rng.next() * 0.28;
      car.overdriveTimer = 0;
      car.shieldTimer = 0;
      car.recoil = 0;
      car.turretAngle = 0;
    }

    if (this.isBossFight) {
      this.bossIntroTimer = 2.2;
      this.callbacks.onRadio?.('boss_incoming', true);
    } else {
      this.callbacks.onRadio?.('combat_start', false);
    }

    // Seed an opening interactive desert lane hazard so 3-lane tactics shine immediately!
    this.spawnLaneHazard(this.rng.next() < 0.5 ? 'boulder' : 'slipstream', this.rng.pick([-1, 1] as const), 76);

    this.spawnNextWave();
  }

  private panForX(x: number): number {
    return ((x / WORLD_W) * 2 - 1) * 0.72;
  }

  /** Steer articulated convoy into Left (-1), Center (0), or Right (+1) dune lane! */
  steerLane(delta: -1 | 1): boolean {
    const next = Math.max(-1, Math.min(1, this.laneIndex + delta)) as -1 | 0 | 1;
    if (next === this.laneIndex) return false;
    this.laneIndex = next;
    this.emitBurst('sand', this.locoX, this.locoY + 18, 6, 48);
    this.callbacks.onSfx?.('coupling_clang', 0.55, this.panForX(LANE_XS[next]));
    this.callbacks.onHaptic?.('light');
    return true;
  }

  setLane(lane: -1 | 0 | 1): void {
    if (lane === this.laneIndex) return;
    this.laneIndex = lane;
    this.emitBurst('sand', this.locoX, this.locoY + 18, 5, 44);
    this.callbacks.onSfx?.('coupling_clang', 0.5, this.panForX(LANE_XS[lane]));
    this.callbacks.onHaptic?.('light');
  }

  toggleSpeed(): 1 | 1.5 {
    this.speedMultiplier = this.speedMultiplier === 1 ? 1.5 : 1;
    this.callbacks.onSfx?.('tablet_press', 0.65, 0);
    return this.speedMultiplier;
  }

  /** Cycle 1-Tap Mechanical Formation Stance: Tight Draft -> Broadside S-Curve -> Wedge Ram */
  cycleStance(): ConvoyStance {
    const order: ConvoyStance[] = ['tight', 'broadside', 'wedge'];
    const idx = order.indexOf(this.stance);
    this.stance = order[(idx + 1) % order.length];
    const label =
      this.stance === 'tight'
        ? 'TIGHT DRAFT (+ARMOR)'
        : this.stance === 'broadside'
          ? 'BROADSIDE (+22% ROF)'
          : 'WEDGE RAM (+35% RAM)';
    this.addCallout(this.locoX, this.locoY - 34, label, '#FFD87A', 1.12);
    this.addShockwave(this.locoX, this.locoY + 18, 56, '#E8AD44');
    this.callbacks.onSfx?.('coupling_clang', 0.72, 0);
    this.callbacks.onRadio?.('stance', false);
    this.callbacks.onHaptic?.('light');
    return this.stance;
  }

  private spawnLaneHazard(kind: LaneHazardKind, lane: -1 | 0 | 1, y: number = -54): void {
    this.hazards.push({
      id: this.nextEntityId++,
      kind,
      lane,
      x: LANE_XS[lane],
      y,
      radius: kind === 'quicksand' ? 40 : kind === 'slipstream' ? 34 : kind === 'sand_mine' ? 22 : 28,
      hp: kind === 'boulder' ? 40 : 1,
      triggered: false,
      pulse: this.rng.next() * Math.PI * 2,
    });
    if (this.hazards.length > 10) this.hazards.shift();
  }

  /** Pull the Lead Locomotive's Signature Throttle Ultimate Lever at 100% Charge! */
  triggerLocomotiveUltimate(): boolean {
    if (this.status !== 'active' || this.ultimateCharge < 100) return false;
    this.ultimateCharge = 0;
    this.ultRadioFired = false;
    const locoId = this.run.locomotiveId;
    this.hitstopTimer = 0.04;
    this.shakeTimer = 0.36;
    this.shakeIntensity = 9;
    this.callbacks.onSfx?.('boss_steam_roar', 1.0, 0);
    this.callbacks.onHaptic?.('heavy');

    if (locoId === 'loco_rammer') {
      this.ramSurgeTimer = Math.max(this.ramSurgeTimer, 5);
      this.ramSurgeMult = 2.6;
      this.locoLungeY = -48;
      this.addShockwave(this.locoX, this.locoY - 35, 165, '#FFAE34');
      this.emitBurst('explosion', this.locoX, this.locoY - 30, 14, 92);
      const dmg = Math.round(this.synergy.totalRamDamage * 2.4);
      for (const e of [...this.enemies]) {
        if (Math.abs(e.x - this.locoX) < 135 || Math.hypot(e.x - this.locoX, e.y - this.locoY) < 190) {
          this.damageEnemy(e, dmg, 14, true);
        }
      }
      this.addCallout(this.locoX, this.locoY - 46, 'JUGGERNAUT RAM!', '#FFCA4B', 1.35);
    } else if (locoId === 'loco_glider') {
      this.sailTackTimer = Math.max(this.sailTackTimer, 7);
      this.sailTackSpeedBonus = 0.75;
      this.dustScreenTimer = Math.max(this.dustScreenTimer, 6);
      this.dustScreenMiss = 0.92;
      this.overpressureTimer = Math.max(this.overpressureTimer, 6);
      this.overpressureFireBonus = 0.85;
      this.emitBurst('sand', this.locoX, this.locoY + 30, 22, 120);
      this.addShockwave(this.locoX, this.locoY, 155, '#F5DC93');
      this.addCallout(this.locoX, this.locoY - 40, 'SIROCCO GALE!', '#FFE89E', 1.35);
    } else if (locoId === 'loco_solar') {
      this.steam = Math.min(this.maxSteam, this.steam + 38);
      for (const e of [...this.enemies]) {
        this.emitBurst('explosion', e.x, e.y, 8, 56);
        this.addShockwave(e.x, e.y, 72, '#FFF09E');
        this.damageEnemy(e, 115, 14, false);
      }
      this.addCallout(this.locoX, this.locoY - 40, 'ZENITH MIRROR!', '#FFF2A6', 1.35);
    } else if (locoId === 'loco_hauler') {
      const heal = 90;
      this.run.hullHp = Math.min(this.run.hullMaxHp, this.run.hullHp + heal);
      const brass = Math.round(45 * this.synergy.salvageMult);
      this.brassEarned += brass;
      this.run.tradeBrass += brass;
      for (const e of [...this.enemies]) {
        this.damageEnemy(e, 70, 8, false);
      }
      this.addShockwave(this.locoX, this.locoY, 140, '#52D18C');
      this.addCallout(this.locoX, this.locoY - 40, `+${heal} HULL · +${brass}B`, '#7AF0B0', 1.3);
    } else {
      // Dreadspire Siege Crawler — Triple Citadel Bombard!
      for (const lx of [LANE_XS[-1], LANE_XS[0], LANE_XS[1]]) {
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: true,
          kind: 'mortar',
          x: this.locoX,
          y: this.locoY - 22,
          vx: (lx - this.locoX) * 1.6,
          vy: (155 - this.locoY) * 1.6,
          targetX: lx,
          targetY: 155,
          damage: 135,
          aoeRadius: 96,
          armorShred: 16,
          life: 0,
          maxLife: 0.58,
          trailTick: 0,
        });
      }
      this.addCallout(this.locoX, this.locoY - 42, 'CITADEL BOMBARD!', '#FF9142', 1.35);
    }
    return true;
  }

  private recomputeConvoyLayout(snapImmediately: boolean = false): void {
    const n = this.run.carriages.length;
    const spacing = Math.min(68, Math.max(50, 336 / Math.max(3, n)));
    const totalLen = spacing * n;
    this.locoY = Math.max(204, Math.min(266, 424 - totalLen * 0.5));
    this.carriageTargetY = this.run.carriages.map((car, idx) => {
      const ty = this.locoY + (idx + 1) * spacing;
      if (snapImmediately || !this.visualYByUid.has(car.uid)) {
        this.visualYByUid.set(car.uid, ty);
        this.visualXByUid.set(car.uid, this.locoX);
      }
      return ty;
    });
    this.carriageCoords = this.run.carriages.map((car, idx) => ({
      x: this.visualXByUid.get(car.uid) ?? this.locoX,
      y: this.visualYByUid.get(car.uid) ?? this.carriageTargetY[idx],
      tilt: 0,
    }));
  }

  reorderCarriage(fromIndex: number, toIndex: number): boolean {
    const n = this.run.carriages.length;
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= n ||
      toIndex >= n ||
      fromIndex === toIndex
    ) {
      return false;
    }
    const [moved] = this.run.carriages.splice(fromIndex, 1);
    this.run.carriages.splice(toIndex, 0, moved);
    this.synergy = evaluateConvoySynergies(this.run);
    this.recomputeConvoyLayout(false);

    const ty = this.carriageTargetY[toIndex] ?? this.locoY + 60;
    this.emitBurst('steam', this.locoX, ty - 22, 8, 52);
    this.addShockwave(this.locoX, ty, 50, '#3DE0D5');
    this.addCallout(this.locoX, ty - 16, 'RE-COUPLED!', '#FFD666', 1.18);
    this.callbacks.onSfx?.('coupling_clang', 0.95, this.panForX(this.locoX));
    this.callbacks.onHaptic?.('medium');
    this.callbacks.onCarriageReordered?.();
    if (this.synergy.coolingLoopCount > 0 && !this.loopAchNotified) {
      this.loopAchNotified = true;
      this.callbacks.onCoolingLoopTriggered?.();
      this.callbacks.onRadio?.('loop_locked', false);
    }
    return true;
  }

  setFocusTarget(worldX: number, worldY: number): void {
    this.focusX = Math.max(24, Math.min(WORLD_W - 24, worldX));
    this.focusY = Math.max(40, Math.min(WORLD_H - 190, worldY));
    this.focusActive = true;
    this.addShockwave(this.focusX, this.focusY, 36, '#F5C453');
    this.callbacks.onSfx?.('focus_lock', 0.65, this.panForX(this.focusX));
    this.callbacks.onHaptic?.('light');
  }

  canPlayOrder(orderId: string): boolean {
    const def = ORDER_BY_ID[orderId];
    if (!def || this.status !== 'active') return false;
    return this.steam >= def.steamCost && this.run.water >= def.waterCost;
  }

  playOrder(
    handIndex: number,
    targetCarriageIndex: number = 0,
    targetX: number = this.focusX,
    targetY: number = this.focusY,
  ): boolean {
    if (this.status !== 'active') return false;
    const orderId = this.handOrderIds[handIndex];
    const def = orderId ? ORDER_BY_ID[orderId] : undefined;
    if (!def) return false;
    if (this.steam < def.steamCost || this.run.water < def.waterCost) {
      return false;
    }

    this.steam = Math.max(0, this.steam - def.steamCost);
    this.run.water = Math.max(0, this.run.water - def.waterCost);
    this.ultimateCharge = Math.min(100, this.ultimateCharge + 9);

    const amp = this.firstOrderBonusReady ? 1.75 : 1.0;
    this.firstOrderBonusReady = false;
    const power = Math.round(def.power * amp);
    const dur = def.durationSec;

    this.applyOrderEffect(def, power, dur, targetCarriageIndex, targetX, targetY);

    this.handOrderIds.splice(handIndex, 1);
    this.discardPile.push(orderId);
    this.drawOneOrder();
    if (def.id === 'ord_57' && this.handOrderIds.length < 5) {
      this.drawOneOrder();
    }

    this.callbacks.onSfx?.('card_deal', 0.55, 0);
    this.callbacks.onOrderPlayed?.();
    this.callbacks.onHaptic?.('medium');
    return true;
  }

  private applyOrderEffect(
    def: OrderDef,
    power: number,
    dur: number,
    carIdx: number,
    tx: number,
    ty: number,
  ): void {
    const clampedIdx = Math.max(0, Math.min(this.run.carriages.length - 1, carIdx));
    const carCoord = this.carriageCoords[clampedIdx] ?? { x: this.locoX, y: this.locoY + 55, tilt: 0 };

    switch (def.effectKind) {
      case 'divert_power': {
        const car = this.run.carriages[clampedIdx];
        if (car) car.overdriveTimer = Math.max(car.overdriveTimer, dur);
        this.emitBurst('steam', carCoord.x, carCoord.y, 9, 54);
        this.addShockwave(carCoord.x, carCoord.y, 58, '#FFB84D');
        this.addCallout(carCoord.x, carCoord.y - 24, `OVERDRIVE +${power}%`, '#FFB84D', 1.15);
        this.callbacks.onSfx?.('valve_hiss', 0.92, this.panForX(carCoord.x));
        break;
      }
      case 'coupling_surge': {
        for (let i = Math.max(0, clampedIdx - 1); i <= Math.min(this.run.carriages.length - 1, clampedIdx + 1); i++) {
          this.run.carriages[i].overdriveTimer = Math.max(this.run.carriages[i].overdriveTimer, dur);
          const cc = this.carriageCoords[i];
          if (cc) {
            this.emitBurst('steam', cc.x, cc.y, 7, 50);
            this.addShockwave(cc.x, cc.y, 50, '#FFD068');
          }
        }
        this.addCallout(carCoord.x, carCoord.y - 24, 'COUPLING SURGE!', '#FFD068', 1.2);
        this.callbacks.onSfx?.('valve_hiss', 1.0, this.panForX(carCoord.x));
        break;
      }
      case 'sand_brake': {
        this.sandBrakeTimer = Math.max(this.sandBrakeTimer, dur);
        this.sandBrakeReduction = Math.min(0.85, power / 100);
        this.emitBurst('sand', this.locoX, this.locoY + 70, 14, 76);
        this.addShockwave(this.locoX, this.locoY + 50, 96, '#E3B66B');
        for (const e of this.enemies) {
          e.vx *= 0.2;
          e.vy *= 0.2;
          e.fireCooldown += 1.05;
        }
        this.addCallout(this.locoX, this.locoY - 30, `ANCHORED -${power}%`, '#E3B66B', 1.15);
        this.callbacks.onSfx?.('coupling_clang', 1.0, 0);
        break;
      }
      case 'dust_screen': {
        this.dustScreenTimer = Math.max(this.dustScreenTimer, dur);
        this.dustScreenMiss = Math.min(0.88, power / 100);
        this.emitBurst('sand', tx, ty, 18, 98);
        this.emitBurst('sand', this.locoX, this.locoY + 40, 14, 86);
        for (const e of this.enemies) {
          if (def.id === 'ord_17' || def.id === 'ord_38' || def.id === 'ord_65') {
            this.damageEnemy(e, Math.round(power * 0.55), 4, false);
          }
        }
        this.addCallout(this.locoX, this.locoY - 26, 'DUST SCREEN!', '#F4C97A', 1.15);
        this.callbacks.onSfx?.('sand_blaster', 0.95, 0);
        break;
      }
      case 'overpressurize': {
        this.steam = Math.min(this.maxSteam, this.steam + power);
        this.overpressureTimer = Math.max(this.overpressureTimer, dur);
        this.overpressureFireBonus = Math.min(0.85, 0.35 + power * 0.006);
        this.emitBurst('steam', this.locoX, this.locoY, 12, 66);
        this.addShockwave(this.locoX, this.locoY, 72, '#FF9F43');
        this.addCallout(this.locoX, this.locoY - 28, `+${power} STEAM!`, '#FF9F43', 1.2);
        this.callbacks.onSfx?.('valve_hiss', 1.0, 0);
        break;
      }
      case 'vent_condenser': {
        this.run.water = Math.min(this.run.maxWater, this.run.water + power);
        for (const c of this.run.carriages) c.fireCooldown = Math.min(c.fireCooldown, 0.05);
        this.emitBurst('water', this.locoX, this.locoY + 50, 12, 62);
        this.addShockwave(this.locoX, this.locoY + 50, 70, '#40DDD5');
        this.addCallout(this.locoX, this.locoY - 24, `+${power} WATER`, '#3DB5B0', 1.15);
        this.callbacks.onSfx?.('water_condense', 0.95, 0);
        break;
      }
      case 'cooling_flush': {
        const loopBoost = 1 + this.synergy.coolingLoopCount * 0.35;
        const gain = Math.round(power * loopBoost);
        this.steam = Math.min(this.maxSteam, this.steam + gain);
        this.run.water = Math.min(this.run.maxWater, this.run.water + gain);
        this.overpressureTimer = Math.max(this.overpressureTimer, dur);
        this.emitBurst('water', this.locoX, this.locoY + 35, 12, 68);
        this.emitBurst('steam', this.locoX, this.locoY + 80, 12, 68);
        this.addShockwave(this.locoX, this.locoY + 55, 86, '#48D1CC');
        this.addCallout(this.locoX, this.locoY - 24, `LOOP +${gain} S/W`, '#48D1CC', 1.2);
        this.callbacks.onSfx?.('water_condense', 1.0, 0);
        break;
      }
      case 'ram_surge': {
        this.ramSurgeTimer = Math.max(this.ramSurgeTimer, dur);
        this.ramSurgeMult = 1 + power / 100;
        this.locoLungeY = -42;
        this.shakeTimer = 0.28;
        this.shakeIntensity = 8;
        this.emitBurst('sand', this.locoX, this.locoY - 32, 16, 86);
        this.addShockwave(this.locoX, this.locoY - 28, 124, '#FFAE34');
        const coalScale = this.run.coal < 25 ? 0.8 : 1.0;
        const ramDmg = Math.round(this.synergy.totalRamDamage * this.ramSurgeMult * coalScale);
        let hitAny = false;
        for (const e of [...this.enemies]) {
          const dist = Math.hypot(e.x - this.locoX, e.y - (this.locoY - 35));
          if (dist < 190) {
            this.damageEnemy(e, ramDmg, 10, true);
            e.y -= 38;
            hitAny = true;
          }
        }
        if (hitAny) this.hitstopTimer = 0.04;
        this.addCallout(this.locoX, this.locoY - 42, `RAM ${ramDmg}!`, '#FFAA33', 1.3);
        this.callbacks.onSfx?.('ram_impact', 1.0, this.panForX(this.locoX));
        this.callbacks.onHaptic?.('heavy');
        break;
      }
      case 'broadside_volley': {
        this.shakeTimer = 0.24;
        this.shakeIntensity = 6;
        this.emitBurst('explosion', tx, ty, 11, 74);
        this.addCrater(tx, ty, 38);
        this.addShockwave(tx, ty, 132, '#FF7B29');
        for (const e of [...this.enemies]) {
          const d = Math.hypot(e.x - tx, e.y - ty);
          const falloff = d < 140 ? 1.0 : d < 240 ? 0.65 : 0.4;
          this.damageEnemy(e, Math.round(power * falloff), 6, false);
        }
        this.addCallout(tx, ty - 22, `BROADSIDE ${power}`, '#FF7B29', 1.2);
        this.callbacks.onSfx?.('mortar_thump', 1.0, this.panForX(tx));
        break;
      }
      case 'mortar_barrage': {
        const count = power > 130 ? 4 : 3;
        for (let i = 0; i < count; i++) {
          const sx = Math.max(44, Math.min(WORLD_W - 44, tx + (i - (count - 1) / 2) * 58));
          const sy = Math.max(60, Math.min(WORLD_H - 220, ty + (i % 2 === 0 ? -18 : 22)));
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: true,
            kind: 'mortar',
            x: this.locoX,
            y: this.locoY + 45,
            vx: (sx - this.locoX) * 1.48,
            vy: (sy - (this.locoY + 45)) * 1.48,
            targetX: sx,
            targetY: sy,
            damage: Math.round(power / Math.max(1.8, count * 0.65)),
            aoeRadius: 80,
            armorShred: 9,
            life: 0,
            maxLife: 0.65,
            trailTick: 0,
          });
        }
        this.addCallout(tx, ty - 26, 'MORTAR BARRAGE!', '#FF8A33', 1.2);
        this.callbacks.onSfx?.('mortar_thump', 1.0, this.panForX(tx));
        break;
      }
      case 'hull_patch': {
        const before = this.run.hullHp;
        this.run.hullHp = Math.min(this.run.hullMaxHp, this.run.hullHp + power);
        const healed = Math.round(this.run.hullHp - before);
        for (const c of this.run.carriages) c.shieldTimer = Math.max(c.shieldTimer, dur);
        this.emitBurst('spark', carCoord.x, carCoord.y, 12, 48);
        this.addShockwave(this.locoX, this.locoY + 35, 76, '#52D18C');
        this.addCallout(this.locoX, this.locoY - 20, `+${Math.max(healed, power)} HULL`, '#52D18C', 1.15);
        this.callbacks.onSfx?.('repair_rivet', 0.95, 0);
        break;
      }
      case 'scrap_magnet': {
        const craneBonus = 1 + this.workshop.salvageCranes * 0.08;
        const brassGain = Math.round((14 + power * 0.36) * this.synergy.salvageMult * craneBonus);
        this.brassEarned += brassGain;
        this.run.tradeBrass += brassGain;
        for (const e of [...this.enemies]) this.damageEnemy(e, power, 5, false);
        this.emitBurst('spark', this.locoX, this.locoY + 20, 14, 68);
        this.addShockwave(this.locoX, this.locoY + 20, 98, '#F4C95D');
        this.addCallout(this.locoX, this.locoY - 32, `+${brassGain} BRASS`, '#F4C95D', 1.2);
        this.callbacks.onSfx?.('coupling_clang', 0.9, 0);
        break;
      }
      case 'sail_tack': {
        this.sailTackTimer = Math.max(this.sailTackTimer, dur);
        this.sailTackSpeedBonus = power / 100;
        this.emitBurst('sand', this.locoX, this.locoY + 90, 12, 72);
        this.addShockwave(this.locoX, this.locoY + 60, 78, '#F7E7C4');
        this.addCallout(this.locoX, this.locoY - 26, `SAIL TACK +${power}%`, '#F7E7C4', 1.15);
        this.callbacks.onSfx?.('valve_hiss', 0.78, 0);
        break;
      }
      case 'focus_salvo': {
        this.focusX = tx;
        this.focusY = ty;
        this.focusActive = true;
        this.focusSalvoTimer = Math.max(this.focusSalvoTimer, dur);
        this.focusSalvoBonus = power / 100;
        this.addShockwave(tx, ty, 66, '#FFD666');
        if (def.id === 'ord_18' || def.id === 'ord_68') {
          this.emitBurst('explosion', tx, ty, 8, 56);
          for (const e of [...this.enemies]) {
            if (Math.hypot(e.x - tx, e.y - ty) < 110) this.damageEnemy(e, power, 10, false);
          }
        }
        this.addCallout(tx, ty - 24, `FOCUS +${power}%`, '#FFD666', 1.2);
        this.callbacks.onSfx?.('focus_lock', 0.95, this.panForX(tx));
        break;
      }
    }
  }

  private drawOneOrder(): void {
    if (this.drawPile.length === 0) {
      if (this.discardPile.length === 0) return;
      this.drawPile = this.rng.shuffle(this.discardPile);
      this.discardPile = [];
    }
    const next = this.drawPile.pop();
    if (next) this.handOrderIds.push(next);
  }

  applyEmergencyHullPatch(): void {
    const heal = Math.round(this.run.hullMaxHp * 0.45);
    this.run.hullHp = Math.min(this.run.hullMaxHp, this.run.hullHp + heal);
    this.run.water = Math.min(this.run.maxWater, this.run.water + 30);
    this.run.emergencyPatchUsed = true;
    if (this.status === 'defeat') this.status = 'active';
    this.emitBurst('water', this.locoX, this.locoY, 14, 72);
    this.addShockwave(this.locoX, this.locoY, 96, '#3DB5B0');
    this.addCallout(this.locoX, this.locoY - 30, `OASIS PATCH +${heal}`, '#3DB5B0', 1.25);
    this.callbacks.onSfx?.('repair_rivet', 1.0, 0);
  }

  step(rawDt: number): void {
    if (this.status !== 'active') return;
    // Apply Tactical Slow-Mo (0.25x while aiming an Order!) or 1x / 1.5x battle speed
    const timeScale = this.tacticalSlowMo ? 0.25 : this.speedMultiplier;
    const dt = Math.min(0.05, Math.max(0.001, rawDt)) * timeScale;

    this.updateParticles(dt);
    this.updateCallouts(dt);
    this.updateShockwavesAndFlashes(dt);

    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - rawDt);
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
      return;
    }

    this.timeElapsed += dt;
    if (this.bossIntroTimer > 0) this.bossIntroTimer = Math.max(0, this.bossIntroTimer - rawDt);
    if (this.slipstreamTimer > 0) this.slipstreamTimer = Math.max(0, this.slipstreamTimer - dt);
    this.windAngle = -0.35 + Math.sin(this.timeElapsed * 0.45) * 0.28;

    // Articulated Lead Locomotive Steering + Formation Stance Sway + Snake-Trailer Carriage Following!
    const coalMult = this.run.coal < 25 ? (this.stance === 'tight' ? 0.92 : 0.8) : 1.0;
    const inQuicksand = this.hazards.some(
      (h) => h.kind === 'quicksand' && Math.hypot(h.x - this.locoX, h.y - this.locoY) < h.radius + 22,
    );
    const steerRate = (this.stance === 'wedge' ? 10.2 : 8.2) * coalMult * (inQuicksand ? 0.62 : 1.0);
    const targetLocoX = LANE_XS[this.laneIndex];
    const prevLocoX = this.locoX;
    this.locoX += (targetLocoX - this.locoX) * Math.min(1, dt * steerRate);
    const locoVx = (this.locoX - prevLocoX) / Math.max(0.004, dt);
    this.locoTilt = Math.max(-0.24, Math.min(0.24, locoVx * 0.0009));

    let leaderX = this.locoX;
    for (let i = 0; i < this.run.carriages.length; i++) {
      const car = this.run.carriages[i];
      const targetY = this.carriageTargetY[i] ?? this.locoY + (i + 1) * 58;
      const curY = this.visualYByUid.get(car.uid) ?? targetY;
      const nextY = curY + (targetY - curY) * Math.min(1, dt * 14);
      const curX = this.visualXByUid.get(car.uid) ?? leaderX;
      // Broadside S-Curve stance gently fans cars out for wider firing lanes!
      const sCurveOffset = this.stance === 'broadside' ? (i % 2 === 0 ? -14 : 14) : 0;
      const desiredX = Math.max(66, Math.min(WORLD_W - 66, leaderX + sCurveOffset));
      const nextX = curX + (desiredX - curX) * Math.min(1, dt * 9.5);
      const tilt = Math.max(-0.22, Math.min(0.22, (desiredX - nextX) * 0.0065));
      this.visualYByUid.set(car.uid, nextY);
      this.visualXByUid.set(car.uid, nextX);
      this.carriageCoords[i] = { x: nextX, y: nextY, tilt };
      leaderX = nextX;
    }

    const speedBoost =
      (1 +
        (this.sailTackTimer > 0 ? this.sailTackSpeedBonus : 0) +
        (this.ramSurgeTimer > 0 ? 0.35 : 0) +
        (this.slipstreamTimer > 0 ? 0.25 : 0)) *
      coalMult *
      (inQuicksand ? 0.72 : 1.0);
    const scrollRate = this.synergy.totalSpeed * 2.25 * speedBoost;
    this.duneScroll += scrollRate * dt;
    this.locoLungeY *= Math.pow(0.03, dt);

    // Update & Spawn Interactive Desert Lane Hazards!
    this.updateLaneHazards(dt, scrollRate);

    // Scroll persistent scorched craters & desert props down the dunes
    for (let i = this.craters.length - 1; i >= 0; i--) {
      this.craters[i].y += scrollRate * dt;
      this.craters[i].alpha -= dt * 0.04;
      if (this.craters[i].y > WORLD_H + 80 || this.craters[i].alpha <= 0.02) {
        this.craters.splice(i, 1);
      }
    }

    for (const prop of this.props) {
      prop.y += scrollRate * dt;
      if (prop.y > WORLD_H + 100) {
        prop.y = -90 - this.rng.next() * 80;
        const left = this.rng.next() < 0.5;
        prop.x = left ? this.rng.int(14, 52) : this.rng.int(WORLD_W - 52, WORLD_W - 14);
      }
    }

    if (this.sandBrakeTimer > 0) this.sandBrakeTimer = Math.max(0, this.sandBrakeTimer - dt);
    if (this.dustScreenTimer > 0) this.dustScreenTimer = Math.max(0, this.dustScreenTimer - dt);
    if (this.overpressureTimer > 0) this.overpressureTimer = Math.max(0, this.overpressureTimer - dt);
    if (this.ramSurgeTimer > 0) this.ramSurgeTimer = Math.max(0, this.ramSurgeTimer - dt);
    if (this.sailTackTimer > 0) this.sailTackTimer = Math.max(0, this.sailTackTimer - dt);
    if (this.focusSalvoTimer > 0) this.focusSalvoTimer = Math.max(0, this.focusSalvoTimer - dt);

    // Passive Steam, Water, Overheat Auto-Vent Weapon & Ultimate Throttle Charge
    const boilerBonus = 1 + this.workshop.boilerTuning * 0.08;
    const steamRate =
      this.synergy.totalSteamPerSec *
      boilerBonus *
      (this.overpressureTimer > 0 ? 1.4 : 1.0) *
      coalMult;
    this.steam = Math.min(this.maxSteam, this.steam + steamRate * dt);
    this.run.water = Math.min(this.run.maxWater, this.run.water + this.synergy.totalWaterPerSec * dt);
    this.ultimateCharge = Math.min(100, this.ultimateCharge + dt * 2.8);

    if (this.ultimateCharge >= 100 && !this.ultRadioFired) {
      this.ultRadioFired = true;
      this.callbacks.onRadio?.('ult_ready', false);
    }

    // Real-Time Boiler Overpressure Venting: holding 100% Steam for 2.6s blasts scalding AoE steam!
    if (this.steam >= 99) {
      this.overheatTimer += dt;
      if (this.overheatTimer >= 2.6) {
        this.overheatTimer = 0;
        this.steam = Math.max(0, this.steam - 28);
        const ventDmg = Math.round(74 * boilerBonus);
        this.emitBurst('steam', this.locoX, this.locoY + 30, 18, 118);
        this.addShockwave(this.locoX, this.locoY + 30, 175, '#FFCC66');
        this.addCallout(this.locoX, this.locoY - 38, 'STEAM VENT BLAST!', '#FFE08A', 1.25);
        this.callbacks.onSfx?.('valve_hiss', 1.0, 0);
        this.callbacks.onRadio?.('overheat_vent', false);
        this.callbacks.onOverheatVent?.();
        for (const e of [...this.enemies]) {
          if (Math.hypot(e.x - this.locoX, e.y - (this.locoY + 40)) < 210) {
            if (e.frontShieldActive) e.frontShieldActive = false;
            this.damageEnemy(e, ventDmg, 12, false);
          }
        }
      }
    } else {
      this.overheatTimer = Math.max(0, this.overheatTimer - dt * 1.6);
    }

    // Diegetic Hull Damage Smoke & Sparks below 60% / 30% Hull
    const hullRatio = this.run.hullHp / Math.max(1, this.run.hullMaxHp);
    if (hullRatio < 0.3 && !this.lowHullRadioFired) {
      this.lowHullRadioFired = true;
      this.callbacks.onRadio?.('hull_low', true);
    }
    if (hullRatio < 0.6) {
      this.damageSmokeAccum += dt;
      const interval = hullRatio < 0.3 ? 0.14 : 0.34;
      if (this.damageSmokeAccum >= interval) {
        this.damageSmokeAccum = 0;
        const c = this.carriageCoords[this.rng.int(0, Math.max(0, this.carriageCoords.length - 1))] ?? {
          x: this.locoX,
          y: this.locoY,
        };
        this.spawnParticle('explosion', c.x + (this.rng.next() - 0.5) * 18, c.y, Math.cos(this.windAngle) * 28, 36, 12, 34, hullRatio < 0.3 ? 0.58 : 0.34, 0.65, 1);
        if (hullRatio < 0.35) {
          this.spawnParticle('spark', c.x, c.y, (this.rng.next() - 0.5) * 60, -25, 5, 2, 0.9, 0.35, -1);
        }
      }
    }

    // Passive hull repair
    let hullRegen = 0;
    for (const relId of this.run.relicIds) {
      const r = RELIC_BY_ID[relId];
      if (r?.passiveKey === 'armor_regen') hullRegen += r.magnitude;
    }
    for (const c of this.run.carriages) {
      if (c.defId === 'car_31') hullRegen += 1.5;
    }
    const scrapCount = this.synergy.tagCounts['Salvage-Scrap'];
    if (scrapCount >= 6) hullRegen += 3.2;
    else if (scrapCount >= 4) hullRegen += 1.5;
    if (hullRegen > 0 && this.run.hullHp < this.run.hullMaxHp) {
      this.run.hullHp = Math.min(this.run.hullMaxHp, this.run.hullHp + hullRegen * dt);
    }

    // Churning sand wakes & boiler steam puffs
    this.wakeAccum += dt;
    if (this.wakeAccum >= 0.08) {
      this.wakeAccum = 0;
      this.spawnParticle('sand', this.locoX - 28, this.locoY + 22, -16 + Math.cos(this.windAngle) * 20, scrollRate * 0.56, 18, 42, 0.58, 0.62, 0);
      this.spawnParticle('sand', this.locoX + 28, this.locoY + 22, 16 + Math.cos(this.windAngle) * 20, scrollRate * 0.56, 18, 42, 0.58, 0.62, 0);
      const last = this.carriageCoords[this.carriageCoords.length - 1];
      if (last) {
        this.spawnParticle('sand', last.x - 20, last.y + 24, -12, scrollRate * 0.62, 19, 48, 0.52, 0.66, 0);
        this.spawnParticle('sand', last.x + 20, last.y + 24, 12, scrollRate * 0.62, 19, 48, 0.52, 0.66, 0);
      }
      this.spawnParticle('steam', this.locoX, this.locoY - 8, Math.cos(this.windAngle) * 32, 38, 13, 38, 0.45, 0.74, 1);
    }

    this.loopFxAccum += dt;
    if (this.loopFxAccum >= 0.6 && this.synergy.coolingLoopCount > 0) {
      this.loopFxAccum = 0;
      if (!this.loopAchNotified) {
        this.loopAchNotified = true;
        this.callbacks.onCoolingLoopTriggered?.();
      }
      for (const link of this.synergy.links) {
        if (!link.isCoolingLoop) continue;
        const cTo = this.carriageCoords[link.toIndex];
        if (cTo) this.spawnParticle('water', cTo.x, cTo.y - 26, 0, 14, 16, 38, 0.7, 0.56, 3);
      }
    }

    this.updateCarriagesAndTurrets(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);

    if (this.run.hullHp <= 0) {
      this.run.hullHp = 0;
      this.status = 'defeat';
      this.callbacks.onSfx?.('explosion_sand', 1.0, 0);
      return;
    }

    if (this.enemies.length === 0) {
      if (this.waveIndex < this.totalWaves) {
        this.waveSpawnTimer -= dt;
        if (this.waveSpawnTimer <= 0) this.spawnNextWave();
      } else {
        this.status = 'victory';
        if (this.isBossFight) this.bossDefeated = true;
        this.callbacks.onSfx?.('victory_purge', 0.95, 0);
        this.callbacks.onRadio?.('victory', false);
        this.callbacks.onHaptic?.('medium');
      }
    }
  }

  private updateLaneHazards(dt: number, scrollRate: number): void {
    this.hazardSpawnTimer -= dt;
    if (this.hazardSpawnTimer <= 0 && this.hazards.length < 5) {
      this.hazardSpawnTimer = 4.4 + this.rng.next() * 2.8;
      const lane = this.rng.pick([-1, 0, 1] as const);
      const kind = this.rng.pick(['boulder', 'slipstream', 'quicksand', 'boulder'] as const);
      this.spawnLaneHazard(kind, lane, -56);
    }

    const craneBonus = 1 + this.workshop.salvageCranes * 0.08;
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      h.y += scrollRate * dt * (h.kind === 'slipstream' ? 1.15 : 0.92);
      h.pulse += dt * 4.2;

      if (!h.triggered) {
        const distProw = Math.hypot(h.x - this.locoX, h.y - (this.locoY - 6));
        if (distProw < h.radius + 32) {
          if (h.kind === 'boulder') {
            h.triggered = true;
            const bonus = Math.round(18 * this.synergy.salvageMult * craneBonus);
            this.brassEarned += bonus;
            this.run.tradeBrass += bonus;
            this.run.bouldersRammed = (this.run.bouldersRammed ?? 0) + 1;
            this.hitstopTimer = 0.04;
            this.shakeTimer = 0.2;
            this.shakeIntensity = 6.5;
            this.locoLungeY = -16;
            this.emitBurst('sand', h.x, h.y, 14, 78);
            this.emitBurst('spark', h.x, h.y, 8, 54);
            this.addCrater(h.x, h.y, 26);
            this.addShockwave(h.x, h.y, 84, '#E8AD44');
            this.addCallout(h.x, h.y - 24, `RAM-BREAK! +${bonus}B`, '#FFCF60', 1.2);
            this.callbacks.onSfx?.('ram_impact', 0.9, this.panForX(h.x));
            this.callbacks.onRadio?.('boulder_ram', false);
            this.callbacks.onHaptic?.('heavy');
            this.callbacks.onBoulderRam?.();
            if (this.stance !== 'wedge' && this.ramSurgeTimer <= 0) {
              this.damageConvoy(8, h.x, h.y);
            }
            this.hazards.splice(i, 1);
            continue;
          } else if (h.kind === 'slipstream') {
            h.triggered = true;
            this.slipstreamTimer = Math.max(this.slipstreamTimer, 4.5);
            this.steam = Math.min(this.maxSteam, this.steam + 12);
            this.addShockwave(h.x, h.y, 82, '#5CF0E8');
            this.addCallout(this.locoX, this.locoY - 34, 'TAILWIND +45% ROF!', '#7BF5ED', 1.18);
            this.callbacks.onSfx?.('valve_hiss', 0.78, this.panForX(h.x));
            this.callbacks.onRadio?.('slipstream', false);
            this.hazards.splice(i, 1);
            continue;
          } else if (h.kind === 'salvage_crate') {
            h.triggered = true;
            const bonus = Math.round(35 * this.synergy.salvageMult * craneBonus);
            const heal = 28;
            this.brassEarned += bonus;
            this.run.tradeBrass += bonus;
            this.run.hullHp = Math.min(this.run.hullMaxHp, this.run.hullHp + heal);
            this.addShockwave(h.x, h.y, 76, '#52D18C');
            this.emitBurst('spark', h.x, h.y, 10, 56);
            this.addCallout(h.x, h.y - 24, `+${bonus}B · +${heal} HULL`, '#7AF0B0', 1.2);
            this.callbacks.onSfx?.('repair_rivet', 0.9, this.panForX(h.x));
            this.hazards.splice(i, 1);
            continue;
          } else if (h.kind === 'sand_mine') {
            h.triggered = true;
            this.emitBurst('explosion', h.x, h.y, 12, 72);
            this.addCrater(h.x, h.y, 32);
            this.addShockwave(h.x, h.y, 84, '#FF5C2C');
            this.damageConvoy(22, h.x, h.y);
            this.callbacks.onSfx?.('explosion_sand', 0.85, this.panForX(h.x));
            this.hazards.splice(i, 1);
            continue;
          }
        }
      }

      if (h.y > WORLD_H + 80) {
        this.hazards.splice(i, 1);
      }
    }
  }

  private updateCarriagesAndTurrets(dt: number): void {
    const loco = LOCOMOTIVE_BY_ID[this.run.locomotiveId];

    if (loco?.id === 'loco_siege' && this.enemies.length > 0) {
      this.siegeNoseCooldown -= dt;
      if (this.siegeNoseCooldown <= 0) {
        this.siegeNoseCooldown = 2.3;
        const target = this.pickTargetForCarriage(this.locoX, this.locoY, 460);
        if (target) {
          const dx = target.x - this.locoX;
          const dy = target.y - this.locoY;
          const dist = Math.max(1, Math.hypot(dx, dy));
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: true,
            kind: 'mortar',
            x: this.locoX,
            y: this.locoY - 30,
            vx: (dx / dist) * 390,
            vy: (dy / dist) * 390,
            targetX: target.x,
            targetY: target.y,
            damage: 64,
            aoeRadius: 68,
            armorShred: 10,
            life: 0,
            maxLife: Math.min(1.1, dist / 390),
            trailTick: 0,
          });
          this.addMuzzleFlash(this.locoX, this.locoY - 32, 0, '#FFA83A', 26);
          this.callbacks.onSfx?.('mortar_thump', 0.8, this.panForX(this.locoX));
        }
      }
    }

    let critChance = 0.08;
    for (const c of this.run.carriages) {
      for (const augId of c.augmentIds) {
        if (augId === 'aug_34') critChance += 0.12;
        if (augId === 'aug_35') critChance += 0.22;
        if (augId === 'aug_36') critChance += 0.34;
      }
    }

    let bossSlayerMult = 1.0;
    for (const relId of this.run.relicIds) {
      const r = RELIC_BY_ID[relId];
      if (r?.passiveKey === 'boss_slayer') bossSlayerMult += r.magnitude;
    }

    for (let i = 0; i < this.run.carriages.length; i++) {
      const car = this.run.carriages[i];
      const stats = this.synergy.carriages[i];
      const coord = this.carriageCoords[i];
      if (!coord || !stats) continue;

      if (car.overdriveTimer > 0) car.overdriveTimer = Math.max(0, car.overdriveTimer - dt);
      if (car.shieldTimer > 0) car.shieldTimer = Math.max(0, car.shieldTimer - dt);
      car.recoil = Math.max(0, car.recoil - dt * 6.5);

      if (!car.turretId) continue;
      const tDef = TURRET_BY_ID[car.turretId];
      if (!tDef) continue;

      const target = this.pickTargetForCarriage(coord.x, coord.y, tDef.range);
      if (target) {
        const desiredAngle = Math.atan2(target.x - coord.x, -(target.y - coord.y));
        let diff = desiredAngle - car.turretAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        car.turretAngle += diff * Math.min(1, dt * 12);
      }

      const fireMult =
        stats.fireRateMult *
        (car.overdriveTimer > 0 ? 1.85 : 1.0) *
        (this.overpressureTimer > 0 ? 1 + this.overpressureFireBonus : 1.0) *
        (this.stance === 'broadside' ? 1.22 : 1.0) *
        (this.slipstreamTimer > 0 ? 1.45 : 1.0);
      car.fireCooldown -= dt * fireMult;

      if (target && car.fireCooldown <= 0) {
        car.fireCooldown = 1 / Math.max(0.25, tDef.fireRate);
        car.recoil = 1.0;

        const focusMult = this.focusSalvoTimer > 0 ? 1 + this.focusSalvoBonus : 1.0;
        const isCrit = this.rng.next() < critChance;
        const bossBonus = target.isBoss || target.isElite ? bossSlayerMult : 1.0;
        const dmg = Math.round(
          tDef.damage *
            stats.damageMult *
            focusMult *
            bossBonus *
            (car.overdriveTimer > 0 ? 1.25 : 1.0) *
            (isCrit ? 1.75 : 1.0),
        );

        const muzzleX = coord.x + Math.sin(car.turretAngle) * 20;
        const muzzleY = coord.y - Math.cos(car.turretAngle) * 20;
        this.addMuzzleFlash(
          muzzleX,
          muzzleY,
          car.turretAngle,
          tDef.weaponType === 'mirror' ? '#FFF2B2' : tDef.weaponType === 'mortar' ? '#FF9436' : '#FFD479',
          tDef.weaponType === 'mortar' ? 24 : 16,
        );

        const salvo = Math.max(1, tDef.salvoCount);
        for (let s = 0; s < salvo; s++) {
          const spread = salvo > 1 ? (s - (salvo - 1) / 2) * 0.14 : 0;
          const dx = target.x - coord.x;
          const dy = target.y - coord.y;
          const baseAng = Math.atan2(dy, dx) + spread;
          const dist = Math.hypot(dx, dy);
          const travelTime = Math.max(0.18, Math.min(1.1, dist / tDef.projectileSpeed));

          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: true,
            kind: tDef.weaponType,
            x: muzzleX,
            y: muzzleY,
            vx: Math.cos(baseAng) * tDef.projectileSpeed,
            vy: Math.sin(baseAng) * tDef.projectileSpeed,
            targetX: target.x + spread * 120,
            targetY: target.y,
            damage: dmg,
            isCrit,
            aoeRadius: tDef.aoeRadius,
            armorShred: tDef.armorShred + (loco?.id === 'loco_siege' ? 4 : 0),
            life: 0,
            maxLife: tDef.weaponType === 'mortar' ? travelTime : 1.35,
            trailTick: 0,
          });
        }

        const pan = this.panForX(target.x);
        if (tDef.weaponType === 'mortar') this.callbacks.onSfx?.('mortar_thump', 0.72, pan);
        else if (tDef.weaponType === 'blaster' || tDef.weaponType === 'ram') this.callbacks.onSfx?.('sand_blaster', 0.56, pan);
        else this.callbacks.onSfx?.('ballista_snap', 0.56, pan);
      }
    }
  }

  private pickTargetForCarriage(cx: number, cy: number, range: number): EnemyUnit | null {
    let best: EnemyUnit | null = null;
    let bestScore = Infinity;
    for (const e of this.enemies) {
      const dist = Math.hypot(e.x - cx, e.y - cy);
      if (dist > range + 65) continue;
      const focusDist = this.focusActive ? Math.hypot(e.x - this.focusX, e.y - this.focusY) : 120;
      const score = dist * 0.55 + focusDist * (this.focusActive ? 1.55 : 0.3) - (e.isBoss ? 42 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = e;
      }
    }
    return best;
  }

  private spawnEnemyUnit(
    sprite: EnemySpriteId,
    side: number,
    isElite: boolean,
    diffScale: number,
    delayOffset: number,
  ): void {
    const craneBonus = 1 + this.workshop.salvageCranes * 0.08;
    const spawnX = side < 0 ? -36 : WORLD_W + 36;
    const spawnY = 95 + this.rng.int(0, 320);
    const laneX = side < 0 ? this.rng.int(64, 138) : this.rng.int(WORLD_W - 138, WORLD_W - 64);
    const laneY = sprite === 'enemy_mortar_rig' ? this.rng.int(95, 165) : this.rng.int(165, 420);

    const eliteMod = isElite ? this.node.eliteModifier : undefined;
    // Assign biome-flavored tactical enemy archetypes!
    let archetype: EnemyArchetype = 'standard';
    if (sprite === 'enemy_driller' && this.rng.next() < 0.36) archetype = 'shield_plow';
    else if (sprite === 'enemy_skiff' && this.run.biomeIndex >= 1 && this.rng.next() < 0.35) archetype = 'mirror_relay';
    else if (sprite === 'enemy_guntruck' && this.rng.next() < 0.35) archetype = 'mine_layer';

    const baseHp =
      sprite === 'enemy_skiff'
        ? 92
        : sprite === 'enemy_driller'
          ? 148
          : sprite === 'enemy_guntruck'
            ? 168
            : 185;
    const hp = Math.round(baseHp * diffScale * (isElite ? 1.65 : 1.0));
    const displayName =
      archetype === 'mine_layer'
        ? 'Mine-Layer Crawler'
        : archetype === 'mirror_relay'
          ? 'Mirror-Relay Skiff'
          : archetype === 'shield_plow'
            ? 'Shield-Plow Escort'
            : sprite === 'enemy_skiff'
              ? 'Razor Sand-Skiff'
              : sprite === 'enemy_driller'
                ? 'Automated Sand-Driller'
                : sprite === 'enemy_guntruck'
                  ? 'Flank Gun-Crawler'
                  : 'Bombard Track-Barge';

    this.enemies.push({
      id: this.nextEntityId++,
      sprite,
      archetype,
      eliteModifier: eliteMod,
      name: displayName,
      isBoss: false,
      isElite,
      bossPhase: 1,
      frontShieldActive: archetype === 'shield_plow',
      beamTelegraphTimer: 0,
      x: spawnX,
      y: spawnY,
      vx: 0,
      vy: 0,
      targetX: laneX,
      targetY: laneY,
      angle: side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
      radius: isElite ? 30 : sprite === 'enemy_skiff' ? 22 : 26,
      hp,
      maxHp: hp,
      armor:
        (sprite === 'enemy_skiff' ? 4 : 10) +
        this.run.biomeIndex * 3 +
        (isElite ? 6 : 0) +
        (eliteMod === 'ARMORED HULL' ? 14 : 0),
      fireCooldown: 0.95 + delayOffset,
      fireInterval:
        (sprite === 'enemy_skiff' ? 1.68 : sprite === 'enemy_mortar_rig' ? 2.85 : 2.15) *
        (eliteMod === 'TWIN BOILER' ? 0.75 : 1.0),
      damage: Math.round(
        (sprite === 'enemy_mortar_rig' ? 24 : sprite === 'enemy_driller' ? 19 : 13) *
          diffScale *
          (isElite ? 1.32 : 1.0) *
          (eliteMod === 'OVERCHARGED' ? 1.28 : 1.0),
      ),
      brassReward: Math.round(
        (isElite ? 34 : sprite === 'enemy_mortar_rig' ? 22 : 15) * this.synergy.salvageMult * craneBonus,
      ),
      hitFlash: 0,
      hitKnockX: 0,
      hitKnockY: 0,
      ramming: sprite === 'enemy_driller',
      telegraphTimer: 0,
      telegraphX: this.locoX,
      telegraphY: this.locoY + 50,
      spawnScale: 0.25,
    });
    this.emitBurst('sand', side < 0 ? 18 : WORLD_W - 18, spawnY, 5, 42);
  }

  private spawnNextWave(): void {
    this.waveIndex += 1;
    const craneBonus = 1 + this.workshop.salvageCranes * 0.08;
    const diffScale =
      1 +
      (this.run.difficultyTier - 1) * 0.16 +
      this.run.biomeIndex * 0.36 +
      (this.waveIndex - 1) * 0.12;

    if (this.isBossFight && this.waveIndex === 1) {
      const bossHp = Math.round((880 + this.run.biomeIndex * 430) * diffScale);
      const podHp = Math.round(bossHp * 0.24);
      this.bossPhase = 1;
      this.enemies.push({
        id: this.nextEntityId++,
        sprite: 'boss_dreadnought',
        archetype: 'standard',
        name: this.bossName,
        isBoss: true,
        isElite: true,
        bossPhase: 1,
        subsystems: {
          leftPodHp: podHp,
          leftPodMaxHp: podHp,
          rightPlowHp: podHp,
          rightPlowMaxHp: podHp,
        },
        x: WORLD_W * 0.5,
        y: -78,
        vx: 0,
        vy: 42,
        targetX: WORLD_W * 0.5,
        targetY: 118,
        angle: Math.PI,
        radius: 56,
        hp: bossHp,
        maxHp: bossHp,
        armor: 18 + this.run.biomeIndex * 6,
        fireCooldown: 1.9,
        fireInterval: 2.05,
        damage: Math.round(28 * diffScale),
        brassReward: Math.round((95 + this.run.biomeIndex * 34) * this.synergy.salvageMult * craneBonus),
        hitFlash: 0,
        hitKnockX: 0,
        hitKnockY: 0,
        ramming: false,
        telegraphTimer: 0,
        telegraphX: this.locoX,
        telegraphY: this.locoY + 40,
        spawnScale: 0.4,
      });
      this.callbacks.onSfx?.('boss_steam_roar', 0.95, 0);
      this.addCallout(WORLD_W * 0.5, 92, `${this.bossName.toUpperCase()}`, '#FF9442', 1.25);
    }

    const count = this.isBossFight ? 2 : this.enemiesPerWave;
    const pool: EnemySpriteId[] =
      this.run.biomeIndex === 0 && this.waveIndex === 1
        ? ['enemy_skiff', 'enemy_driller', 'enemy_guntruck']
        : ['enemy_skiff', 'enemy_driller', 'enemy_guntruck', 'enemy_mortar_rig'];

    for (let i = 0; i < count; i++) {
      const sprite =
        !this.isBossFight && this.waveIndex === 1 && i < 2
          ? i === 0
            ? 'enemy_skiff'
            : 'enemy_driller'
          : this.rng.pick(pool);
      const isElite = this.node.type === 'elite' && i === 0;
      const side = i % 2 === 0 ? -1 : 1;
      this.spawnEnemyUnit(sprite, side, isElite, diffScale, i * 0.4);
    }
    this.waveSpawnTimer = 1.1;
  }

  private updateEnemies(dt: number): void {
    const loco = LOCOMOTIVE_BY_ID[this.run.locomotiveId];
    const diffScale = 1 + (this.run.difficultyTier - 1) * 0.16 + this.run.biomeIndex * 0.36;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hitFlash = Math.max(0, e.hitFlash - dt * 5.2);
      e.hitKnockX *= Math.pow(0.002, dt);
      e.hitKnockY *= Math.pow(0.002, dt);
      e.spawnScale = Math.min(1, e.spawnScale + dt * 4.5);

      if (e.isBoss) {
        const hpRatio = e.hp / Math.max(1, e.maxHp);
        if (hpRatio <= 0.6 && e.bossPhase === 1) {
          e.bossPhase = 2;
          this.bossPhase = 2;
          e.fireInterval *= 0.82;
          this.hitstopTimer = 0.04;
          this.shakeTimer = 0.32;
          this.shakeIntensity = 7;
          this.addShockwave(e.x, e.y, 140, '#FF682C');
          this.emitBurst('steam', e.x, e.y, 14, 88);
          this.addCallout(e.x, e.y - 46, 'PHASE II: OVERDRIVE!', '#FF8833', 1.25);
          this.callbacks.onSfx?.('boss_steam_roar', 1.0, 0);
          this.spawnEnemyUnit('enemy_driller', -1, false, diffScale, 0.4);
          this.spawnEnemyUnit('enemy_skiff', 1, false, diffScale, 0.7);
        } else if (hpRatio <= 0.3 && e.bossPhase === 2) {
          e.bossPhase = 3;
          this.bossPhase = 3;
          e.fireInterval *= 0.78;
          this.hitstopTimer = 0.04;
          this.shakeTimer = 0.38;
          this.shakeIntensity = 9;
          this.addShockwave(e.x, e.y, 160, '#FF3E1C');
          this.emitBurst('explosion', e.x, e.y, 15, 95);
          this.addCallout(e.x, e.y - 46, 'PHASE III: SIEGE SURGE!', '#FF5533', 1.3);
          this.callbacks.onSfx?.('boss_steam_roar', 1.0, 0);
          this.spawnEnemyUnit('enemy_guntruck', -1, false, diffScale, 0.3);
          this.spawnEnemyUnit('enemy_driller', 1, false, diffScale, 0.5);
        }
      }

      if (e.ramming && e.y > 70 && Math.abs(e.x - this.locoX) < 175) {
        e.targetX = this.locoX;
        e.targetY = this.locoY + 20;
      } else if (e.isBoss) {
        const swayAmp = e.bossPhase >= 3 ? 115 : 95;
        e.targetX = WORLD_W * 0.5 + Math.sin(this.timeElapsed * (0.72 + e.bossPhase * 0.14)) * swayAmp;
        e.targetY = (e.bossPhase >= 3 ? 132 : 114) + Math.cos(this.timeElapsed * 0.55) * 18;
      }

      const dx = e.targetX - e.x;
      const dy = e.targetY - e.y;
      const dist = Math.hypot(dx, dy);
      const inSandPit = this.hazards.some(
        (h) => h.kind === 'quicksand' && Math.hypot(h.x - e.x, h.y - e.y) < h.radius + e.radius * 0.6,
      );
      const maxSpd = (e.isBoss ? 56 : e.sprite === 'enemy_skiff' ? 118 : 80) * (inSandPit ? 0.45 : 1.0);
      const slowScale = this.sandBrakeTimer > 0 ? 0.5 : 1.0;

      if (dist > 4) {
        e.vx = (dx / dist) * Math.min(maxSpd * slowScale, dist * 2.5);
        e.vy = (dy / dist) * Math.min(maxSpd * slowScale, dist * 2.5);
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        const targetAng = Math.atan2(this.locoX - e.x, -(this.locoY + 40 - e.y));
        e.angle = e.isBoss ? Math.PI : targetAng;
      }

      // Direct Lead-Prow Ram Collision (rewarding players who swerve lanes to ram!)
      const prowDist = Math.hypot(e.x - this.locoX, e.y - (this.locoY - 6));
      if (prowDist < e.radius + 36) {
        const coalScale = this.run.coal < 25 ? 0.8 : 1.0;
        const stanceRam = this.stance === 'wedge' ? 1.35 : 1.0;
        const ramForce = Math.round(
          this.synergy.totalRamDamage * (this.ramSurgeTimer > 0 ? this.ramSurgeMult : 1.0) * stanceRam * coalScale,
        );
        if (e.frontShieldActive) e.frontShieldActive = false;
        this.hitstopTimer = 0.04; // Crisp 40ms ram impact hitstop!
        this.shakeTimer = 0.25;
        this.shakeIntensity = 8;
        this.locoLungeY = -22;
        this.ultimateCharge = Math.min(100, this.ultimateCharge + 14);
        const midX = (e.x + this.locoX) * 0.5;
        const midY = (e.y + this.locoY) * 0.5;
        this.emitBurst('explosion', midX, midY, 11, 70);
        this.emitBurst('sand', e.x, e.y, 12, 80);
        this.addCrater(midX, midY, 30);
        this.addShockwave(midX, midY, 96, '#FFAE34');
        this.callbacks.onSfx?.('ram_impact', 1.0, this.panForX(midX));
        this.callbacks.onHaptic?.('heavy');

        if (loco?.id === 'loco_rammer') {
          this.steam = Math.min(this.maxSteam, this.steam + 6);
        }
        this.damageEnemy(e, ramForce, 8, true);

        if (this.enemies.includes(e)) {
          const pushDir = e.x < this.locoX ? -1 : 1;
          e.x += pushDir * 85;
          e.y -= 30;
          const selfDmg = this.ramSurgeTimer > 0 ? 4 : Math.round(e.damage * 0.58);
          this.damageConvoy(selfDmg, this.locoX, this.locoY);
        }
        continue;
      }

      // Mirror-Relay Solar Beam Telegraph Discharge!
      if (e.beamTelegraphTimer && e.beamTelegraphTimer > 0) {
        e.beamTelegraphTimer -= dt;
        if (e.beamTelegraphTimer <= 0) {
          const bx = e.beamTargetX ?? this.locoX;
          this.addShockwave(bx, this.locoY, 64, '#FFF29C');
          if (Math.abs(this.locoX - bx) < 34) {
            this.damageConvoy(Math.round(e.damage * 1.45), this.locoX, this.locoY);
          } else {
            this.run.mortarsDodged = (this.run.mortarsDodged ?? 0) + 1;
            this.addCallout(bx, this.locoY - 12, 'BEAM EVADED!', '#7BF5ED', 1.08);
            this.callbacks.onMortarDodged?.();
          }
        }
        continue;
      }

      if (e.telegraphTimer > 0) {
        e.telegraphTimer -= dt;
        if (e.telegraphTimer <= 0) {
          this.fireEnemyProjectile(e, true);
          // Boss Left Mortar Pod powers the bonus secondary salvo—destroying it shuts that salvo down!
          if (e.isBoss && e.bossPhase >= 2 && (!e.subsystems || e.subsystems.leftPodHp > 0)) {
            this.fireEnemyProjectile(e, false);
          }
        }
        continue;
      }

      e.fireCooldown -= dt;
      if (e.fireCooldown <= 0 && e.x > 16 && e.x < WORLD_W - 16) {
        e.fireCooldown = e.fireInterval * (0.88 + this.rng.next() * 0.24);
        if (e.archetype === 'mine_layer' && this.hazards.length < 7) {
          this.spawnLaneHazard('sand_mine', this.laneIndex, Math.max(85, e.y + 18));
          this.addCallout(e.x, e.y - 20, 'MINE DROPPED!', '#FF9A4D', 0.95);
          this.callbacks.onSfx?.('coupling_clang', 0.6, this.panForX(e.x));
        } else if (e.archetype === 'mirror_relay') {
          e.beamTelegraphTimer = 1.15;
          e.beamTargetX = LANE_XS[this.laneIndex];
          this.callbacks.onSfx?.('focus_lock', 0.72, this.panForX(e.x));
        } else if (e.isBoss || e.sprite === 'enemy_mortar_rig') {
          // If Boss Left Mortar Pod is shattered, fire lighter direct shot instead of mortar barrage half the time
          if (e.isBoss && e.subsystems && e.subsystems.leftPodHp <= 0 && this.rng.next() < 0.55) {
            this.fireEnemyProjectile(e, false);
          } else {
            const targetSlot = this.carriageCoords[this.rng.int(0, Math.max(0, this.carriageCoords.length - 1))] ?? {
              x: this.locoX,
              y: this.locoY,
            };
            e.telegraphTimer = 1.18;
            e.telegraphX = targetSlot.x;
            e.telegraphY = targetSlot.y;
          }
        } else {
          this.fireEnemyProjectile(e, false);
        }
      }
    }
  }

  private fireEnemyProjectile(e: EnemyUnit, isMortar: boolean): void {
    const targetSlot = isMortar
      ? { x: e.telegraphX, y: e.telegraphY }
      : this.carriageCoords[this.rng.int(0, Math.max(0, this.carriageCoords.length - 1))] ?? {
          x: this.locoX,
          y: this.locoY,
        };

    const dx = targetSlot.x - e.x;
    const dy = targetSlot.y - e.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const speed = isMortar ? 275 : 320;
    this.addMuzzleFlash(e.x, e.y, e.angle, '#FF6833', isMortar ? 22 : 14);

    this.projectiles.push({
      id: this.nextEntityId++,
      fromPlayer: false,
      kind: isMortar ? 'enemy_mortar' : 'enemy_shot',
      x: e.x,
      y: e.y,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed,
      targetX: targetSlot.x,
      targetY: targetSlot.y,
      damage: e.damage,
      aoeRadius: isMortar ? 48 : 0,
      armorShred: 0,
      life: 0,
      maxLife: Math.min(2.2, dist / speed + 0.08),
      trailTick: 0,
    });
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      p.trailTick += dt;
      if (p.trailTick >= 0.032 && (p.kind === 'mortar' || p.kind === 'mirror' || p.kind === 'enemy_mortar')) {
        p.trailTick = 0;
        this.spawnParticle('heat_trail', p.x, p.y, 0, 22, 9, 2, 0.82, 0.25, -1);
      }

      if (p.fromPlayer) {
        let detonated = false;
        if (p.kind === 'mortar' && p.life >= p.maxLife) {
          detonated = true;
        } else {
          for (const e of [...this.enemies]) {
            if (Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + 11) {
              detonated = true;
              if (p.aoeRadius <= 0) {
                const spd = Math.max(1, Math.hypot(p.vx, p.vy));
                this.damageEnemy(e, p.damage, p.armorShred, false, !!p.isCrit, (p.vx / spd) * 7, (p.vy / spd) * 7);
                this.emitBurst('spark', p.x, p.y, p.isCrit ? 9 : 6, 44);
                this.addShockwave(p.x, p.y, p.isCrit ? 34 : 22, p.isCrit ? '#FFCE45' : '#FFE8A6');
              }
              break;
            }
          }
        }
        if (detonated) {
          if (p.aoeRadius > 0) {
            this.emitBurst(p.kind === 'blaster' ? 'sand' : 'explosion', p.x, p.y, 9, p.aoeRadius * 0.85);
            if (p.kind === 'mortar') this.addCrater(p.x, p.y, p.aoeRadius * 0.48);
            this.addShockwave(p.x, p.y, p.aoeRadius * 1.15, p.kind === 'blaster' ? '#E8C27A' : '#FF8A33');
            for (const e of [...this.enemies]) {
              if (Math.hypot(e.x - p.x, e.y - p.y) <= p.aoeRadius + e.radius) {
                const dx = e.x - p.x;
                const dy = e.y - p.y;
                const d = Math.max(1, Math.hypot(dx, dy));
                this.damageEnemy(e, p.damage, p.armorShred, false, !!p.isCrit, (dx / d) * 9, (dy / d) * 9);
              }
            }
          }
          this.projectiles.splice(i, 1);
          continue;
        }
      } else {
        // Check accurate hit against articulated convoy (swerving lanes genuinely dodges enemy fire!)
        let hitConvoy = Math.hypot(p.x - this.locoX, p.y - this.locoY) < 34;
        if (!hitConvoy) {
          for (const c of this.carriageCoords) {
            if (Math.hypot(p.x - c.x, p.y - c.y) < 32) {
              hitConvoy = true;
              break;
            }
          }
        }

        if (hitConvoy) {
          if (p.kind === 'enemy_mortar') {
            this.addCrater(p.x, p.y, 32);
            this.addShockwave(p.x, p.y, 58, '#EE552C');
          }
          this.damageConvoy(p.damage, p.x, p.y);
          this.projectiles.splice(i, 1);
          continue;
        } else if (p.kind === 'enemy_mortar' && p.life >= p.maxLife) {
          // Player successfully swerved out of the mortar landing zone!
          this.run.mortarsDodged = (this.run.mortarsDodged ?? 0) + 1;
          this.emitBurst('sand', p.x, p.y, 9, 54);
          this.addCrater(p.x, p.y, 32);
          this.addShockwave(p.x, p.y, 52, '#D99E4E');
          this.addCallout(p.x, p.y - 12, 'DODGED!', '#7BF5ED', 1.05);
          this.callbacks.onSfx?.('explosion_sand', 0.48, this.panForX(p.x));
          this.callbacks.onRadio?.('dodged', false);
          this.callbacks.onMortarDodged?.();
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (p.life >= p.maxLife || p.x < -60 || p.x > WORLD_W + 60 || p.y < -80 || p.y > WORLD_H + 80) {
        this.projectiles.splice(i, 1);
      }
    }
  }

  private damageEnemy(
    e: EnemyUnit,
    rawDamage: number,
    armorShred: number,
    isRam: boolean,
    isCrit: boolean = false,
    knockX: number = 0,
    knockY: number = 0,
  ): void {
    // Elite SAND-CLOAK evasion check
    if (e.eliteModifier === 'SAND-CLOAK' && !isRam && this.rng.next() < 0.22) {
      this.addCallout(e.x, e.y - e.radius, 'SAND-CLOAK', '#E6CFA0', 0.92);
      return;
    }

    // Shield-Plow frontal reduction (broken by ram, AoE armorShred >= 8, or flank)
    let shieldMult = 1.0;
    if (e.frontShieldActive) {
      if (isRam || armorShred >= 8) {
        e.frontShieldActive = false;
        this.addCallout(e.x, e.y - e.radius - 10, 'PLOW SHATTERED!', '#FFBE52', 1.1);
        this.emitBurst('spark', e.x, e.y, 10, 52);
      } else {
        shieldMult = 0.48;
      }
    }

    // Multi-Part Boss Weakpoint Subsystem routing!
    let exposedCoreMult = 1.0;
    if (e.isBoss && e.subsystems) {
      const sub = e.subsystems;
      const aimLeft = this.focusActive && this.focusX < e.x - 16;
      const aimRight = this.focusActive && this.focusX > e.x + 16;
      if (sub.leftPodHp > 0 && (aimLeft || (!aimRight && this.rng.next() < 0.35))) {
        sub.leftPodHp = Math.max(0, sub.leftPodHp - rawDamage);
        if (sub.leftPodHp <= 0) {
          this.hitstopTimer = 0.04;
          this.addShockwave(e.x - 42, e.y, 110, '#FFAE34');
          this.emitBurst('explosion', e.x - 42, e.y, 14, 78);
          this.addCallout(e.x - 36, e.y - 42, 'MORTAR POD BROKEN!', '#FFD05B', 1.25);
          this.spawnLaneHazard('salvage_crate', -1, e.y + 24);
          this.callbacks.onRadio?.('pod_destroyed', true);
          this.callbacks.onBossPodDestroyed?.();
        }
      } else if (sub.rightPlowHp > 0 && (aimRight || (!aimLeft && this.rng.next() < 0.35))) {
        sub.rightPlowHp = Math.max(0, sub.rightPlowHp - rawDamage);
        if (sub.rightPlowHp <= 0) {
          e.armor = Math.floor(e.armor * 0.45);
          this.hitstopTimer = 0.04;
          this.addShockwave(e.x + 42, e.y, 110, '#FFAE34');
          this.emitBurst('explosion', e.x + 42, e.y, 14, 78);
          this.addCallout(e.x + 36, e.y - 42, 'ARMOR PLOW BROKEN!', '#FFD05B', 1.25);
          this.spawnLaneHazard('salvage_crate', 1, e.y + 24);
          this.callbacks.onRadio?.('pod_destroyed', true);
          this.callbacks.onBossPodDestroyed?.();
        }
      } else if (sub.leftPodHp <= 0 && sub.rightPlowHp <= 0) {
        exposedCoreMult = 1.38; // Both weakpoints broken -> Exposed Furnace Core bonus!
      }
    }

    e.armor = Math.max(0, e.armor - armorShred);
    const mitigation = e.armor / (e.armor + 45);
    const finalDmg = Math.max(4, Math.round(rawDamage * shieldMult * exposedCoreMult * (1 - mitigation)));
    e.hp -= finalDmg;
    e.hitFlash = 1.0;
    // Physical hit recoil jolt (bosses resist knockback slightly)
    const kbScale = e.isBoss ? 0.25 : 1.0;
    e.hitKnockX = Math.max(-12, Math.min(12, e.hitKnockX + (knockX || (this.rng.next() - 0.5) * 6) * kbScale));
    e.hitKnockY = Math.max(-12, Math.min(12, e.hitKnockY + (knockY || -5) * kbScale));
    this.ultimateCharge = Math.min(100, this.ultimateCharge + Math.min(5, finalDmg * 0.04));

    // ALWAYS display vivid arcade hit damage numbers on EVERY SINGLE HIT!
    const jitterX = (this.rng.next() - 0.5) * 28;
    const label = isRam ? `${finalDmg} RAM!` : isCrit ? `${finalDmg}!` : `${finalDmg}`;
    const col = isRam ? '#FF9424' : isCrit ? '#FFE135' : shieldMult < 0.8 ? '#A6ECFF' : '#FFF4C2';
    const sc = isRam ? 1.32 : isCrit ? 1.24 : finalDmg >= 35 ? 1.12 : 1.02;
    this.addCallout(e.x + jitterX, e.y - e.radius * 0.65, label, col, sc, (this.rng.next() - 0.5) * 32, -48);

    if (e.hp <= 0) {
      const idx = this.enemies.indexOf(e);
      if (idx !== -1) this.enemies.splice(idx, 1);
      this.enemiesKilled += 1;
      this.brassEarned += e.brassReward;
      this.run.tradeBrass += e.brassReward;
      this.run.enemiesDestroyed += 1;
      this.run.score += e.isBoss ? 1400 : e.isElite ? 340 : 135;
      this.ultimateCharge = Math.min(100, this.ultimateCharge + (e.isBoss ? 35 : 12));
      if (isRam) this.callbacks.onRamKill?.();
      this.emitBurst('explosion', e.x, e.y, e.isBoss ? 22 : 11, e.isBoss ? 125 : 64);
      this.emitBurst('sand', e.x, e.y, 8, 72);
      this.emitBurst('spark', e.x, e.y, e.isBoss ? 16 : 8, 86);
      // Spawn flying gold Brass salvage coins arcing straight into the convoy!
      const coinCount = e.isBoss ? 9 : e.isElite ? 5 : 3;
      for (let ci = 0; ci < coinCount; ci++) {
        this.brassCoins.push({
          x: e.x + (this.rng.next() - 0.5) * 24,
          y: e.y + (this.rng.next() - 0.5) * 24,
          vx: (this.rng.next() - 0.5) * 140,
          vy: -40 - this.rng.next() * 75,
          age: 0,
          life: 0.65 + this.rng.next() * 0.25,
        });
      }
      if (this.brassCoins.length > 28) this.brassCoins.splice(0, this.brassCoins.length - 28);
      this.addCrater(e.x, e.y, e.isBoss ? 56 : 28);
      this.addShockwave(e.x, e.y, e.isBoss ? 170 : 68, '#FFAA3B');
      this.addCallout(e.x, e.y - 22, `+${e.brassReward} BRASS`, '#FFD859', 1.18, 0, -42);
      this.shakeTimer = e.isBoss ? 0.52 : 0.16;
      this.shakeIntensity = e.isBoss ? 11 : 4.5;
      this.callbacks.onSfx?.('explosion_sand', e.isBoss ? 1.0 : 0.8, this.panForX(e.x));
      if (e.isBoss) {
        this.hitstopTimer = 0.04;
        this.callbacks.onHaptic?.('heavy');
      }
    }
  }

  private damageConvoy(rawDamage: number, hx: number, hy: number): void {
    const missChance = Math.min(
      0.88,
      this.synergy.evasionChance + (this.dustScreenTimer > 0 ? this.dustScreenMiss : 0),
    );
    if (this.rng.next() < missChance) {
      this.addCallout(hx, hy - 14, 'DEFLECTED', '#E9D9B8', 1.0);
      this.emitBurst('sand', hx, hy, 5, 34);
      this.callbacks.onSfx?.('shield_deflect', 0.65, this.panForX(hx));
      return;
    }

    const avgArmor =
      (this.synergy.carriages.reduce((a, c) => a + c.armorTotal, 0) /
        Math.max(1, this.synergy.carriages.length)) *
      (this.stance === 'tight' ? 1.18 : 1.0);
    const armorMit = avgArmor / (avgArmor + 55);
    const brakeMit = this.sandBrakeTimer > 0 ? this.sandBrakeReduction : 0;
    const shieldMit = this.run.carriages.some((c) => c.shieldTimer > 0) ? 0.25 : 0;

    const finalDmg = Math.max(
      3,
      Math.round(rawDamage * (1 - armorMit) * (1 - brakeMit) * (1 - shieldMit)),
    );
    this.run.hullHp = Math.max(0, this.run.hullHp - finalDmg);
    this.shakeTimer = 0.14;
    this.shakeIntensity = 4;
    this.emitBurst('spark', hx, hy, 7, 46);
    this.addCallout(hx, hy - 12, `-${finalDmg}`, '#FF6542', 1.05);
    this.callbacks.onSfx?.('hull_hit', 0.78, this.panForX(hx));
    this.callbacks.onHaptic?.('light');
  }

  private addCrater(x: number, y: number, radius: number): void {
    this.craters.push({ x, y, radius, alpha: 0.56 });
    if (this.craters.length > 18) this.craters.shift();
  }

  private addShockwave(x: number, y: number, maxRadius: number, color: string): void {
    this.shockwaves.push({ x, y, radius: 8, maxRadius, color, age: 0, life: 0.36 });
    if (this.shockwaves.length > 18) this.shockwaves.shift();
  }

  private addMuzzleFlash(x: number, y: number, angle: number, color: string, size: number): void {
    this.muzzleFlashes.push({ x, y, angle, color, size, age: 0, life: 0.11 });
    if (this.muzzleFlashes.length > 22) this.muzzleFlashes.shift();
  }

  private updateShockwavesAndFlashes(dt: number): void {
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.age += dt;
      const t = Math.min(1, s.age / s.life);
      s.radius = 8 + (s.maxRadius - 8) * (1 - Math.pow(1 - t, 3));
      if (s.age >= s.life) this.shockwaves.splice(i, 1);
    }
    for (let i = this.muzzleFlashes.length - 1; i >= 0; i--) {
      const m = this.muzzleFlashes[i];
      m.age += dt;
      if (m.age >= m.life) this.muzzleFlashes.splice(i, 1);
    }
    // Fly salvaged gold Brass coins magnet-homing into Lead Locomotive!
    for (let i = this.brassCoins.length - 1; i >= 0; i--) {
      const c = this.brassCoins[i];
      c.age += dt;
      const t = Math.min(1, c.age / c.life);
      if (t < 0.35) {
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vy += 220 * dt;
      } else {
        const pull = Math.min(1, dt * 11.5);
        c.x += (this.locoX - c.x) * pull;
        c.y += (this.locoY - c.y) * pull;
      }
      if (c.age >= c.life || Math.hypot(c.x - this.locoX, c.y - this.locoY) < 16) {
        this.brassCoins.splice(i, 1);
      }
    }
  }

  private spawnParticle(
    kind: VfxParticle['kind'],
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    endSize: number,
    alpha: number,
    life: number,
    flipbookRow: number,
  ): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const pt = this.particles[i];
      if (!pt.active) {
        pt.active = true;
        pt.kind = kind;
        pt.x = x;
        pt.y = y;
        pt.vx = vx;
        pt.vy = vy;
        pt.size = size;
        pt.endSize = endSize;
        pt.alpha = alpha;
        pt.age = 0;
        pt.life = life;
        pt.rot = this.rng.next() * Math.PI * 2;
        pt.vRot = (this.rng.next() - 0.5) * 3.2;
        pt.flipbookRow = flipbookRow;
        return;
      }
    }
  }

  private emitBurst(
    kind: VfxParticle['kind'],
    x: number,
    y: number,
    count: number,
    spread: number,
  ): void {
    const row =
      kind === 'sand'
        ? 0
        : kind === 'steam'
          ? 1
          : kind === 'explosion'
            ? 2
            : kind === 'water'
              ? 3
              : -1;
    for (let i = 0; i < count; i++) {
      const ang = this.rng.next() * Math.PI * 2;
      const spd = 24 + this.rng.next() * spread * 1.45;
      this.spawnParticle(
        kind,
        x + (this.rng.next() - 0.5) * 14,
        y + (this.rng.next() - 0.5) * 14,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        kind === 'spark' ? 6 : 24,
        kind === 'spark' ? 2 : 58 + this.rng.next() * 24,
        0.92,
        0.38 + this.rng.next() * 0.34,
        row,
      );
    }
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      pt.age += dt;
      if (pt.age >= pt.life) {
        pt.active = false;
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.pow(0.28, dt);
      pt.vy *= Math.pow(0.45, dt);
      pt.rot += pt.vRot * dt;
    }
  }

  private addCallout(
    x: number,
    y: number,
    text: string,
    color: string,
    scale: number = 1.0,
    vx: number = 0,
    vy: number = -36,
  ): void {
    this.callouts.push({ id: this.nextEntityId++, x, y, vx, vy, text, color, age: 0, life: 1.22, scale });
    if (this.callouts.length > 56) this.callouts.shift();
  }

  private updateCallouts(dt: number): void {
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.age += dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vx *= Math.pow(0.25, dt);
      c.vy += 42 * dt; // Gentle arcade arc deceleration
      if (c.age >= c.life) this.callouts.splice(i, 1);
    }
  }

  getSnapshot(): CombatSnapshot {
    return {
      status: this.status,
      timeElapsed: this.timeElapsed,
      duneScroll: this.duneScroll,
      windAngle: this.windAngle,
      steam: this.steam,
      maxSteam: this.maxSteam,
      water: this.run.water,
      maxWater: this.run.maxWater,
      coal: this.run.coal,
      lowCoalWarning: this.run.coal < 25,
      hullHp: this.run.hullHp,
      hullMaxHp: this.run.hullMaxHp,
      waveIndex: this.waveIndex,
      totalWaves: this.totalWaves,
      enemiesRemaining: this.enemies.length,
      focusX: this.focusX,
      focusY: this.focusY,
      focusActive: this.focusActive,
      laneIndex: this.laneIndex,
      stance: this.stance,
      locoX: this.locoX,
      locoY: this.locoY,
      locoTilt: this.locoTilt,
      locoLungeY: this.locoLungeY,
      carriageCoords: this.carriageCoords,
      ultimateCharge: this.ultimateCharge,
      ultimateName: this.ultimateName,
      overheatProgress: Math.min(1, this.overheatTimer / 2.6),
      slipstreamTimer: this.slipstreamTimer,
      bossIntroTimer: this.bossIntroTimer,
      speedMultiplier: this.speedMultiplier,
      tacticalSlowMo: this.tacticalSlowMo,
      handOrderIds: this.handOrderIds,
      drawPileCount: this.drawPile.length,
      discardPileCount: this.discardPile.length,
      activeBuffs: {
        sandBrakeTimer: this.sandBrakeTimer,
        dustScreenTimer: this.dustScreenTimer,
        overpressureTimer: this.overpressureTimer,
        ramSurgeTimer: this.ramSurgeTimer,
        sailTackTimer: this.sailTackTimer,
        focusSalvoTimer: this.focusSalvoTimer,
        firstOrderBonusReady: this.firstOrderBonusReady,
      },
      synergy: this.synergy,
      enemies: this.enemies,
      hazards: this.hazards,
      projectiles: this.projectiles,
      particles: this.particles,
      shockwaves: this.shockwaves,
      muzzleFlashes: this.muzzleFlashes,
      brassCoins: this.brassCoins,
      craters: this.craters,
      props: this.props,
      callouts: this.callouts,
      hitstopTimer: this.hitstopTimer,
      shakeTimer: this.shakeTimer,
      shakeIntensity: this.shakeIntensity,
      brassEarned: this.brassEarned,
      enemiesKilled: this.enemiesKilled,
      bossDefeated: this.bossDefeated,
      isBossFight: this.isBossFight,
      bossName: this.bossName,
      bossPhase: this.bossPhase,
    };
  }
}
