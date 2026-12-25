import { CARRIAGES, TURRETS } from './carriagesAndTurrets';
import { AUGMENTS, ORDERS, RELICS } from './ordersAugmentsRelics';
import {
  ACHIEVEMENTS,
  BIOMES,
  DAILY_REWARDS,
  GUILD_CONTRACTS,
  LEAD_LOCOMOTIVES,
} from './biomesAndLocos';
import type {
  AnyCatalogItem,
  AugmentDef,
  CarriageDef,
  ItemCategory,
  LeadLocomotiveDef,
  OrderDef,
  RelicDef,
  TurretDef,
} from './types';

export {
  ACHIEVEMENTS,
  AUGMENTS,
  BIOMES,
  CARRIAGES,
  DAILY_REWARDS,
  GUILD_CONTRACTS,
  LEAD_LOCOMOTIVES,
  ORDERS,
  RELICS,
  TURRETS,
};

/** Complete 220-item Desert Engineering Catalog (38 + 44 + 68 + 36 + 34 = 220). */
export const ALL_CATALOG_ITEMS: AnyCatalogItem[] = [
  ...CARRIAGES,
  ...TURRETS,
  ...ORDERS,
  ...AUGMENTS,
  ...RELICS,
];

export const CATALOG_BY_ID: Record<string, AnyCatalogItem> = Object.fromEntries(
  ALL_CATALOG_ITEMS.map((item) => [item.id, item]),
);

export const CARRIAGE_BY_ID: Record<string, CarriageDef> = Object.fromEntries(
  CARRIAGES.map((c) => [c.id, c]),
);

export const TURRET_BY_ID: Record<string, TurretDef> = Object.fromEntries(
  TURRETS.map((t) => [t.id, t]),
);

export const ORDER_BY_ID: Record<string, OrderDef> = Object.fromEntries(
  ORDERS.map((o) => [o.id, o]),
);

export const AUGMENT_BY_ID: Record<string, AugmentDef> = Object.fromEntries(
  AUGMENTS.map((a) => [a.id, a]),
);

export const RELIC_BY_ID: Record<string, RelicDef> = Object.fromEntries(
  RELICS.map((r) => [r.id, r]),
);

export const LOCOMOTIVE_BY_ID: Record<string, LeadLocomotiveDef> = Object.fromEntries(
  LEAD_LOCOMOTIVES.map((l) => [l.id, l]),
);

export function getCatalogByCategory(cat: ItemCategory): AnyCatalogItem[] {
  switch (cat) {
    case 'carriage':
      return CARRIAGES;
    case 'turret':
      return TURRETS;
    case 'order':
      return ORDERS;
    case 'augment':
      return AUGMENTS;
    case 'relic':
      return RELICS;
  }
}

export const CATALOG_COUNTS = {
  carriages: CARRIAGES.length, // 38
  turrets: TURRETS.length, // 44
  orders: ORDERS.length, // 68
  augments: AUGMENTS.length, // 36
  relics: RELICS.length, // 34
  totalItems: ALL_CATALOG_ITEMS.length, // 220
  locomotives: LEAD_LOCOMOTIVES.length, // 5
} as const;
