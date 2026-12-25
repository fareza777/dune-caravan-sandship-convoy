import {
  BIOMES,
  CARRIAGE_BY_ID,
  LOCOMOTIVE_BY_ID,
  ORDER_BY_ID,
} from '../data/catalog';
import type { ActiveRunState, AnyCatalogItem, MapNode, MapNodeType } from '../data/types';
import type { CombatSnapshot } from '../engine/combatEngine';
import type {
  BazaarStock,
  SalvageChoice,
  SandstormDecision,
} from '../engine/mapGenerator';
import { evaluateConvoySynergies } from '../engine/synergyEngine';
import {
  emblemHtml,
  esc,
  guiIconHtml,
  sightTubeHtml,
  tagBadgesHtml,
} from './components';

const MAP_ICON_BY_TYPE: Record<MapNodeType, number> = {
  skirmish: 4,
  elite: 6,
  bazaar: 29,
  salvage: 11,
  sandstorm: 18,
  boss: 30,
};

const STANCE_LABELS: Record<string, string> = {
  tight: 'TIGHT',
  broadside: 'SIDE',
  wedge: 'WEDGE',
};

function renderLoadoutSummaryCard(run: ActiveRunState): string {
  const syn = evaluateConvoySynergies(run);
  return `<div class="recess-panel" style="padding:8px 10px;display:flex;flex-direction:column;gap:6px;width:100%">
    <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800">
      <span>Convoy Loadout (${run.carriages.length} Cars)</span>
      <span style="color:var(--teal-oasis)">${syn.coolingLoopCount} Loops · ${run.relicIds.length} Relics</span>
    </div>
    <div style="display:flex;gap:5px;overflow-x:auto">
      ${run.carriages
        .map((c) => {
          const def = CARRIAGE_BY_ID[c.defId];
          const tag = c.masterworkWelded ? 'MW' : (c.upgradeLevel ?? 1) > 1 ? `Mk${c.upgradeLevel}` : 'Mk1';
          return `<div style="flex:0 0 auto;display:flex;flex-direction:column;align-items:center;padding:4px 6px;border-radius:6px;background:var(--surface-parchment);border:1px solid var(--border-brass);min-width:60px">
            ${emblemHtml(def?.iconIndex ?? 0, 26, def?.sealHue)}
            <span style="font-size:10px;font-weight:800;color:${c.masterworkWelded ? 'var(--copper-main)' : 'var(--teal-oasis)'}">${tag}</span>
          </div>`;
        })
        .join('')}
    </div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px;font-size:11.5px;font-weight:800;text-align:center">
      <div>Scrapped: ${run.enemiesDestroyed}</div>
      <div>Rammed: ${run.bouldersRammed ?? 0}</div>
      <div>Dodged: ${run.mortarsDodged ?? 0}</div>
    </div>
  </div>`;
}

