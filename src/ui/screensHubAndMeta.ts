import { ADMOB_CONFIG } from '../config/admobConfig';
import {
  ACHIEVEMENTS,
  ALL_CATALOG_ITEMS,
  CATALOG_COUNTS,
  DAILY_REWARDS,
  LEAD_LOCOMOTIVES,
} from '../data/catalog';
import {
  ALL_SYNERGY_TAGS,
  type AnyCatalogItem,
  type GameMode,
  type ItemCategory,
  type SaveData,
  type SynergyTag,
} from '../data/types';
import {
  canClaimDailyReward,
  computeOfflineRewards,
  getMaxCarriagesForRun,
  getUnclaimedAchievements,
} from '../engine/saveSystem';
import {
  catalogItemSummaryHtml,
  emblemHtml,
  esc,
  guiIconHtml,
  tagBadgesHtml,
} from './components';

export interface HubUiState {
  selectedLocoId: string;
  selectedMode: GameMode;
  difficultyTier: number;
  cinematicScene: 1 | 2 | 3;
  onboardingSlide: number;
  compendiumCategory: 'all' | ItemCategory | 'locomotive';
  compendiumTag: 'all' | SynergyTag;
  compendiumSelectedItem: AnyCatalogItem | null;
  showPrivacyModal: boolean;
  confirmResetStep: boolean;
  offlineClaimedThisSession: boolean;
  removeAdsPrice: string;
}

export function renderGameSplash(): string {
  return `<div class="splash-screen splash-game" data-action="skip-splash-1">
    <div class="splash-title-plate">
      <h1 class="splash-title">DUNE CARAVAN</h1>
      <p class="splash-subtitle">Sandship Convoy</p>
    </div>
    <div style="width:86%;display:flex;flex-direction:column;gap:10px;align-items:center">
      <div class="sight-tube" style="width:100%">
        <div class="sight-tube-header">
          <span>PRESSURIZING BOILERS</span>
          <span>100%</span>
        </div>
        <div class="sight-tube-glass">
          <div class="sight-tube-fill steam" style="width:100%"></div>
          <div class="sight-tube-ticks"></div>
        </div>
      </div>
      <span style="font-size:13px;font-weight:800;color:#2f1606;background:rgba(253,245,226,0.92);padding:5px 16px;border-radius:99px;border:1.5px solid #a26b2a">Tap to continue</span>
    </div>
  </div>`;
}

export function renderF7Splash(): string {
  return `<div class="splash-screen splash-f7" data-action="skip-splash-2">
    <video id="f7-splash-video" autoplay muted playsinline preload="auto" poster="./brand/f7_splash_final_frame.png">
      <source src="./brand/f7_splash_portrait_silent.mp4" type="video/mp4" />
    </video>
    <div class="splash-skip-hint">F7 Developer · Tap to Skip</div>
  </div>`;
}

export const CINEMATIC_SCENES: {
  scene: 1 | 2 | 3;
  kicker: string;
  caption: string;
  backdrop: string;
  durationMs: number;
}[] = [
  {
    scene: 1,
    kicker: 'ACT I · THE FOUR EXPANSES',
    caption:
      'Beyond the salt flats, four relentless desert expanses divide the foundry cities from Citadel Oasis.',
    backdrop: './art/bg_desert_vista_light.webp',
    durationMs: 6500,
  },
  {
    scene: 2,
    kicker: 'THE SANDSHIP CONVOY',
    caption:
      'Only an armored Sandship Convoy can cross—linked carriage by carriage, driven by live steam, condensed water, and geometric sails.',
    backdrop: './art/splash_dune_caravan.webp',
    durationMs: 8500,
  },
  {
    scene: 3,
    kicker: 'CHIEF NAVIGATOR ORDERS',
    caption:
      'Couple your boilers. Aim the broadside. Command the dunes, Chief Navigator.',
    backdrop: './art/map_parchment_bg.webp',
    durationMs: 6200,
  },
];

