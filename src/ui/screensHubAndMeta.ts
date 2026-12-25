import { ADMOB_CONFIG } from '../config/admobConfig';
import {
  ACHIEVEMENTS,
  ALL_CATALOG_ITEMS,
  CATALOG_COUNTS,
  DAILY_REWARDS,
  GUILD_CONTRACTS,
  LEAD_LOCOMOTIVES,
} from '../data/catalog';
import {
  ALL_SYNERGY_TAGS,
  type AnyCatalogItem,
  type DrydockWorkshopLevels,
  type GameMode,
  type ItemCategory,
  type SaveData,
  type SynergyTag,
} from '../data/types';
import {
  canClaimDailyReward,
  computeOfflineRewards,
  getDifficultyModifierSummary,
  getGuildRankInfo,
  getMaxCarriagesForRun,
  getUnclaimedAchievements,
  getUnclaimedContracts,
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
  awardsTab: 'awards' | 'contracts';
  showPrivacyModal: boolean;
  confirmResetStep: boolean;
  offlineClaimedThisSession: boolean;
  removeAdsPrice: string;
  cloudStatus: string;
}

export function renderBrassNavRail(activeScreen: string, save: SaveData): string {
  const dailyReady = canClaimDailyReward(save);
  const unclaimedTotal =
    getUnclaimedAchievements(save).length + getUnclaimedContracts(save).length;
  const tabs: { id: string; label: string; icon: string; badge?: number }[] = [
    { id: 'hub', label: 'Convoy', icon: guiIconHtml('compass', 24) },
    { id: 'drydock', label: 'Drydock', icon: emblemHtml(11, 24) },
    { id: 'compendium', label: 'Codex', icon: guiIconHtml('scroll', 24) },
    { id: 'achievements', label: 'Awards', icon: guiIconHtml('seal', 24), badge: unclaimedTotal },
    { id: 'daily', label: 'Daily', icon: emblemHtml(23, 24), badge: dailyReady ? 1 : 0 },
  ];
  return `<nav class="brass-nav-rail">
    ${tabs
      .map(
        (t) => `<button class="nav-rail-btn ${activeScreen === t.id ? 'active' : ''}" data-action="nav" data-screen="${t.id}">
          ${t.icon}
          <span>${t.label}</span>
          ${t.badge && t.badge > 0 ? `<span class="badge-pip">${t.badge}</span>` : ''}
        </button>`,
      )
      .join('')}
  </nav>`;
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
    title: 'Steer & Ram Your Convoy',
    bullets: ['Swerve Across 3 Dune Lanes', 'Dodge Mortar Rings or Counter-Ram', 'Pull 100% Ultimate Throttle'],
    body: 'Guide 3 to 7 articulated landship carriages across four sunlit desert biomes toward Citadel Oasis.',
  },
  {
    icon: 8,
    title: 'Positional Hose Synergies',
    bullets: ['Booster + 2 Artillery = 2× Salvo', 'Condenser + Heat Vent = Infinite Loop', 'Drag Cars Mid-Battle'],
    body: 'Coupling order powers your entire chain—swap carriages anytime to ignite live steam & water loops.',
  },
  {
    icon: 16,
    title: 'Slow-Mo Tablets & Drafts',
    bullets: ['Auto 0.25× Slow-Mo While Aiming', 'Pick 1 of 3 Blueprints After Every Fight', 'Forge Carriages to Mk III'],
    body: 'Master your bronze command deck and upgrade carriages at deterministic Oasis Bazaars.',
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
  const rank = getGuildRankInfo(save.guildXp);
  const offline = !ui.offlineClaimedThisSession
    ? computeOfflineRewards(save)
    : { elapsedMinutes: 0, brassEarned: 0 };

  return `<div class="hub-screen with-rail anim-screen">
    <div class="hub-topbar">
      <div class="brass-pill">
        ${emblemHtml(29, 24)}
        <span>${save.guildBrass.toLocaleString()} B</span>
      </div>
      <div style="display:flex;gap:6px;align-items:center">
        <button class="brass-clasp sandstone icon-only" data-action="share-progress" title="Share Progress">
          ${guiIconHtml('share', 22)}
        </button>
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
      <p>Rank ${rank.level} · ${esc(rank.title)}</p>
      <div style="margin-top:6px;height:6px;border-radius:99px;background:var(--surface-recess);overflow:hidden;border:1px solid var(--border-soft)">
        <div style="height:100%;width:${rank.pct}%;background:linear-gradient(90deg, var(--teal-oasis), var(--brass-gold))"></div>
      </div>
    </div>

    ${
      offline.brassEarned > 0
        ? `<div class="sandstone-plate" style="padding:9px 10px;display:flex;align-items:center;justify-content:space-between;gap:6px">
            <div style="display:flex;align-items:center;gap:8px;min-width:0">
              ${emblemHtml(29, 36)}
              <div style="min-width:0">
                <div style="font-weight:800;font-size:13px;white-space:nowrap">Offline Brass</div>
                <div style="font-size:12px;color:var(--teal-oasis);font-weight:800;white-space:nowrap">+${offline.brassEarned} B (${offline.elapsedMinutes}m)</div>
              </div>
            </div>
            <div style="display:flex;gap:5px;flex-shrink:0">
              <button class="brass-clasp sandstone compact" style="white-space:nowrap;padding:5px 10px" data-action="claim-offline" data-double="0">Claim</button>
              <button class="brass-clasp teal compact" style="white-space:nowrap;padding:5px 10px" data-action="claim-offline" data-double="1">2× Ad</button>
            </div>
          </div>`
        : ''
    }

    ${
      save.activeRun
        ? `<div class="sandstone-plate" style="padding:13px 14px;display:flex;flex-direction:column;gap:10px;margin-top:auto">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <strong style="font-family:var(--font-display);font-size:17px">Active Crossing</strong>
              <span class="tag-chip active" style="pointer-events:none">Act ${save.activeRun.biomeIndex + 1} · T-${save.activeRun.difficultyTier}</span>
            </div>
            <div class="chip-row">
              <span class="tag-chip" style="pointer-events:none">Hull ${Math.round(save.activeRun.hullHp)}/${save.activeRun.hullMaxHp}</span>
              <span class="tag-chip" style="pointer-events:none">${save.activeRun.carriages.length} Cars</span>
              <span class="tag-chip" style="pointer-events:none">${save.activeRun.tradeBrass} Brass</span>
              <span class="tag-chip" style="pointer-events:none">${save.activeRun.relicIds.length} Relics</span>
            </div>
            <div style="display:grid;grid-template-columns:2fr 1fr;gap:8px">
              <button class="brass-clasp teal" data-action="resume-run">${guiIconHtml('play', 20)}<span>Resume</span></button>
              <button class="brass-clasp sandstone" data-action="abandon-run">New</button>
            </div>
          </div>`
        : `<div class="sandstone-plate" style="padding:12px 13px;display:flex;flex-direction:column;gap:9px;margin-top:auto">
            <div class="mode-tabs">
              <button class="mode-tab ${ui.selectedMode === 'expedition' ? 'active' : ''}" data-action="set-mode" data-mode="expedition">Expedition</button>
              <button class="mode-tab ${ui.selectedMode === 'daily_seed' ? 'active' : ''}" data-action="set-mode" data-mode="daily_seed">Daily Seed</button>
              <button class="mode-tab ${ui.selectedMode === 'endless' ? 'active' : ''}" data-action="set-mode" data-mode="endless">Endless</button>
            </div>

            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
              <button class="brass-clasp sandstone icon-only" data-action="cycle-loco" data-dir="-1">${guiIconHtml('back', 22)}</button>
              <div style="flex:1;text-align:center">
                <div style="font-family:var(--font-display);font-weight:800;font-size:17px">${esc(loco.name)}</div>
                <div style="font-size:12.5px;color:var(--teal-oasis);font-weight:800">${esc(loco.traitName)}</div>
                <div style="font-size:11.5px;color:var(--ink-secondary);font-weight:700;margin-top:2px;white-space:nowrap">
                  HP ${loco.baseHp} · STM ${loco.steamOutput} · RAM ${loco.ramDamage} · ${getMaxCarriagesForRun(save, loco.id)} Cars
                </div>
              </div>
              <button class="brass-clasp sandstone icon-only" data-action="cycle-loco" data-dir="1">${guiIconHtml('next', 22)}</button>
            </div>

            <div style="display:flex;flex-direction:column;gap:4px;padding:7px 10px" class="recess-panel">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
                <span style="font-size:13px;font-weight:800">Difficulty Tier</span>
                <div style="display:flex;align-items:center;gap:8px">
                  <button class="brass-clasp sandstone icon-only" data-action="set-tier" data-delta="-1">${guiIconHtml('back', 18)}</button>
                  <span style="font-family:var(--font-mono);font-weight:800;font-size:14.5px;min-width:52px;text-align:center">T-${ui.difficultyTier}</span>
                  <button class="brass-clasp sandstone icon-only" data-action="set-tier" data-delta="1">${guiIconHtml('next', 18)}</button>
                </div>
              </div>
              <div style="font-size:11.5px;color:var(--ink-muted);font-weight:700;text-align:center">
                ${esc(getDifficultyModifierSummary(ui.difficultyTier))}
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

    <div style="display:flex;justify-content:space-between;gap:8px">
      <button class="brass-clasp sandstone compact" style="flex:1" data-action="replay-cinematic">${guiIconHtml('play', 18)}<span>Intro VO</span></button>
      <button class="brass-clasp sandstone compact" style="flex:1" data-action="nav" data-screen="about">${guiIconHtml('scroll', 18)}<span>About F7</span></button>
    </div>
  </div>
  ${renderBrassNavRail('hub', save)}`;
}

const WORKSHOP_TRACKS: {
  key: keyof DrydockWorkshopLevels;
  name: string;
  desc: string;
  icon: number;
  baseCost: number;
}[] = [
  { key: 'hullPlating', name: 'Riveted Hull Plating', desc: '+8% Max Expedition Hull per rank', icon: 10, baseCost: 120 },
  { key: 'boilerTuning', name: 'Copper Boiler Tuning', desc: '+8% Combat Steam Regen per rank', icon: 0, baseCost: 130 },
  { key: 'bazaarCharter', name: 'Guild Bazaar Charter', desc: '+20 Starting Brass & -4% Shop Price', icon: 29, baseCost: 140 },
  { key: 'salvageCranes', name: 'Magnetic Salvage Cranes', desc: '+8% Raider Wreckage Brass Yield', icon: 11, baseCost: 125 },
];

export function renderDrydock(save: SaveData, priceText: string): string {
  const couplingCost = save.maxCouplingTier === 0 ? 380 : save.maxCouplingTier === 1 ? 820 : 0;

  return `<div class="subscreen with-rail anim-screen">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <h2 class="section-heading">Caravan Drydock</h2>
      <span class="brass-pill">${emblemHtml(29, 20)} ${save.guildBrass} B</span>
    </div>

    <div class="subscreen-scroll">
      ${
        !save.removeAdsOwned
          ? `<div class="sandstone-plate" style="padding:11px 12px;display:flex;align-items:center;justify-content:space-between;gap:10px">
              <div>
                <div style="font-family:var(--font-display);font-weight:800;font-size:15px">Remove Ads Charter</div>
                <div style="font-size:12.5px;color:var(--ink-secondary)">No Banner or Interstitial ads permanently.</div>
              </div>
              <button class="brass-clasp teal compact" style="white-space:nowrap;flex-shrink:0" data-action="buy-remove-ads">${esc(priceText)}</button>
            </div>`
          : `<div class="recess-panel" style="padding:9px 12px;font-size:13px;font-weight:800;color:var(--ok-emerald);display:flex;align-items:center;justify-content:center;gap:8px">
              ${guiIconHtml('check', 20)}<span>Remove Ads Charter Active</span>
            </div>`
      }

      <div class="sandstone-plate" style="padding:11px 12px;display:flex;flex-direction:column;gap:8px">
        <div style="font-family:var(--font-display);font-weight:800;font-size:15.5px">Permanent Guild Workshop</div>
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

        ${WORKSHOP_TRACKS.map((tr) => {
          const lvl = save.workshop?.[tr.key] ?? 0;
          const cost = Math.round(tr.baseCost * (1 + lvl * 0.65));
          return `<div class="item-row-card">
            ${emblemHtml(tr.icon, 42)}
            <div style="flex:1">
              <div style="font-weight:800;font-size:14px">${esc(tr.name)} (${lvl}/5)</div>
              <div style="font-size:12.5px;color:var(--ink-secondary)">${esc(tr.desc)}</div>
            </div>
            ${
              lvl < 5
                ? `<button class="brass-clasp compact" data-action="upgrade-workshop" data-key="${tr.key}" data-cost="${cost}" ${save.guildBrass < cost ? 'disabled' : ''}>${cost} B</button>`
                : guiIconHtml('check', 26)
            }
          </div>`;
        }).join('')}
      </div>

      <div class="sandstone-plate" style="padding:11px 12px;display:flex;flex-direction:column;gap:8px">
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
  </div>
  ${renderBrassNavRail('drydock', save)}`;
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

  return `<div class="subscreen with-rail anim-screen">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <h2 class="section-heading">Codex (${CATALOG_COUNTS.totalItems})</h2>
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
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
                <button class="brass-clasp teal compact" data-action="launch-test-rig" data-id="${ui.compendiumSelectedItem.id}">${guiIconHtml('play', 18)}<span>Test Rig</span></button>
                <button class="brass-clasp sandstone compact" data-action="comp-close">Close</button>
              </div>
            </div>
          </div>`
        : ''
    }
  </div>
  ${renderBrassNavRail('compendium', save)}`;
}

