import type { AnyCatalogItem, SynergyTag } from '../data/types';

export function esc(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 16 Custom Bespoke Hammered-Brass & Teal GUI Control Icons
 * from our Nano Banana 3 4x4 atlas (`ui_icons_atlas.webp`) — ZERO Unicode/generic icons!
 */
export type GuiIconName =
  | 'settings' // 0: Brass gear cog
  | 'back'     // 1: Riveted bronze left arrow
  | 'next'     // 2: Riveted bronze right arrow
  | 'pause'    // 3: Twin brass-teal pause bars
  | 'play'     // 4: Faceted bronze play triangle
  | 'sun'      // 5: Golden sun compass (Light mode)
  | 'lantern'  // 6: Glowing brass desert lantern (Dark mode)
  | 'sound'    // 7: Pressurized brass audio horn
  | 'mute'     // 8: Muted brass valve
  | 'haptics'  // 9: Hammered copper pulse plate
  | 'check'    // 10: Turquoise enamel checkmark in brass ring
  | 'loop'     // 11: Twin circular teal-brass restore/loop arrows
  | 'compass'  // 12: Ornate bronze compass rose star
  | 'seal'     // 13: Embossed geometric guild seal (achievements)
  | 'share'    // 14: Brass heliograph signal mirror
  | 'scroll';  // 15: Rolled parchment blueprint scroll

const GUI_ICON_INDEX: Record<GuiIconName, number> = {
  settings: 0,
  back: 1,
  next: 2,
  pause: 3,
  play: 4,
  sun: 5,
  lantern: 6,
  sound: 7,
  mute: 8,
  haptics: 9,
  check: 10,
  loop: 11,
  compass: 12,
  seal: 13,
  share: 14,
  scroll: 15,
};

export function guiIconHtml(name: GuiIconName, sizePx: number = 22): string {
  const idx = GUI_ICON_INDEX[name];
  const col = idx % 4;
  const row = Math.floor(idx / 4);
  const posX = (col / 3) * 100;
  const posY = (row / 3) * 100;
  return `<span class="gui-icon" style="width:${sizePx}px;height:${sizePx}px;background-position:${posX.toFixed(2)}% ${posY.toFixed(2)}%;" aria-hidden="true"></span>`;
}

/**
 * 32 Bespoke Nano Banana 3 Hammered-Brass Desert-Engineering Medallion Emblems
 * from our 8x4 transparent `emblems_atlas.webp`.
 */
export function emblemHtml(
  iconIndex: number,
  sizePx: number = 40,
  sealHue?: number,
): string {
  const idx = ((iconIndex % 32) + 32) % 32;
  const sheet = Math.floor(idx / 16); // 0 = left 4x4 sheet, 1 = right 4x4 sheet
  const local = idx % 16;
  const col = sheet * 4 + (local % 4);
  const row = Math.floor(local / 4);
  const bgPosX = (col / 7) * 100;
  const bgPosY = (row / 3) * 100;
  const borderStyle =
    sealHue !== undefined
      ? `border-color: hsl(${sealHue}, 58%, 50%);`
      : '';
  return `<span class="emblem-medallion" style="width:${sizePx}px;height:${sizePx}px;${borderStyle}">
    <span class="emblem-sprite" style="background-position:${bgPosX.toFixed(2)}% ${bgPosY.toFixed(2)}%;"></span>
  </span>`;
}

/**
 * Physical Twin Brass-and-Glass Sight-Tube gauge with etched graduation ticks & fluid shimmer.
 */
export function sightTubeHtml(
  label: string,
  value: number,
  max: number,
  kind: 'steam' | 'water' | 'hull',
  extraRight?: string,
): string {
  const pct = Math.max(0, Math.min(100, (value / Math.max(1, max)) * 100));
  const numText = extraRight ?? `${Math.round(value)}/${Math.round(max)}`;
  return `<div class="sight-tube">
    <div class="sight-tube-header">
      <span>${esc(label)}</span>
      <span style="font-family:var(--font-mono)">${esc(numText)}</span>
    </div>
    <div class="sight-tube-glass">
      <div class="sight-tube-fill ${kind}" style="width:${pct.toFixed(1)}%"></div>
      <div class="sight-tube-ticks"></div>
    </div>
  </div>`;
}

export function tagBadgesHtml(tags: SynergyTag[]): string {
  return `<div class="chip-row">${tags
    .map((t) => `<span class="tag-chip" style="padding:2px 8px;font-size:11px;pointer-events:none">${esc(t)}</span>`)
    .join('')}</div>`;
}

export function catalogItemSummaryHtml(item: AnyCatalogItem): string {
  if (item.category === 'carriage') {
    return `HP ${item.maxHp} · ARM ${item.armor} · STM ${item.steamGen >= 0 ? '+' : ''}${item.steamGen} · WTR ${item.waterGen >= 0 ? '+' : ''}${item.waterGen}`;
  }
  if (item.category === 'turret') {
    return `DMG ${item.damage}${item.salvoCount > 1 ? `×${item.salvoCount}` : ''} · ROF ${item.fireRate.toFixed(1)}/s · SHRED ${item.armorShred}`;
  }
  if (item.category === 'order') {
    const costs: string[] = [];
    if (item.steamCost > 0) costs.push(`${item.steamCost} Steam`);
    if (item.waterCost > 0) costs.push(`${item.waterCost} Water`);
    if (costs.length === 0) costs.push('0 Cost');
    return `${costs.join(' · ')} · ${item.targetType.toUpperCase()}`;
  }
  if (item.category === 'augment') {
    return `Coupling Augment · ${item.rarity}`;
  }
  return `Expedition Relic · ${item.rarity}`;
}