export function renderCinematicIntro(sceneNum: 1 | 2 | 3, sfxEnabled: boolean): string {
  const sc = CINEMATIC_SCENES[sceneNum - 1];
  return `<div class="cinematic-screen">
    <div class="cinematic-backdrop" style="background-image:url('${sc.backdrop}')" key="${sceneNum}"></div>
    <div class="cinematic-vignette"></div>

    <div class="cinematic-top">
      <div class="brass-pill">
        ${guiIconHtml('compass', 20)}
        <span>INTRO ${sceneNum}/3 · ENGLISH VO</span>
      </div>
      <div style="display:flex;gap:6px">
        <button class="brass-clasp sandstone icon-only" data-action="toggle-sfx" title="Toggle Voice-Over & SFX">
          ${guiIconHtml(sfxEnabled ? 'sound' : 'mute', 22)}
        </button>
        <button class="brass-clasp sandstone compact" data-action="skip-cinematic">
          <span>Skip</span>
          ${guiIconHtml('next', 18)}
        </button>
      </div>
    </div>

    <div class="cinematic-bottom">
      <div class="cinematic-caption-plate">
        <div class="cinematic-kicker">${esc(sc.kicker)}</div>
        <p class="cinematic-quote">${esc(sc.caption)}</p>
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
        <div style="display:flex;gap:8px;flex:1">
          ${[1, 2, 3]
            .map(
              (n) =>
                `<div style="flex:1;height:6px;border-radius:99px;background:${n <= sceneNum ? '#f2ba49' : 'rgba(255,240,200,0.25)'};transition:background 0.3s ease"></div>`,
            )
            .join('')}
        </div>
        <button class="brass-clasp teal compact" data-action="cinematic-next">
          <span>${sceneNum < 3 ? 'Next' : 'Begin'}</span>
          ${guiIconHtml('play', 18)}
        </button>
      </div>
    </div>
  </div>`;
}

const ONBOARDING_SLIDES = [
  {
    icon: 0,
    title: 'Linked Sandship Convoy',
    bullets: ['3–7 Modular Carriages', 'Live Steam & Water Hoses', '60 FPS Portrait Control'],
    body: 'Guide an armored desert convoy across four sunlit biomes toward Citadel Oasis.',
  },
  {
    icon: 8,
    title: 'Positional Hose Synergies',
    bullets: ['Booster + 2 Artillery = 2× Salvo', 'Condenser + Heat Vent = Infinite Loop', 'Drag Cars Anytime'],
    body: 'Coupling order powers your entire chain—swap carriages mid-battle to ignite live loops.',
  },
  {
    icon: 16,
    title: 'Command Tablets & Focus-Fire',
    bullets: ['Tap Dunes → Aim Reticle', 'Play Bronze Tablets', '40ms Prow Ram Impacts'],
    body: 'Focus-fire hostile drillers while deploying Sand-Brakes, Dust Screens, and Broadside Volleys.',
  },
];

export function renderOnboarding(slideIdx: number): string {
  const slide = ONBOARDING_SLIDES[Math.max(0, Math.min(ONBOARDING_SLIDES.length - 1, slideIdx))];
  const isLast = slideIdx >= ONBOARDING_SLIDES.length - 1;
  return `<div class="subscreen anim-screen" style="justify-content:space-between;background-image:linear-gradient(180deg, rgba(250,240,218,0.82), rgba(235,212,172,0.95)), url('/art/bg_desert_vista_light.webp');background-size:cover;">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <span class="brass-pill">${guiIconHtml('scroll', 18)} BRIEFING ${slideIdx + 1}/${ONBOARDING_SLIDES.length}</span>
      <button class="brass-clasp sandstone compact" data-action="finish-onboarding">Skip</button>
    </div>

    <div class="sandstone-plate anim-modal" style="padding:18px 16px;display:flex;flex-direction:column;gap:12px;align-items:center">
      ${emblemHtml(slide.icon, 78)}
      <h2 class="section-heading" style="font-size:22px;text-align:center">${esc(slide.title)}</h2>

      <div style="display:flex;flex-direction:column;gap:6px;width:100%">
        ${slide.bullets
          .map(
            (b) => `<div class="recess-panel" style="padding:7px 11px;display:flex;align-items:center;gap:8px;font-weight:800;font-size:13.5px">
              ${guiIconHtml('check', 18)}
              <span>${esc(b)}</span>
            </div>`,
          )
          .join('')}
      </div>

      <p class="narrative-text" style="margin:0;font-size:14.5px">${esc(slide.body)}</p>

      <div style="display:flex;gap:10px;margin-top:2px">
        ${ONBOARDING_SLIDES.map((_, i) => `<span style="width:11px;height:11px;transform:rotate(45deg);border:1.5px solid var(--border-brass);background:${i === slideIdx ? 'var(--copper-main)' : 'var(--surface-recess)'}"></span>`).join('')}
      </div>
    </div>

    <div style="display:grid;grid-template-columns:${slideIdx > 0 ? '1fr 2fr' : '1fr'};gap:8px">
      ${slideIdx > 0 ? `<button class="brass-clasp sandstone" data-action="onboarding-prev">${guiIconHtml('back', 20)}<span>Back</span></button>` : ''}
      <button class="brass-clasp ${isLast ? 'teal' : ''}" data-action="${isLast ? 'finish-onboarding' : 'onboarding-next'}">
        <span>${isLast ? 'Board Convoy' : 'Next'}</span>
        ${guiIconHtml(isLast ? 'play' : 'next', 20)}
      </button>
    </div>
  </div>`;
}

