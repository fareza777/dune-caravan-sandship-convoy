import {
  AUGMENTS,
  BIOMES,
  CARRIAGES,
  ORDERS,
  RELICS,
  TURRETS,
} from '../data/catalog';
import type {
  ActiveRunState,
  AnyCatalogItem,
  EliteModifier,
  MapNode,
  MapNodeType,
} from '../data/types';
import { SeededRng } from './rng';

const ELITE_MODIFIERS: EliteModifier[] = [
  'ARMORED HULL',
  'TWIN BOILER',
  'SAND-CLOAK',
  'OVERCHARGED',
];

const NODE_LABELS: Record<MapNodeType, string[]> = {
  skirmish: ['Dune Skiff Patrol', 'Surveyor Ambush', 'Alkali Raider Lane', 'Driller Outpost'],
  elite: ['Armored Flank Squadron', 'Heavy Mortar Ridge', 'Siege Escort Convoy'],
  bazaar: ['Sunlit Oasis Bazaar', 'Foundry Trade Cistern', 'Caravan Guild Waystation'],
  salvage: ['Scrap Salvage Yard', 'Wrecked Crawler Trench', 'Abandoned Supply Vault'],
  sandstorm: ['Sirocco Sandstorm', 'Thermal Gale Corridor', 'Blinding Alkali Squall'],
  boss: ['Mega-Crawler Boss'],
};

/**
 * Generates a clean 7-row branching forward DAG map for a given biome (0..3+).
 * Row 0 = starting skirmish/route choices; Row 6 = Mega-Crawler Boss at the top of the parchment.
 */
export function generateBiomeMap(seed: number, biomeIndex: number): MapNode[] {
  const rng = new SeededRng(seed ^ ((biomeIndex + 1) * 0x45d9f3b));
  const biome = BIOMES[biomeIndex % BIOMES.length];
  const rows = 7;
  const grid: MapNode[][] = [];

  for (let row = 0; row < rows; row++) {
    const colCount = row === rows - 1 ? 1 : row === 0 ? 2 : row === 3 ? 3 : rng.int(2, 3);
    const rowNodes: MapNode[] = [];

    for (let col = 0; col < colCount; col++) {
      let type: MapNodeType = 'skirmish';
      if (row === rows - 1) {
        type = 'boss';
      } else if (row === 0) {
        type = 'skirmish';
      } else if (row === 2) {
        type = col === 0 ? 'bazaar' : col === 1 ? 'salvage' : 'skirmish';
      } else if (row === 4) {
        type = col === 0 ? 'elite' : col === 1 ? 'sandstorm' : 'bazaar';
      } else if (row === 5) {
        type = col === 0 ? 'bazaar' : 'salvage';
      } else {
        const pool: MapNodeType[] = ['skirmish', 'skirmish', 'salvage', 'sandstorm', 'elite'];
        type = rng.pick(pool);
      }

      // Clean symmetric non-overlapping column positions (zero horizontal label collisions on 360dp!)
      const xNorm =
        colCount === 1
          ? 0.5
          : colCount === 2
            ? col === 0
              ? 0.28
              : 0.72
            : col === 0
              ? 0.18
              : col === 1
                ? 0.5
                : 0.82;
      const yNorm = 0.90 - (row / (rows - 1)) * 0.81; // Bottom (0.90) up to Boss at top (0.09)

      const label =
        type === 'boss'
          ? biome.bossName
          : rng.pick(NODE_LABELS[type]);

      rowNodes.push({
        id: `b${biomeIndex}_r${row}_c${col}`,
        biomeIndex,
        row,
        col,
        xNorm,
        yNorm,
        type,
        label,
        eliteModifier: type === 'elite' ? rng.pick(ELITE_MODIFIERS) : undefined,
        nextIds: [],
        visited: false,
        available: row === 0,
        seedOffset: rng.int(1, 999999),
      });
    }
    grid.push(rowNodes);
  }

  // Connect every node forward cleanly without dead ends or unreachable nodes
  for (let row = 0; row < rows - 1; row++) {
    const curr = grid[row];
    const next = grid[row + 1];
    const incoming = new Set<string>();

    for (let c = 0; c < curr.length; c++) {
      const ratio = curr.length === 1 ? 0.5 : c / (curr.length - 1);
      const targetIdx = Math.round(ratio * (next.length - 1));
      curr[c].nextIds.push(next[targetIdx].id);
      incoming.add(next[targetIdx].id);

      // Add a crisp diagonal branch when next row has multiple options
      if (next.length > 1) {
        const alt = targetIdx + 1 < next.length ? targetIdx + 1 : targetIdx - 1;
        if (rng.next() < 0.62 && !curr[c].nextIds.includes(next[alt].id)) {
          curr[c].nextIds.push(next[alt].id);
          incoming.add(next[alt].id);
        }
      }
    }

    // Guarantee every node in next row has at least one parent
    for (let nc = 0; nc < next.length; nc++) {
      if (!incoming.has(next[nc].id)) {
        const parentIdx = Math.min(curr.length - 1, nc);
        curr[parentIdx].nextIds.push(next[nc].id);
      }
    }
  }

  return grid.flat();
}