export function renderExpeditionMap(
  run: ActiveRunState,
  selectedCarriageIndex: number | null,
): string {
  const biome = BIOMES[run.biomeIndex % BIOMES.length];
  const syn = evaluateConvoySynergies(run);
  const loco = LOCOMOTIVE_BY_ID[run.locomotiveId];
  const nodeById = new Map(run.mapNodes.map((n) => [n.id, n]));

  // Derive clean symmetric non-overlapping coords from (row, col) so even resumed runs from older saves have zero pin overlap!
  const maxRow = Math.max(1, ...run.mapNodes.map((n) => n.row));
  const rowCounts = new Map<number, number>();
  for (const n of run.mapNodes) {
    rowCounts.set(n.row, (rowCounts.get(n.row) ?? 0) + 1);
  }
  const posOf = (n: MapNode): { x: number; y: number } => {
    const cnt = rowCounts.get(n.row) ?? 1;
    const x =
      cnt <= 1
        ? 0.5
        : cnt === 2
          ? n.col === 0
            ? 0.28
            : 0.72
          : n.col === 0
            ? 0.18
            : n.col === 1
              ? 0.5
              : 0.82;
    const y = 0.9 - (n.row / maxRow) * 0.81;
    return { x, y };
  };

  const lines: string[] = [];
  for (const n of run.mapNodes) {
    const p1 = posOf(n);
    for (const nextId of n.nextIds) {
      const target = nodeById.get(nextId);
      if (!target) continue;
      const p2 = posOf(target);
      const activeEdge = n.visited && target.available;
      lines.push(
        `<line x1="${(p1.x * 100).toFixed(1)}%" y1="${(p1.y * 100).toFixed(1)}%" x2="${(p2.x * 100).toFixed(1)}%" y2="${(p2.y * 100).toFixed(1)}%" stroke="${activeEdge ? '#28bdb8' : '#b8823c'}" stroke-width="${activeEdge ? 3.5 : 2.2}" stroke-dasharray="6 5" opacity="${activeEdge ? 1 : 0.72}" />`,
      );
    }
  }

  return `<div class="map-screen anim-screen">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
      <button class="brass-clasp sandstone compact" data-action="nav" data-screen="hub">${guiIconHtml('back', 18)}<span>Hub</span></button>
      <div style="text-align:center;flex:1">
        <div style="font-family:var(--font-display);font-weight:800;font-size:16px">${esc(biome.name)}</div>
        <div style="font-size:12px;font-weight:800;color:var(--teal-oasis)">Act ${run.biomeIndex + 1} · T-${run.difficultyTier} · ${run.tradeBrass} Brass</div>
      </div>
      <button class="brass-clasp sandstone icon-only" data-action="nav" data-screen="settings">${guiIconHtml('settings', 22)}</button>
    </div>

    <div class="combat-gauges-grid">
      ${sightTubeHtml('Hull', run.hullHp, run.hullMaxHp, 'hull')}
      ${sightTubeHtml('Water', run.water, run.maxWater, 'water')}
      ${sightTubeHtml('Coal', run.coal, run.maxCoal, 'steam')}
    </div>

    <div class="map-parchment-table" id="map-scroll-box">
      <div class="map-parchment-inner">
        <svg class="map-svg">${lines.join('')}</svg>
        ${run.mapNodes
          .map((n) => {
            const p = posOf(n);
            const stateCls = n.visited ? 'visited' : n.available ? 'available' : 'locked';
            const bossCls = n.type === 'boss' ? 'boss' : '';
            return `<button class="map-pin ${stateCls} ${bossCls}" style="left:${(p.x * 100).toFixed(1)}%;top:${(p.y * 100).toFixed(1)}%" ${n.available ? `data-action="enter-node" data-id="${n.id}"` : 'disabled'}>
              ${emblemHtml(MAP_ICON_BY_TYPE[n.type], n.type === 'boss' ? 34 : 26)}
              <span class="map-pin-label">${esc(n.type === 'boss' ? 'BOSS' : n.eliteModifier ? n.eliteModifier.split(' ')[0] : n.type.toUpperCase())}</span>
            </button>`;
          })
          .join('')}
      </div>
    </div>

    <div class="sandstone-plate" style="padding:7px 9px;display:flex;flex-direction:column;gap:5px">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <span style="font-family:var(--font-display);font-weight:800;font-size:12.5px">${esc(loco.name)} · Tap 2 to Swap</span>
        <span style="display:inline-flex;align-items:center;gap:4px;font-size:11.5px;font-weight:800;color:var(--teal-oasis)">
          ${syn.coolingLoopCount > 0 ? `${guiIconHtml('loop', 15)} ${syn.coolingLoopCount} Loop` : `${syn.totalSteamPerSec} STM/s`}
        </span>
      </div>

      <div style="display:flex;gap:5px;overflow-x:auto;padding-bottom:1px">
        ${run.carriages
          .map((car, idx) => {
            const def = CARRIAGE_BY_ID[car.defId];
            const st = syn.carriages[idx];
            const isSel = selectedCarriageIndex === idx;
            const mk = car.upgradeLevel ?? 1;
            return `<button data-action="map-swap-car" data-idx="${idx}" style="flex:0 0 auto;min-width:78px;padding:5px 6px;border-radius:8px;border:2px solid ${isSel ? '#20a8a6' : st?.inCoolingLoop ? '#2fb0ad' : st?.isPressureBoosted ? '#e0962b' : 'var(--border-brass)'};background:${isSel ? 'rgba(32,168,166,0.2)' : 'var(--surface-parchment)'};display:flex;flex-direction:column;align-items:center;gap:2px;cursor:pointer;color:var(--ink-primary)">
              ${emblemHtml(def?.iconIndex ?? 0, 26, def?.sealHue)}
              <span style="font-size:10.5px;font-weight:800;max-width:74px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${mk > 1 ? `Mk${mk} ` : ''}${esc(def?.name ?? 'Car')}</span>
              <span style="font-size:9.5px;font-weight:800;color:${st?.inCoolingLoop ? 'var(--teal-oasis)' : st?.isPressureBoosted ? 'var(--copper-main)' : 'var(--ink-muted)'}">
                ${st?.inCoolingLoop ? 'LOOP' : st?.isPressureBoosted ? `${st.fireRateMult.toFixed(1)}× ROF` : car.turretId ? 'TURRET' : def?.role.toUpperCase()}
              </span>
            </button>`;
          })
          .join('')}
      </div>

      ${
        syn.activeSynergyTiers.length > 0
          ? `<div class="chip-row">${syn.activeSynergyTiers
              .map(
                (t) =>
                  `<span class="tag-chip active" style="padding:2px 8px;font-size:11px;pointer-events:none">${t.tag} (${t.count}) T${t.tier}</span>`,
              )
              .join('')}</div>`
          : ''
      }
    </div>
  </div>`;
}