export function renderHub(save: SaveData, ui: HubUiState): string {
  const loco =
    LEAD_LOCOMOTIVES.find((l) => l.id === ui.selectedLocoId) ??
    LEAD_LOCOMOTIVES[0];
  const unlocked = save.unlockedLocomotives.includes(loco.id);
  const dailyReady = canClaimDailyReward(save);
  const unclaimedAch = getUnclaimedAchievements(save).length;
  const offline = !ui.offlineClaimedThisSession
    ? computeOfflineRewards(save)
    : { elapsedMinutes: 0, brassEarned: 0 };

  return `<div class="hub-screen anim-screen">
    <div class="hub-topbar">
      <div class="brass-pill">
        ${emblemHtml(29, 24)}
        <span>${save.guildBrass.toLocaleString()} BRASS</span>
      </div>
      <div style="display:flex;gap:6px;align-items:center">
        <button class="brass-clasp sandstone icon-only" data-action="toggle-theme" title="Switch Light / Dark Mode">
          ${guiIconHtml(save.settings.theme === 'light' ? 'lantern' : 'sun', 24)}
        </button>
        <button class="brass-clasp sandstone icon-only" data-action="nav" data-screen="settings" title="Settings">
          ${guiIconHtml('settings', 24)}
        </button>
      </div>
    </div>

    <div class="hub-hero">
      <h1>DUNE CARAVAN</h1>
      <p>Sandship Convoy · ${CATALOG_COUNTS.totalItems} Blueprints</p>
    </div>

    ${
      offline.brassEarned > 0
        ? `<div class="sandstone-plate" style="padding:10px 12px;display:flex;align-items:center;justify-content:space-between;gap:8px">
            <div style="display:flex;align-items:center;gap:9px">
              ${emblemHtml(29, 40)}
              <div>
                <div style="font-weight:800;font-size:14px">Offline Guild Brass</div>
                <div style="font-size:12.5px;color:var(--teal-oasis);font-weight:800">+${offline.brassEarned} Brass (${offline.elapsedMinutes}m)</div>
              </div>
            </div>
            <div style="display:flex;gap:6px">
              <button class="brass-clasp sandstone compact" data-action="claim-offline" data-double="0">Claim</button>
              <button class="brass-clasp teal compact" data-action="claim-offline" data-double="1">2× Ad</button>
            </div>
          </div>`
        : ''
    }

    ${
      save.activeRun
        ? `<div class="sandstone-plate" style="padding:12px 13px;display:flex;flex-direction:column;gap:9px">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong style="font-family:var(--font-display);font-size:16px">Active Crossing</strong>
              <span class="tag-chip active" style="pointer-events:none">Act ${save.activeRun.biomeIndex + 1} · T-${save.activeRun.difficultyTier}</span>
            </div>
            <div class="chip-row">
              <span class="tag-chip" style="pointer-events:none">Hull ${Math.round(save.activeRun.hullHp)}/${save.activeRun.hullMaxHp}</span>
              <span class="tag-chip" style="pointer-events:none">${save.activeRun.carriages.length} Cars</span>
              <span class="tag-chip" style="pointer-events:none">${save.activeRun.tradeBrass} Brass</span>
            </div>
            <div style="display:grid;grid-template-columns:2fr 1fr;gap:8px">
              <button class="brass-clasp teal" data-action="resume-run">${guiIconHtml('play', 20)}<span>Resume</span></button>
              <button class="brass-clasp sandstone" data-action="abandon-run">New</button>
            </div>
          </div>`
        : `<div class="sandstone-plate" style="padding:11px 12px;display:flex;flex-direction:column;gap:9px">
            <div class="mode-tabs">
              <button class="mode-tab ${ui.selectedMode === 'expedition' ? 'active' : ''}" data-action="set-mode" data-mode="expedition">Expedition</button>
              <button class="mode-tab ${ui.selectedMode === 'daily_seed' ? 'active' : ''}" data-action="set-mode" data-mode="daily_seed">Daily Seed</button>
              <button class="mode-tab ${ui.selectedMode === 'endless' ? 'active' : ''}" data-action="set-mode" data-mode="endless">Endless</button>
            </div>

            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
              <button class="brass-clasp sandstone icon-only" data-action="cycle-loco" data-dir="-1">${guiIconHtml('back', 22)}</button>
              <div style="flex:1;text-align:center">
                <div style="font-family:var(--font-display);font-weight:800;font-size:16.5px">${esc(loco.name)}</div>
                <div style="font-size:12.5px;color:var(--teal-oasis);font-weight:800">${esc(loco.traitName)}</div>
                <div style="font-size:12px;color:var(--ink-secondary);font-weight:700;margin-top:2px">
                  HP ${loco.baseHp} · STM ${loco.steamOutput} · RAM ${loco.ramDamage} · ${getMaxCarriagesForRun(save, loco.id)} Cars
                </div>
              </div>
              <button class="brass-clasp sandstone icon-only" data-action="cycle-loco" data-dir="1">${guiIconHtml('next', 22)}</button>
            </div>

            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px" class="recess-panel">
              <span style="font-size:13px;font-weight:800">Difficulty Tier</span>
              <div style="display:flex;align-items:center;gap:8px">
                <button class="brass-clasp sandstone icon-only" data-action="set-tier" data-delta="-1">${guiIconHtml('back', 18)}</button>
                <span style="font-family:var(--font-mono);font-weight:800;font-size:14.5px;min-width:52px;text-align:center">T-${ui.difficultyTier}</span>
                <button class="brass-clasp sandstone icon-only" data-action="set-tier" data-delta="1">${guiIconHtml('next', 18)}</button>
              </div>
            </div>

            ${
              unlocked
                ? `<button class="brass-clasp" data-action="launch-run">
                    ${guiIconHtml('compass', 24)}
                    <span>Launch ${ui.selectedMode === 'daily_seed' ? 'Daily Run' : ui.selectedMode === 'endless' ? 'Endless Run' : 'Expedition'}</span>
                  </button>`
                : `<button class="brass-clasp sandstone" data-action="nav" data-screen="drydock">
                    Unlock in Drydock (${loco.unlockCost} Brass)
                  </button>`
            }
          </div>`
    }

    <div class="instrument-dock">
      <button class="dock-tile" data-action="nav" data-screen="drydock">
        ${emblemHtml(11, 34)}
        <span>Drydock</span>
      </button>
      <button class="dock-tile" data-action="nav" data-screen="compendium">
        ${guiIconHtml('scroll', 32)}
        <span>Compendium</span>
      </button>
      <button class="dock-tile" data-action="nav" data-screen="daily">
        ${emblemHtml(23, 34)}
        <span>Daily</span>
        ${dailyReady ? `<span class="badge-pip">1</span>` : ''}
      </button>
      <button class="dock-tile" data-action="nav" data-screen="achievements">
        ${guiIconHtml('seal', 32)}
        <span>Awards</span>
        ${unclaimedAch > 0 ? `<span class="badge-pip">${unclaimedAch}</span>` : ''}
      </button>
      <button class="dock-tile" data-action="share-progress">
        ${guiIconHtml('share', 32)}
        <span>Share</span>
      </button>
      <button class="dock-tile" data-action="nav" data-screen="about">
        ${guiIconHtml('compass', 32)}
        <span>About</span>
      </button>
    </div>
  </div>`;
}