export interface BazaarStock {
  items: { item: AnyCatalogItem; finalPrice: number; purchased: boolean; synergyHint: string | null }[];
  repairCost: number;
  waterRefillCost: number;
  coalRefillCost: number;
  forgeUpgradeCost: number;
  deckPurgeCost: number;
  purgedThisVisit: boolean;
  weldFusionCost: number;
  weldedThisVisit: boolean;
}

export function getSynergyHintForItem(run: ActiveRunState, item: AnyCatalogItem): string | null {
  const hasHeat = run.carriages.some((c) => {
    const r = CARRIAGES.find((d) => d.id === c.defId)?.role;
    return r === 'boiler' || r === 'heat_vent' || r === 'booster';
  });
  const hasCondenser = run.carriages.some(
    (c) => CARRIAGES.find((d) => d.id === c.defId)?.role === 'condenser',
  );
  if (item.category === 'carriage') {
    if (item.role === 'condenser' && hasHeat) return 'Ignites Cooling-Steam Loop!';
    if ((item.role === 'heat_vent' || item.role === 'boiler') && hasCondenser) return 'Ignites Cooling-Steam Loop!';
    if (item.role === 'booster' && item.boosterReach >= 2) return '2× Downstream Salvo Boost!';
  }
  const activeTags = new Set<string>();
  for (const c of run.carriages) {
    const d = CARRIAGES.find((x) => x.id === c.defId);
    d?.tags.forEach((t) => activeTags.add(t));
  }
  const match = item.tags.find((t) => activeTags.has(t));
  return match ? `Synergy Match: ${match}` : null;
}

/**
 * Deterministic Oasis Bazaar stock (strictly transparent items & prices — zero gacha!).
 * Includes Carriage Mk Forge & Command Deck Purge for healthy roguelite economy!
 */
export function generateBazaarStock(
  run: ActiveRunState,
  nodeSeed: number,
  extraBlueprints: boolean = false,
  workshopDiscount: number = 0,
): BazaarStock {
  const rng = new SeededRng((run.seed ^ nodeSeed ^ (extraBlueprints ? 0x7777 : 0x1234)) >>> 0);

  let discount = workshopDiscount;
  for (const relId of run.relicIds) {
    if (relId === 'rel_08') discount += 0.14;
    if (relId === 'rel_09') discount += 0.24;
    if (relId === 'rel_28') discount += 0.18;
  }
  for (const car of run.carriages) {
    if (car.defId === 'car_35') discount += 0.1;
  }
  discount = Math.min(0.48, discount);

  const availRelics = RELICS.filter((r) => !run.relicIds.includes(r.id));
  const pickList: AnyCatalogItem[] = [
    rng.pick(CARRIAGES),
    rng.pick(TURRETS),
    rng.pick(ORDERS),
    rng.pick(AUGMENTS),
    rng.pick(availRelics.length > 0 ? availRelics : RELICS),
  ];

  if (extraBlueprints) {
    pickList.push(rng.pick(CARRIAGES), rng.pick(ORDERS));
  }

  const seen = new Set<string>();
  const uniqueItems = pickList.filter((it) => {
    if (!it || seen.has(it.id)) return false;
    seen.add(it.id);
    return true;
  });

  const price = (base: number) => Math.max(15, Math.round(base * (1 - discount)));

  return {
    items: uniqueItems.map((item) => ({
      item,
      finalPrice: price(item.cost),
      purchased: false,
      synergyHint: getSynergyHintForItem(run, item),
    })),
    repairCost: price(45),
    waterRefillCost: price(28),
    coalRefillCost: price(28),
    forgeUpgradeCost: price(75),
    deckPurgeCost: price(45),
    purgedThisVisit: false,
    weldFusionCost: price(95),
    weldedThisVisit: false,
  };
}

/**
 * Post-Combat 3-Choice Blueprint Salvage Draft (healthy roguelite run progression after EVERY fight!).
 * Boss fights award rare Expedition Relics; regular skirmishes & elites award Carriages, Turrets, Orders & Augments.
 */