export function renderDailyRewards(save: SaveData): string {
  const canClaim = canClaimDailyReward(save);
  const currentDayIdx = save.dailyRewardDay % DAILY_REWARDS.length;
  return `<div class="subscreen with-rail anim-screen">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <h2 class="section-heading">Daily Dispatch</h2>
      <span class="brass-pill">${save.guildBrass} B</span>
    </div>

    <div class="subscreen-scroll">
      ${DAILY_REWARDS.map((r, idx) => {
        const isCurrent = idx === currentDayIdx;
        const isPast = idx < currentDayIdx;
        return `<div class="item-row-card" style="border-color:${isCurrent ? 'var(--teal-oasis)' : 'var(--border-brass)'}">
          ${emblemHtml(r.iconIndex, 38)}
          <div style="flex:1;min-width:0">
            <div style="font-weight:800;font-size:13px">${esc(r.title)}</div>
            <div style="font-size:12px;color:var(--teal-oasis);font-weight:800">${esc(r.bonusLabel)}</div>
          </div>
          ${
            isPast
              ? guiIconHtml('check', 26)
              : isCurrent && canClaim
                ? `<div style="display:flex;gap:5px;flex-shrink:0">
                    <button class="brass-clasp sandstone compact" style="white-space:nowrap;padding:5px 9px" data-action="claim-daily" data-double="0">Claim</button>
                    <button class="brass-clasp teal compact" style="white-space:nowrap;padding:5px 9px" data-action="claim-daily" data-double="1">2× Ad</button>
                  </div>`
                : `<span style="font-size:12px;font-weight:800;color:var(--ink-muted);white-space:nowrap">Day ${r.day}</span>`
          }
        </div>`;
      }).join('')}
    </div>
  </div>
  ${renderBrassNavRail('daily', save)}`;
}