export function renderDrydock(save: SaveData, priceText: string): string {
  const couplingCost = save.maxCouplingTier === 0 ? 380 : save.maxCouplingTier === 1 ? 820 : 0;
  const packCost = 260 + save.unlockedBlueprintPacks * 240;

  return `<div class="subscreen anim-screen">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <button class="brass-clasp sandstone compact" data-action="nav" data-screen="hub">${guiIconHtml('back', 18)}<span>Hub</span></button>
      <h2 class="section-heading">Guild Drydock</h2>
      <span class="brass-pill">${save.guildBrass} B</span>
    </div>

    <div class="subscreen-scroll">
      ${
        !save.removeAdsOwned
          ? `<div class="sandstone-plate" style="padding:11px 12px;display:flex;align-items:center;justify-content:space-between;gap:10px">
              <div>
                <div style="font-family:var(--font-display);font-weight:800;font-size:15px">Remove Ads Charter</div>
                <div style="font-size:12.5px;color:var(--ink-secondary)">No Banner or Interstitial ads permanently.</div>
              </div>
              <button class="brass-clasp teal compact" data-action="buy-remove-ads">${esc(priceText)}</button>
            </div>`
          : `<div class="recess-panel" style="padding:10px 12px;font-size:13px;font-weight:800;color:var(--ok-emerald);display:flex;align-items:center;justify-content:center;gap:8px">
              ${guiIconHtml('check', 20)}
              <span>Remove Ads Charter Active</span>
            </div>`
      }

      <div class="sandstone-plate" style="padding:11px 12px;display:flex;flex-direction:column;gap:9px">
        <div style="font-family:var(--font-display);font-weight:800;font-size:15.5px">Permanent Hull Upgrades</div>
        <div class="item-row-card">
          ${emblemHtml(8, 42)}
          <div style="flex:1">
            <div style="font-weight:800;font-size:14px">Carriage Couplings (${save.maxCouplingTier}/2)</div>
            <div style="font-size:12.5px;color:var(--ink-secondary)">Expand convoy chain up to 7 carriages.</div>
          </div>
          ${
            save.maxCouplingTier < 2
              ? `<button class="brass-clasp compact" data-action="upgrade-coupling" ${save.guildBrass < couplingCost ? 'disabled' : ''}>${couplingCost} B</button>`
              : guiIconHtml('check', 26)
          }
        </div>

        <div class="item-row-card">
          ${emblemHtml(29, 42)}
          <div style="flex:1">
            <div style="font-weight:800;font-size:14px">Bazaar Stipend (${save.unlockedBlueprintPacks}/3)</div>
            <div style="font-size:12.5px;color:var(--ink-secondary)">+25 starting Brass & higher offline rate.</div>
          </div>
          ${
            save.unlockedBlueprintPacks < 3
              ? `<button class="brass-clasp compact" data-action="upgrade-blueprints" ${save.guildBrass < packCost ? 'disabled' : ''}>${packCost} B</button>`
              : guiIconHtml('check', 26)
          }
        </div>
      </div>

      <div class="sandstone-plate" style="padding:11px 12px;display:flex;flex-direction:column;gap:9px">
        <div style="font-family:var(--font-display);font-weight:800;font-size:15.5px">Lead Locomotives (${save.unlockedLocomotives.length}/5)</div>
        ${LEAD_LOCOMOTIVES.map((l) => {
          const owned = save.unlockedLocomotives.includes(l.id);
          return `<div class="item-row-card">
            ${emblemHtml(l.id === 'loco_rammer' ? 2 : l.id === 'loco_glider' ? 1 : l.id === 'loco_solar' ? 7 : l.id === 'loco_hauler' ? 23 : 30, 44)}
            <div style="flex:1">
              <div style="font-weight:800;font-size:14px">${esc(l.name)}</div>
              <div style="font-size:12px;color:var(--teal-oasis);font-weight:800">${esc(l.traitName)}</div>
              <div style="font-size:12px;color:var(--ink-secondary)">HP ${l.baseHp} · STM ${l.steamOutput} · RAM ${l.ramDamage}</div>
            </div>
            ${
              owned
                ? `<button class="brass-clasp sandstone compact" data-action="select-loco" data-id="${l.id}">Use</button>`
                : `<button class="brass-clasp compact" data-action="unlock-loco" data-id="${l.id}" ${save.guildBrass < l.unlockCost ? 'disabled' : ''}>${l.unlockCost} B</button>`
            }
          </div>`;
        }).join('')}
      </div>
    </div>
  </div>`;
}