export function generatePostCombatDraft(
  run: ActiveRunState,
  nodeSeed: number,
  isBoss: boolean,
  isElite: boolean,
): { item: AnyCatalogItem; synergyHint: string | null }[] {
  const rng = new SeededRng((run.seed ^ nodeSeed ^ 0x3f71 ^ run.nodesCleared) >>> 0);
  const picks: AnyCatalogItem[] = [];

  if (isBoss) {
    const pool = RELICS.filter((r) => !run.relicIds.includes(r.id));
    const sampled = rng.sample(pool.length >= 3 ? pool : RELICS, 3);
    picks.push(...sampled);
  } else if (isElite) {
    const rareCars = CARRIAGES.filter((c) => c.rarity !== 'Common');
    const rareTurs = TURRETS.filter((t) => t.rarity !== 'Common');
    const rareOrds = ORDERS.filter((o) => o.rarity !== 'Common');
    picks.push(rng.pick(rareCars), rng.pick(rareTurs), rng.pick(rareOrds));
  } else {
    picks.push(rng.pick(CARRIAGES), rng.pick(ORDERS), rng.pick([...TURRETS, ...AUGMENTS]));
  }

  return picks.map((item) => ({
    item,
    synergyHint: getSynergyHintForItem(run, item),
  }));
}

export interface SalvageChoice {
  id: string;
  title: string;
  subtitle: string;
  item?: AnyCatalogItem;
  brassBonus?: number;
  hullHeal?: number;
}

export function generateSalvageChoices(run: ActiveRunState, nodeSeed: number): SalvageChoice[] {
  const rng = new SeededRng((run.seed ^ nodeSeed ^ 0x55a1) >>> 0);
  const car = rng.pick(CARRIAGES);
  const tur = rng.pick(TURRETS);
  const aug = rng.pick(AUGMENTS);
  return [
    {
      id: 'salvage_car',
      title: `Recover ${car.name}`,
      subtitle: `${car.rarity} Carriage — ${car.description}`,
      item: car,
    },
    {
      id: 'salvage_tur',
      title: `Mount ${tur.name}`,
      subtitle: `${tur.rarity} Turret — ${tur.description}`,
      item: tur,
    },
    {
      id: 'salvage_aug',
      title: `Install ${aug.name}`,
      subtitle: `${aug.rarity} Augment — ${aug.description}`,
      item: aug,
    },
    {
      id: 'salvage_dismantle',
      title: 'Dismantle Wreckage for Ingots',
      subtitle: 'Strip usable bronze plates: +95 Trade Brass & +30 Hull Repair.',
      brassBonus: 95,
      hullHeal: 30,
    },
  ];
}

export interface SandstormDecision {
  id: string;
  title: string;
  description: string;
  hullDelta: number;
  waterDelta: number;
  coalDelta: number;
  brassDelta: number;
  rewardOrder?: AnyCatalogItem;
}

export function generateSandstormEvent(run: ActiveRunState, nodeSeed: number): {
  headline: string;
  narrative: string;
  options: SandstormDecision[];
} {
  const rng = new SeededRng((run.seed ^ nodeSeed ^ 0x99cc) >>> 0);
  const hasShieldRelic = run.relicIds.includes('rel_15');
  const hasLouverRelic = run.relicIds.includes('rel_14');
  const wearScale = hasShieldRelic ? 0 : hasLouverRelic ? 0.5 : 1;
  const order = rng.pick(ORDERS);

  return {
    headline: 'Sirocco Gale Front Across the Ridge',
    narrative:
      'A towering golden wall of alkali grit sweeps across the surveying corridor, cutting optical sightlines to twenty paces. Your brass barometer drops sharply as crosswinds buffet the bleached linen sails and hiss against the riveted copper hulls.',
    options: [
      {
        id: 'storm_push',
        title: 'Full Steam Through the Gale',
        description: `Drive straight across the ridge to salvage an abandoned guild cache. Gain +110 Trade Brass & "${order.name}" Tablet; suffer ${Math.round(28 * wearScale)} Hull grit-wear.`,
        hullDelta: -Math.round(28 * wearScale),
        waterDelta: -10,
        coalDelta: -8,
        brassDelta: 110,
        rewardOrder: order,
      },
      {
        id: 'storm_anchor',
        title: 'Drop Sand-Anchors & Condense Dew',
        description: 'Lock caterpillar treads behind a sandstone mesa and run condenser louvers until the squall passes. +35 Water Reserves, -12 Fuel Coal, 0 Hull wear.',
        hullDelta: 0,
        waterDelta: 35,
        coalDelta: -12,
        brassDelta: 25,
      },
      {
        id: 'storm_detour',
        title: 'Chart Sheltered Canyon Rim',
        description: 'Follow the leeward rock ledge using the brass compass table. Recover +25 Hull rivets & +40 Brass while spending 15 Water.',
        hullDelta: 25,
        waterDelta: -15,
        coalDelta: -6,
        brassDelta: 40,
      },
    ],
  };
}