export function renderAchievements(save: SaveData, ui: HubUiState): string {
  const isContracts = ui.awardsTab === 'contracts';
  return `<div class="subscreen with-rail anim-screen">
    <div style="display:flex;justify-content:space-between;align-items:center">
      <h2 class="section-heading">${isContracts ? 'Guild Contracts' : 'Guild Awards'}</h2>
      <span class="brass-pill">${isContracts ? `${save.claimedContracts.length}/${GUILD_CONTRACTS.length}` : `${save.claimedAchievements.length}/${ACHIEVEMENTS.length}`}</span>
    </div>

    <div class="mode-tabs">
      <button class="mode-tab ${!isContracts ? 'active' : ''}" data-action="set-awards-tab" data-tab="awards">Awards (${ACHIEVEMENTS.length})</button>
      <button class="mode-tab ${isContracts ? 'active' : ''}" data-action="set-awards-tab" data-tab="contracts">Contracts (${GUILD_CONTRACTS.length})</button>
    </div>

    <div class="subscreen-scroll">
      ${
        isContracts
          ? GUILD_CONTRACTS.map((con) => {
              const val = save.stats[con.statKey] ?? 0;
              const done = val >= con.target;
              const claimed = save.claimedContracts.includes(con.id);
              const pct = Math.min(100, Math.round((val / con.target) * 100));
              return `<div class="item-row-card">
                ${emblemHtml(con.iconIndex, 42)}
                <div style="flex:1;min-width:0">
                  <div style="font-weight:800;font-size:14px">${esc(con.title)}</div>
                  <div style="font-size:12.5px;color:var(--ink-secondary)">${esc(con.description)}</div>
                  <div style="font-size:11.5px;font-weight:800;color:var(--teal-oasis);margin-top:2px">+${con.rewardBrass} Brass · +${con.rewardXp} Rank XP</div>
                  <div style="margin-top:4px;height:7px;background:var(--surface-recess);border-radius:99px;overflow:hidden;border:1px solid var(--border-soft)">
                    <div style="height:100%;width:${pct}%;background:${done ? 'var(--ok-emerald)' : 'var(--teal-oasis)'}"></div>
                  </div>
                </div>
                ${
                  claimed
                    ? guiIconHtml('check', 26)
                    : done
                      ? `<button class="brass-clasp teal compact" data-action="claim-contract" data-id="${con.id}">Claim</button>`
                      : `<span style="font-family:var(--font-mono);font-size:12px;font-weight:800;color:var(--ink-muted)">${Math.min(val, con.target)}/${con.target}</span>`
                }
              </div>`;
            }).join('')
          : ACHIEVEMENTS.map((ach) => {
              const val = save.stats[ach.statKey] ?? 0;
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
            }).join('')
      }
    </div>
  </div>
  ${renderBrassNavRail('achievements', save)}`;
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
            ? `<button class="brass-clasp teal" style="white-space:nowrap;font-size:13px" data-action="buy-remove-ads">Remove Ads — ${esc(ui.removeAdsPrice)}</button>`
            : `<div style="display:flex;align-items:center;justify-content:center;gap:8px;font-size:13.5px;font-weight:800;color:var(--ok-emerald)">${guiIconHtml('check', 20)}<span>Remove Ads Owned</span></div>`
        }
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <button class="brass-clasp sandstone compact" style="white-space:nowrap;padding:6px 8px" data-action="cloud-sync">${guiIconHtml('loop', 16)}<span>Cloud Sync</span></button>
          <button class="brass-clasp sandstone compact" style="white-space:nowrap;padding:6px 8px" data-action="restore-purchases">${guiIconHtml('check', 16)}<span>Restore</span></button>
        </div>
        <div style="font-size:11.5px;font-weight:700;color:var(--ink-muted);text-align:center">${esc(ui.cloudStatus)}</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <button class="brass-clasp sandstone compact" style="white-space:nowrap;padding:6px 8px" data-action="rate-app">${guiIconHtml('seal', 16)}<span>Rate App</span></button>
          <button class="brass-clasp sandstone compact" style="white-space:nowrap;padding:6px 8px" data-action="replay-cinematic">${guiIconHtml('play', 16)}<span>Intro VO</span></button>
        </div>
        <button class="brass-clasp sandstone compact" data-action="open-privacy">${guiIconHtml('scroll', 18)}<span>Privacy Policy</span></button>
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
          Crafted by F7 Developer for smooth 60 FPS portrait play, uniting 3D normal-mapped landship baking, 3-lane articulated convoy tactics, positional steam-and-water hose loops, 220 blueprints, and pure non-musical desert foley audio.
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