export function renderCompendium(save: SaveData, ui: HubUiState): string {
  const cats: { id: HubUiState['compendiumCategory']; label: string }[] = [
    { id: 'all', label: `All (${CATALOG_COUNTS.totalItems})` },
    { id: 'carriage', label: `Cars (${CATALOG_COUNTS.carriages})` },
    { id: 'turret', label: `Turrets (${CATALOG_COUNTS.turrets})` },
    { id: 'order', label: `Orders (${CATALOG_COUNTS.orders})` },
    { id: 'augment', label: `Augments (${CATALOG_COUNTS.augments})` },
    { id: 'relic', label: `Relics (${CATALOG_COUNTS.relics})` },
  ];

  const filtered = ALL_CATALOG_ITEMS.filter((it) => {
    if (ui.compendiumCategory !== 'all' && ui.compendiumCategory !== 'locomotive' && it.category !== ui.compendiumCategory) {
      return false;
    }
    if (ui.compendiumTag !== 'all' && !it.tags.includes(ui.compendiumTag)) {
      return false;
    }
    return true;
  });

  return `<div class="subscreen anim-screen">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <button class="brass-clasp sandstone compact" data-action="nav" data-screen="hub">${guiIconHtml('back', 18)}<span>Hub</span></button>
      <h2 class="section-heading">Compendium</h2>
      <span class="brass-pill">${save.discoveredItemIds.length}/${CATALOG_COUNTS.totalItems}</span>
    </div>

    <div class="chip-row">
      ${cats
        .map(
          (c) =>
            `<button class="tag-chip ${ui.compendiumCategory === c.id ? 'active' : ''}" data-action="comp-cat" data-cat="${c.id}">${c.label}</button>`,
        )
        .join('')}
    </div>

    <div class="chip-row">
      <button class="tag-chip ${ui.compendiumTag === 'all' ? 'active' : ''}" data-action="comp-tag" data-tag="all">All Tags</button>
      ${ALL_SYNERGY_TAGS.map(
        (t) =>
          `<button class="tag-chip ${ui.compendiumTag === t ? 'active' : ''}" data-action="comp-tag" data-tag="${t}">${t}</button>`,
      ).join('')}
    </div>

    <div class="subscreen-scroll">
      ${filtered
        .map((it) => {
          const seen = save.discoveredItemIds.includes(it.id);
          return `<div class="item-row-card" data-action="comp-inspect" data-id="${it.id}" style="cursor:pointer;opacity:${seen ? 1 : 0.88}">
            ${emblemHtml(it.iconIndex, 44, it.sealHue)}
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;gap:6px;align-items:center">
                <strong style="font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(it.name)}</strong>
                <span class="rarity-${it.rarity}" style="font-size:11.5px;font-weight:800">${it.rarity}</span>
              </div>
              <div style="font-size:12px;color:var(--teal-oasis);font-weight:800">${esc(catalogItemSummaryHtml(it))}</div>
              <div style="font-size:12.5px;color:var(--ink-secondary);margin-top:2px">${esc(it.description)}</div>
            </div>
          </div>`;
        })
        .join('')}
    </div>

    ${
      ui.compendiumSelectedItem
        ? `<div class="modal-backdrop" data-action="comp-close">
            <div class="sandstone-plate modal-card anim-modal" data-stop="1">
              <div style="display:flex;align-items:center;gap:12px">
                ${emblemHtml(ui.compendiumSelectedItem.iconIndex, 60, ui.compendiumSelectedItem.sealHue)}
                <div>
                  <div class="rarity-${ui.compendiumSelectedItem.rarity}" style="font-size:12px;font-weight:800;text-transform:uppercase">${ui.compendiumSelectedItem.rarity} ${ui.compendiumSelectedItem.category}</div>
                  <h3 class="section-heading" style="font-size:19px">${esc(ui.compendiumSelectedItem.name)}</h3>
                </div>
              </div>
              ${tagBadgesHtml(ui.compendiumSelectedItem.tags)}
              <div class="recess-panel" style="padding:9px 11px;font-size:13px;font-weight:800">
                ${esc(catalogItemSummaryHtml(ui.compendiumSelectedItem))} · ${ui.compendiumSelectedItem.cost} Brass
              </div>
              <div style="font-size:14px;font-weight:700">${esc(ui.compendiumSelectedItem.description)}</div>
              <div class="geo-divider"><span class="geo-divider-gem"></span></div>
              <p class="narrative-text" style="margin:0">${esc(ui.compendiumSelectedItem.lore)}</p>
              <button class="brass-clasp" data-action="comp-close">Close Blueprint</button>
            </div>
          </div>`
        : ''
    }
  </div>`;
}