const COMPACT_BIOME_NAMES: Record<string, string> = {
  salt_flats: 'Salt Flats',
  red_canyon: 'Red Canyon',
  obsidian_ridge: 'Obsidian Ridge',
  citadel_oasis: 'Citadel Oasis',
};

export function renderCombatShell(
  run: ActiveRunState,
  snap: CombatSnapshot,
  selectedHandIdx: number | null,
  paused: boolean,
  victoryDraft: { item: AnyCatalogItem; synergyHint: string | null }[] | null,
): string {
  const biome = BIOMES[run.biomeIndex % BIOMES.length];
  const shortBiome = COMPACT_BIOME_NAMES[biome.id] ?? biome.name;
  const isFive = snap.handOrderIds.length >= 5;
  const ultReady = snap.ultimateCharge >= 100;

  return `<div class="combat-screen" id="combat-root">
    <canvas id="combat-gl-canvas" class="combat-canvas-layer"></canvas>
    <canvas id="combat-fx-canvas" class="combat-canvas-layer"></canvas>

    <div class="combat-hud-top">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
        <div class="brass-pill combat-wave-pill" style="font-size:11.5px;padding:4px 9px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:146px">
          ${snap.isBossFight ? `BOSS P${snap.bossPhase}` : `${esc(shortBiome)} · W${snap.waveIndex}/${snap.totalWaves}`}
        </div>
        <div style="display:flex;gap:4px;align-items:center;flex-shrink:0">
          <span class="brass-pill combat-brass-pill" style="font-size:11px;padding:4px 7px;white-space:nowrap">${run.tradeBrass} B</span>
          <button class="brass-clasp sandstone compact combat-stance-btn" style="min-height:32px;padding:3px 7px;font-size:10.5px;white-space:nowrap" data-action="combat-stance" title="Cycle Formation Stance">${STANCE_LABELS[snap.stance] ?? 'TIGHT'}</button>
          <button class="brass-clasp sandstone compact combat-speed-btn" style="min-height:32px;padding:3px 7px;font-size:10.5px;white-space:nowrap" data-action="combat-speed">${snap.speedMultiplier}×</button>
          <button class="brass-clasp sandstone icon-only" style="min-height:32px;min-width:34px" data-action="combat-pause" title="Pause">${guiIconHtml('pause', 18)}</button>
        </div>
      </div>

      <div class="combat-gauges-grid">
        ${sightTubeHtml('Hull', snap.hullHp, snap.hullMaxHp, 'hull')}
        ${sightTubeHtml('Steam', snap.steam, snap.maxSteam, 'steam', `${Math.round(snap.steam)}`)}
        ${sightTubeHtml('Water', snap.water, snap.maxWater, 'water', `${Math.round(snap.water)}`)}
      </div>

      <div class="combat-synergy-bar">
        ${run.isTestRig ? `<span class="synergy-chip" style="border-color:#4de8de;color:#c2fffc">CODEX TEST RIG</span>` : ''}
        ${snap.tacticalSlowMo ? `<span class="synergy-chip" style="border-color:#ffe07a;color:#fff6cc">0.25× SLOW-MO AIM</span>` : ''}
        ${snap.overheatProgress > 0.25 ? `<span class="synergy-chip warn">VENTING ${Math.round(snap.overheatProgress * 100)}%</span>` : ''}
        ${snap.slipstreamTimer > 0 ? `<span class="synergy-chip loop">TAILWIND ${snap.slipstreamTimer.toFixed(0)}s</span>` : ''}
        ${snap.synergy.coolingLoopCount > 0 ? `<span class="synergy-chip loop">${guiIconHtml('loop', 14)} ${snap.synergy.coolingLoopCount} Loop</span>` : ''}
        ${snap.lowCoalWarning ? `<span class="synergy-chip warn">LOW COAL (-20% SPD)</span>` : ''}
        ${snap.activeBuffs.sandBrakeTimer > 0 ? `<span class="synergy-chip">ANCHOR ${snap.activeBuffs.sandBrakeTimer.toFixed(0)}s</span>` : ''}
        ${snap.activeBuffs.dustScreenTimer > 0 ? `<span class="synergy-chip">DUST ${snap.activeBuffs.dustScreenTimer.toFixed(0)}s</span>` : ''}
        ${snap.activeBuffs.ramSurgeTimer > 0 ? `<span class="synergy-chip">RAM ${snap.activeBuffs.ramSurgeTimer.toFixed(0)}s</span>` : ''}
        ${snap.activeBuffs.overpressureTimer > 0 ? `<span class="synergy-chip">OVERDRIVE ${snap.activeBuffs.overpressureTimer.toFixed(0)}s</span>` : ''}
      </div>
    </div>

    ${
      snap.bossIntroTimer > 0 && snap.isBossFight
        ? `<div class="boss-warning-banner anim-modal">
            <img src="./art/banner_boss_warning.webp" alt="Mega-Crawler Boss Warning" />
            <div class="boss-warning-caption">
              <span>MEGA-CRAWLER DETECTED</span>
              <strong>${esc(snap.bossName)}</strong>
            </div>
          </div>`
        : ''
    }

    <!-- Bottom Lane Rudder + Ultimate Throttle Lever + Hammered Bronze Command Tablets -->
    <div class="combat-hand-dock">
      <div class="combat-armed-slot">
        ${
          selectedHandIdx !== null && snap.handOrderIds[selectedHandIdx]
            ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 10px;background:rgba(32,16,6,0.95);border-radius:8px;border:1.5px solid #e8ad44;color:#fff4d4;font-size:12.5px;font-weight:700">
                <span>${esc(ORDER_BY_ID[snap.handOrderIds[selectedHandIdx]]?.description ?? '')}</span>
                <button class="brass-clasp compact" style="min-height:32px;padding:4px 12px" data-action="execute-selected-order">Fire</button>
              </div>`
            : ''
        }
      </div>

      <div class="combat-tactical-bar">
        <button class="brass-clasp sandstone compact steer-left-btn" style="min-height:40px;padding:4px 8px" data-action="steer-lane" data-dir="-1" ${snap.laneIndex <= -1 ? 'disabled' : ''}>
          ${guiIconHtml('back', 18)}<span>L</span>
        </button>
        <button class="ultimate-lever-btn ${ultReady ? 'ready' : ''}" data-action="trigger-ultimate" ${ultReady ? '' : 'disabled'}>
          <span class="ultimate-lever-fill" style="width:${Math.min(100, Math.round(snap.ultimateCharge))}%"></span>
          <span class="ultimate-lever-label" style="position:relative;z-index:2">${ultReady ? `PULL: ${esc(snap.ultimateName)}!` : `${esc(snap.ultimateName)} ${Math.floor(snap.ultimateCharge)}%`}</span>
        </button>
        <button class="brass-clasp sandstone compact steer-right-btn" style="min-height:40px;padding:4px 8px" data-action="steer-lane" data-dir="1" ${snap.laneIndex >= 1 ? 'disabled' : ''}>
          <span>R</span>${guiIconHtml('next', 18)}
        </button>
      </div>

      <div class="combat-cards-wrap" style="display:flex;flex-direction:column;gap:6px">
        <div class="command-hand-row ${isFive ? 'five' : ''}">
          ${snap.handOrderIds
            .map((oid, idx) => {
              const def = ORDER_BY_ID[oid];
              if (!def) return '';
              const affordable = snap.steam >= def.steamCost && snap.water >= def.waterCost;
              const sel = selectedHandIdx === idx;
              return `<button class="bronze-tablet-card ${sel ? 'selected' : ''}" data-action="tap-order" data-idx="${idx}" ${affordable ? '' : 'disabled'}>
                <div class="tablet-cost-row">
                  ${def.steamCost > 0 ? `<span class="tablet-cost-pill steam">${def.steamCost}S</span>` : ''}
                  ${def.waterCost > 0 ? `<span class="tablet-cost-pill water">${def.waterCost}W</span>` : ''}
                  ${def.steamCost === 0 && def.waterCost === 0 ? `<span class="tablet-cost-pill steam">0</span>` : ''}
                </div>
                ${emblemHtml(def.iconIndex, 36, def.sealHue)}
                <div class="tablet-name">${esc(def.name)}</div>
                <div class="tablet-tag">${def.targetType === 'carriage' ? 'Carriage' : def.targetType === 'battlefield' ? 'Zone' : 'Convoy'}</div>
              </button>`;
            })
            .join('')}
        </div>
      </div>
    </div>

    ${
      paused && snap.status === 'active'
        ? `<div class="modal-backdrop">
            <div class="sandstone-plate modal-card anim-modal">
              <h3 class="section-heading">Convoy Paused</h3>
              <p class="narrative-text" style="margin:0">
                Use L/R rudders to swerve out of red mortar rings or counter-ram drillers. Drag linked carriages vertically to ignite live hose loops.
              </p>
              ${
                !run.emergencyPatchUsed
                  ? `<button class="brass-clasp teal" data-action="emergency-hull-patch">Emergency Patch (+45% Hull · Ad)</button>`
                  : ''
              }
              <button class="brass-clasp" data-action="combat-resume">${guiIconHtml('play', 20)}<span>Resume</span></button>
              <button class="brass-clasp sandstone" data-action="${run.isTestRig ? 'exit-test-rig' : 'nav'}" data-screen="hub">${guiIconHtml('back', 18)}<span>${run.isTestRig ? 'Exit Test Rig to Codex' : 'Hub (Auto-Saved)'}</span></button>
            </div>
          </div>`
        : ''
    }

    ${
      snap.status === 'victory'
        ? `<div class="modal-backdrop">
            <div class="sandstone-plate modal-card anim-modal">
              <div style="text-align:center">
                ${emblemHtml(snap.isBossFight ? 15 : 29, 52)}
                <h3 class="section-heading" style="margin-top:4px">${snap.isBossFight ? 'Boss Relic Vault!' : 'Salvage Blueprint Draft'}</h3>
                <div style="font-size:13px;font-weight:800;color:var(--teal-oasis)">
                  ${snap.enemiesKilled} Scrapped · +${snap.brassEarned} Brass · Choose 1 Blueprint
                </div>
              </div>

              ${
                victoryDraft && victoryDraft.length > 0
                  ? `<div style="display:flex;flex-direction:column;gap:7px">
                      ${victoryDraft
                        .map(
                          (pick, idx) => `<div class="item-row-card" style="cursor:pointer" data-action="pick-victory-draft" data-idx="${idx}">
                            ${emblemHtml(pick.item.iconIndex, 42, pick.item.sealHue)}
                            <div style="flex:1;min-width:0">
                              <div style="font-weight:800;font-size:13.5px">${esc(pick.item.name)}</div>
                              <div class="rarity-${pick.item.rarity}" style="font-size:11px;font-weight:800;text-transform:uppercase">${pick.item.rarity} ${pick.item.category}</div>
                              <div style="font-size:12px;color:var(--ink-secondary)">${esc(pick.item.description)}</div>
                              ${pick.synergyHint ? `<span class="synergy-hint-badge">${guiIconHtml('loop', 13)} ${esc(pick.synergyHint)}</span>` : ''}
                            </div>
                            <button class="brass-clasp teal compact" data-action="pick-victory-draft" data-idx="${idx}">Pick</button>
                          </div>`,
                        )
                        .join('')}
                    </div>`
                  : ''
              }

              ${
                run.isTestRig
                  ? `<button class="brass-clasp teal" data-action="exit-test-rig">Return to Compendium Codex</button>`
                  : `<button class="brass-clasp sandstone compact" data-action="finish-combat-victory">Skip Draft (+45 Trade Brass)</button>`
              }
            </div>
          </div>`
        : ''
    }

    ${
      snap.status === 'defeat'
        ? `<div class="modal-backdrop">
            <div class="sandstone-plate modal-card anim-modal">
              <div style="text-align:center">
                ${emblemHtml(10, 52)}
                <h3 class="section-heading" style="margin-top:4px;color:var(--danger-rust)">Convoy Hull Breached</h3>
                <div style="font-size:13px;font-weight:800;color:var(--ink-secondary);margin-top:2px">
                  Score ${run.score.toLocaleString()} · ${run.nodesCleared} Nodes Cleared
                </div>
              </div>
              ${renderLoadoutSummaryCard(run)}
              ${
                !run.isTestRig && !run.emergencyPatchUsed
                  ? `<button class="brass-clasp teal" data-action="emergency-hull-patch">Emergency Oasis Patch (+45% · Ad)</button>`
                  : ''
              }
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
                <button class="brass-clasp sandstone compact" data-action="share-progress">${guiIconHtml('share', 18)}<span>Share</span></button>
                <button class="brass-clasp compact" data-action="${run.isTestRig ? 'exit-test-rig' : 'finish-combat-defeat'}">${run.isTestRig ? 'To Codex' : 'Drydock'}</button>
              </div>
            </div>
          </div>`
        : ''
    }
  </div>`;
}

export function renderBazaar(
  run: ActiveRunState,
  node: MapNode,
  stock: BazaarStock,
  maxCars: number,
): string {
  const extraUsed = run.extraBazaarUsedNodeId === node.id;
  const weldCandidateIdx = run.carriages.findIndex((c) => !c.masterworkWelded);
  return `<div class="subscreen anim-screen">
    <div class="location-hero-banner" style="background-image:url('./art/bg_bazaar_oasis.webp')">
      <div class="location-hero-overlay">
        <h2 class="section-heading" style="color:#fff8e6;text-shadow:0 2px 6px rgba(0,0,0,0.8)">Oasis Bazaar</h2>
        <span class="brass-pill">${run.tradeBrass} BRASS</span>
      </div>
    </div>

    <div class="combat-gauges-grid">
      ${sightTubeHtml('Hull', run.hullHp, run.hullMaxHp, 'hull')}
      ${sightTubeHtml('Water', run.water, run.maxWater, 'water')}
      ${sightTubeHtml('Coal', run.coal, run.maxCoal, 'steam')}
    </div>

    <div class="sandstone-plate" style="padding:8px 10px;display:grid;grid-template-columns:repeat(3,1fr);gap:6px">
      <button class="brass-clasp sandstone compact" data-action="bazaar-supply" data-kind="hull" ${run.tradeBrass < stock.repairCost || run.hullHp >= run.hullMaxHp ? 'disabled' : ''}>+70 Hull (${stock.repairCost}B)</button>
      <button class="brass-clasp teal compact" data-action="bazaar-supply" data-kind="water" ${run.tradeBrass < stock.waterRefillCost || run.water >= run.maxWater ? 'disabled' : ''}>+40 Wtr (${stock.waterRefillCost}B)</button>
      <button class="brass-clasp compact" data-action="bazaar-supply" data-kind="coal" ${run.tradeBrass < stock.coalRefillCost || run.coal >= run.maxCoal ? 'disabled' : ''}>+40 Coal (${stock.coalRefillCost}B)</button>
    </div>

    <div class="subscreen-scroll">
      <!-- Foundry Services: Reinforce Carriage to Mk II/III + Masterwork Weld Fusion + Deck Trim -->
      <div class="sandstone-plate" style="padding:9px 11px;display:flex;flex-direction:column;gap:6px">
        <div style="font-family:var(--font-display);font-weight:800;font-size:13.5px">Foundry Forge, Weld Fusion & Deck</div>
        <div style="display:flex;gap:6px;overflow-x:auto">
          ${run.carriages
            .map((car, idx) => {
              const def = CARRIAGE_BY_ID[car.defId];
              const mk = car.upgradeLevel ?? 1;
              const cost = stock.forgeUpgradeCost * mk;
              const maxed = mk >= 3;
              return `<button class="brass-clasp sandstone compact" style="flex:0 0 auto;font-size:11.5px" data-action="bazaar-forge-car" data-idx="${idx}" ${maxed || run.tradeBrass < cost ? 'disabled' : ''}>
                ${esc((def?.name ?? 'Car').split(' ')[0])} ${maxed ? 'MAX' : `→Mk${mk + 1} (${cost}B)`}
              </button>`;
            })
            .join('')}
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
          <button class="brass-clasp teal compact" style="font-size:11.5px" data-action="bazaar-weld-fusion" data-idx="${weldCandidateIdx}" ${stock.weldedThisVisit || weldCandidateIdx < 0 || run.tradeBrass < stock.weldFusionCost ? 'disabled' : ''}>
            ${stock.weldedThisVisit ? 'Welded' : `Masterwork Weld (${stock.weldFusionCost}B)`}
          </button>
          <button class="brass-clasp sandstone compact" style="font-size:11.5px" data-action="bazaar-purge-order" ${stock.purgedThisVisit || run.deckOrderIds.length <= 5 || run.tradeBrass < stock.deckPurgeCost ? 'disabled' : ''}>
            ${stock.purgedThisVisit ? 'Trimmed' : `Trim Deck (${stock.deckPurgeCost}B)`}
          </button>
        </div>
      </div>

      ${stock.items
        .map((entry, idx) => {
          const it = entry.item;
          const carsFull = it.category === 'carriage' && run.carriages.length >= maxCars;
          const disabled = entry.purchased || run.tradeBrass < entry.finalPrice || carsFull;
          return `<div class="item-row-card" style="opacity:${entry.purchased ? 0.5 : 1}">
            ${emblemHtml(it.iconIndex, 44, it.sealHue)}
            <div style="flex:1;min-width:0">
              <div style="font-weight:800;font-size:14px">${esc(it.name)}</div>
              <div class="rarity-${it.rarity}" style="font-size:11.5px;font-weight:800;text-transform:uppercase">${it.rarity} ${it.category}</div>
              <div style="font-size:12.5px;color:var(--ink-secondary)">${esc(it.description)}</div>
              ${entry.synergyHint ? `<span class="synergy-hint-badge">${guiIconHtml('loop', 13)} ${esc(entry.synergyHint)}</span>` : ''}
              ${tagBadgesHtml(it.tags)}
            </div>
            <button class="brass-clasp compact" data-action="bazaar-buy" data-idx="${idx}" ${disabled ? 'disabled' : ''}>
              ${entry.purchased ? 'Owned' : carsFull ? 'Full' : `${entry.finalPrice} B`}
            </button>
          </div>`;
        })
        .join('')}
    </div>

    <div style="display:grid;grid-template-columns:${extraUsed ? '1fr' : '1fr 1fr'};gap:8px">
      ${
        !extraUsed
          ? `<button class="brass-clasp teal compact" data-action="bazaar-extra-ad">+2 Blueprints (Ad)</button>`
          : ''
      }
      <button class="brass-clasp" data-action="leave-node"><span>Depart</span>${guiIconHtml('next', 18)}</button>
    </div>
  </div>`;
}

export function renderSalvageYard(choices: SalvageChoice[]): string {
  return `<div class="subscreen anim-screen">
    <div class="location-hero-banner" style="background-image:url('./art/bg_salvage_yard.webp')">
      <div class="location-hero-overlay">
        <h2 class="section-heading" style="color:#fff8e6;text-shadow:0 2px 6px rgba(0,0,0,0.8)">Scrap Salvage Yard</h2>
      </div>
    </div>
    <div class="sandstone-plate" style="padding:10px 12px">
      <p class="narrative-text" style="margin:0;font-size:13.5px">
        Half-buried crawler chassis line the dune trench. Couple one intact module onto your convoy or strip bronze plates for Trade Brass.
      </p>
    </div>
    <div class="subscreen-scroll">
      ${choices
        .map(
          (ch, idx) => `<div class="item-row-card">
            ${emblemHtml(ch.item ? ch.item.iconIndex : 29, 44, ch.item?.sealHue)}
            <div style="flex:1">
              <div style="font-weight:800;font-size:14px">${esc(ch.title)}</div>
              <div style="font-size:12.5px;color:var(--ink-secondary)">${esc(ch.subtitle)}</div>
            </div>
            <button class="brass-clasp compact" data-action="pick-salvage" data-idx="${idx}">Take</button>
          </div>`,
        )
        .join('')}
    </div>
  </div>`;
}

export function renderSandstormHazard(event: {
  headline: string;
  narrative: string;
  options: SandstormDecision[];
}): string {
  return `<div class="subscreen anim-screen">
    <h2 class="section-heading">${esc(event.headline)}</h2>
    <div class="sandstone-plate" style="padding:12px 13px;display:flex;align-items:center;gap:12px">
      ${emblemHtml(18, 54)}
      <p class="narrative-text" style="margin:0">A blinding alkali gale sweeps the ridge. Choose your convoy engineering stance.</p>
    </div>
    <div class="subscreen-scroll">
      ${event.options
        .map(
          (opt, idx) => `<div class="item-row-card" style="flex-direction:column;align-items:stretch;gap:8px">
            <div style="font-family:var(--font-display);font-weight:800;font-size:15px">${esc(opt.title)}</div>
            <p class="narrative-text" style="margin:0;font-size:13.5px">${esc(opt.description)}</p>
            <button class="brass-clasp compact" data-action="pick-storm" data-idx="${idx}">Execute Order</button>
          </div>`,
        )
        .join('')}
    </div>
  </div>`;
}

export function renderRunVictoryScreen(run: ActiveRunState): string {
  const guildReward = Math.round(260 + run.score * 0.08 + run.difficultyTier * 48);
  return `<div class="subscreen anim-screen" style="justify-content:center">
    <div class="sandstone-plate anim-modal" style="padding:18px 16px;display:flex;flex-direction:column;gap:12px;align-items:center">
      ${emblemHtml(15, 72)}
      <h2 class="section-heading" style="font-size:23px;text-align:center">Citadel Oasis Reached!</h2>
      <div style="font-size:14px;font-weight:800;color:var(--teal-oasis)">
        Score ${run.score.toLocaleString()} · +${guildReward} Guild Brass · +450 Rank XP
      </div>
      ${renderLoadoutSummaryCard(run)}
      <div class="geo-divider"><span class="geo-divider-gem"></span></div>
      <p class="narrative-text" style="margin:0">
        Your Sandship Convoy rolls triumphantly beneath the alabaster aqueducts of Citadel Oasis. Your blueprint record and Guild Brass reward are now logged in Drydock.
      </p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%">
        <button class="brass-clasp sandstone" data-action="share-progress">${guiIconHtml('share', 18)}<span>Share</span></button>
        <button class="brass-clasp teal" data-action="claim-run-victory">Claim</button>
      </div>
    </div>
  </div>`;
}