export function renderDailyRewards(save: SaveData): string {
  const canClaim = canClaimDailyReward(save);
  const currentDayIdx = save.dailyRewardDay % DAILY_REWARDS.length;
  return `<div class="subscreen anim-screen">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <button class="brass-clasp sandstone compact" data-action="nav" data-screen="hub">${guiIconHtml('back', 18)}<span>Hub</span></button>
      <h2 class="section-heading">Daily Dispatch</h2>
      <span class="brass-pill">${save.guildBrass} B</span>
    </div>

    <div class="subscreen-scroll">
      ${DAILY_REWARDS.map((r, idx) => {
        const isCurrent = idx === currentDayIdx;
        const isPast = idx < currentDayIdx;
        return `<div class="item-row-card" style="border-color:${isCurrent ? 'var(--teal-oasis)' : 'var(--border-brass)'}">
          ${emblemHtml(r.iconIndex, 42)}
          <div style="flex:1">
            <div style="font-weight:800;font-size:14px">${esc(r.title)}</div>
            <div style="font-size:12.5px;color:var(--teal-oasis);font-weight:800">${esc(r.bonusLabel)}</div>
          </div>
          ${
            isPast
              ? guiIconHtml('check', 26)
              : isCurrent && canClaim
                ? `<div style="display:flex;gap:5px">
                    <button class="brass-clasp sandstone compact" data-action="claim-daily" data-double="0">Claim</button>
                    <button class="brass-clasp teal compact" data-action="claim-daily" data-double="1">2× Ad</button>
                  </div>`
                : `<span style="font-size:12px;font-weight:800;color:var(--ink-muted)">Day ${r.day}</span>`
          }
        </div>`;
      }).join('')}
    </div>
  </div>`;
}

export function renderAchievements(save: SaveData): string {
  return `<div class="subscreen anim-screen">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <button class="brass-clasp sandstone compact" data-action="nav" data-screen="hub">${guiIconHtml('back', 18)}<span>Hub</span></button>
      <h2 class="section-heading">Guild Awards</h2>
      <span class="brass-pill">${save.claimedAchievements.length}/${ACHIEVEMENTS.length}</span>
    </div>

    <div class="subscreen-scroll">
      ${ACHIEVEMENTS.map((ach) => {
        const val = save.stats[ach.statKey];
        const done = val >= ach.target;
        const claimed = save.claimedAchievements.includes(ach.id);
        const pct = Math.min(100, Math.round((val / ach.target) * 100));
        return `<div class="item-row-card">
          ${emblemHtml(ach.iconIndex, 42)}
          <div style="flex:1;min-width:0">
            <div style="font-weight:800;font-size:14px">${esc(ach.title)}</div>
            <div style="font-size:12.5px;color:var(--ink-secondary)">${esc(ach.description)}</div>
            <div style="margin-top:5px;height:7px;background:var(--surface-recess);border-radius:99px;overflow:hidden;border:1px solid var(--border-soft)">
              <div style="height:100%;width:${pct}%;background:${done ? 'var(--ok-emerald)' : 'var(--copper-main)'}"></div>
            </div>
          </div>
          ${
            claimed
              ? guiIconHtml('check', 26)
              : done
                ? `<button class="brass-clasp teal compact" data-action="claim-ach" data-id="${ach.id}">+${ach.rewardBrass} B</button>`
                : `<span style="font-family:var(--font-mono);font-size:12px;font-weight:800;color:var(--ink-muted)">${Math.min(val, ach.target)}/${ach.target}</span>`
          }
        </div>`;
      }).join('')}
    </div>
  </div>`;
}

export function renderSettings(save: SaveData, ui: HubUiState): string {
  const s = save.settings;
  return `<div class="subscreen anim-screen">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <button class="brass-clasp sandstone compact" data-action="nav" data-screen="hub">${guiIconHtml('back', 18)}<span>Hub</span></button>
      <h2 class="section-heading">Settings</h2>
      <span class="brass-pill">v${ADMOB_CONFIG.APP_VERSION}</span>
    </div>

    <div class="subscreen-scroll">
      <div class="sandstone-plate" style="padding:13px;display:flex;flex-direction:column;gap:11px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
          <div style="display:flex;align-items:center;gap:10px">
            ${guiIconHtml(s.theme === 'light' ? 'sun' : 'lantern', 28)}
            <div>
              <strong style="font-size:15px">Display Theme</strong>
              <div style="font-size:12.5px;color:var(--ink-secondary)">${s.theme === 'light' ? 'Sunlit Sandstone (Light)' : 'Oil-Lantern Night (Dark)'}</div>
            </div>
          </div>
          <button class="brass-clasp compact" data-action="toggle-theme">${s.theme === 'light' ? 'Dark' : 'Light'}</button>
        </div>

        <div class="geo-divider"><span class="geo-divider-gem"></span></div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
          <div style="display:flex;align-items:center;gap:10px">
            ${guiIconHtml(s.sfxEnabled ? 'sound' : 'mute', 28)}
            <div>
              <strong style="font-size:15px">Foley SFX & English VO</strong>
              <div style="font-size:12.5px;color:var(--ink-secondary)">Valves, treads & narration (zero music)</div>
            </div>
          </div>
          <button class="brass-clasp ${s.sfxEnabled ? 'teal' : 'sandstone'} compact" data-action="toggle-sfx">${s.sfxEnabled ? 'ON' : 'OFF'}</button>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
          <div style="display:flex;align-items:center;gap:10px">
            ${emblemHtml(18, 28)}
            <div>
              <strong style="font-size:15px">Desert Wind Ambient</strong>
              <div style="font-size:12.5px;color:var(--ink-secondary)">Sweeping sand & hull breeze</div>
            </div>
          </div>
          <button class="brass-clasp ${s.ambientEnabled ? 'teal' : 'sandstone'} compact" data-action="toggle-ambient">${s.ambientEnabled ? 'ON' : 'OFF'}</button>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
          <div style="display:flex;align-items:center;gap:10px">
            ${guiIconHtml('haptics', 28)}
            <div>
              <strong style="font-size:15px">Haptic Feedback</strong>
              <div style="font-size:12.5px;color:var(--ink-secondary)">Tactile clasps & 40ms ram impacts</div>
            </div>
          </div>
          <button class="brass-clasp ${s.hapticsEnabled ? 'teal' : 'sandstone'} compact" data-action="toggle-haptics">${s.hapticsEnabled ? 'ON' : 'OFF'}</button>
        </div>
      </div>

      <div class="sandstone-plate" style="padding:13px;display:flex;flex-direction:column;gap:9px">
        ${
          !save.removeAdsOwned
            ? `<button class="brass-clasp teal" data-action="buy-remove-ads">Remove Ads Charter — ${esc(ui.removeAdsPrice)}</button>`
            : `<div style="display:flex;align-items:center;justify-content:center;gap:8px;font-size:13.5px;font-weight:800;color:var(--ok-emerald)">${guiIconHtml('check', 20)}<span>Remove Ads Owned</span></div>`
        }
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <button class="brass-clasp sandstone compact" data-action="restore-purchases">${guiIconHtml('loop', 18)}<span>Restore</span></button>
          <button class="brass-clasp sandstone compact" data-action="rate-app">${guiIconHtml('seal', 18)}<span>Rate</span></button>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <button class="brass-clasp sandstone compact" data-action="replay-cinematic">${guiIconHtml('play', 18)}<span>Intro VO</span></button>
          <button class="brass-clasp sandstone compact" data-action="open-privacy">${guiIconHtml('scroll', 18)}<span>Privacy</span></button>
        </div>
        ${
          ui.confirmResetStep
            ? `<button class="brass-clasp danger compact" data-action="confirm-reset-save">Tap Again to Erase Save</button>`
            : `<button class="brass-clasp sandstone compact" data-action="arm-reset-save">Reset Local Save</button>`
        }
      </div>
    </div>

    ${
      ui.showPrivacyModal
        ? `<div class="modal-backdrop" data-action="close-privacy">
            <div class="sandstone-plate modal-card anim-modal" data-stop="1">
              <h3 class="section-heading">Privacy Policy</h3>
              <p class="narrative-text" style="margin:0">
                Dune Caravan: Sandship Convoy stores your progress locally on your device using crash-safe auto-save. No personal registration is required.
              </p>
              <p class="narrative-text" style="margin:0">
                Google AdMob serves policy-compliant ads unless Remove Ads is owned. Purchases and restoration are processed securely through Google Play Billing.
              </p>
              <button class="brass-clasp" data-action="close-privacy">Close</button>
            </div>
          </div>`
        : ''
    }
  </div>`;
}

export function renderAbout(save: SaveData): string {
  return `<div class="subscreen anim-screen">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <button class="brass-clasp sandstone compact" data-action="nav" data-screen="hub">${guiIconHtml('back', 18)}<span>Hub</span></button>
      <h2 class="section-heading">About</h2>
      <span class="brass-pill">v${ADMOB_CONFIG.APP_VERSION}</span>
    </div>

    <div class="subscreen-scroll">
      <div class="sandstone-plate" style="padding:16px 14px;display:flex;flex-direction:column;gap:11px;align-items:center">
        <div style="width:76px;height:76px;border-radius:16px;background:#07060C;display:flex;align-items:center;justify-content:center;border:2px solid var(--brass-gold);box-shadow:0 6px 18px rgba(0,0,0,0.4)">
          <img src="./brand/f7_mark.svg" alt="F7 Developer Mark" style="width:50px;height:50px" />
        </div>
        <div style="text-align:center">
          <h3 class="section-heading" style="font-size:21px">F7 Developer</h3>
          <div style="font-size:12.5px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:var(--teal-oasis)">Dune Caravan: Sandship Convoy</div>
        </div>
        <div class="geo-divider"><span class="geo-divider-gem"></span></div>
        <p class="narrative-text" style="margin:0">
          Crafted by F7 Developer for smooth 60 FPS portrait play, uniting 3D normal-mapped landship baking, positional steam-and-water hose engineering, 220 deterministic blueprints, and pure non-musical desert foley audio.
        </p>

        <div class="recess-panel" style="width:100%;padding:10px 12px;display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:13px">
          <div>Runs: <strong>${save.stats.runsStarted}</strong></div>
          <div>Victories: <strong>${save.stats.runsWon}</strong></div>
          <div>Raiders: <strong>${save.stats.enemiesDestroyed}</strong></div>
          <div>Loops: <strong>${save.stats.coolingLoopsBuilt}</strong></div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%">
          <button class="brass-clasp teal" data-action="rate-app">${guiIconHtml('seal', 18)}<span>Rate</span></button>
          <button class="brass-clasp" data-action="share-progress">${guiIconHtml('share', 18)}<span>Share</span></button>
        </div>
      </div>
    </div>
  </div>`;
}
