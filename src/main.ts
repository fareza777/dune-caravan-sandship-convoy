import './styles/theme.css';
import { foleyAudio } from './audio/foleyAudio';
import {
  BIOMES,
  CARRIAGE_BY_ID,
  CATALOG_BY_ID,
  LEAD_LOCOMOTIVES,
  ORDER_BY_ID,
} from './data/catalog';
import type {
  AnyCatalogItem,
  DrydockWorkshopLevels,
  GameMode,
  MapNode,
  SaveData,
} from './data/types';
import { CombatEngine } from './engine/combatEngine';
import {
  generateBazaarStock,
  generateBiomeMap,
  generatePostCombatDraft,
  generateSalvageChoices,
  generateSandstormEvent,
  type BazaarStock,
  type SalvageChoice,
  type SandstormDecision,
} from './engine/mapGenerator';
import { getTodayDateKey } from './engine/rng';
import {
  claimAchievement,
  claimContract,
  claimDailyReward,
  computeOfflineRewards,
  createCarriageInstance,
  createDefaultSave,
  createTestRigRun,
  getMaxCarriagesForRun,
  hydrateSaveFromNative,
  loadSaveData,
  markDiscovered,
  persistSaveData,
  serializeSaveForNative,
  startNewExpedition,
} from './engine/saveSystem';
import { nativeBridge } from './platform/nativeBridge';
import { preloadCombatAssets, WebGLConvoyRenderer } from './renderer/webglConvoyRenderer';
import {
  CINEMATIC_SCENES,
  renderAbout,
  renderAchievements,
  renderCinematicIntro,
  renderCompendium,
  renderDailyRewards,
  renderDrydock,
  renderF7Splash,
  renderGameSplash,
  renderHub,
  renderOnboarding,
  renderSettings,
  type HubUiState,
} from './ui/screensHubAndMeta';
import {
  renderBazaar,
  renderCombatShell,
  renderExpeditionMap,
  renderRunVictoryScreen,
  renderSalvageYard,
  renderSandstormHazard,
} from './ui/screensRunAndCombat';

type AppScreen =
  | 'splash_game'
  | 'splash_f7'
  | 'cinematic_intro'
  | 'onboarding'
  | 'hub'
  | 'drydock'
  | 'compendium'
  | 'daily'
  | 'achievements'
  | 'settings'
  | 'about'
  | 'map'
  | 'combat'
  | 'bazaar'
  | 'salvage'
  | 'sandstorm'
  | 'run_victory';

class DuneCaravanApp {
  private root: HTMLElement;
  private save: SaveData;
  private screen: AppScreen = 'splash_game';
  private toastMessage: string | null = null;
  private toastTimer: number | null = null;
  private splashTimeout: number | null = null;
  private cinematicTimer: number | null = null;

  private ui: HubUiState = {
    selectedLocoId: 'loco_rammer',
    selectedMode: 'expedition',
    difficultyTier: 1,
    cinematicScene: 1,
    onboardingSlide: 0,
    compendiumCategory: 'all',
    compendiumTag: 'all',
    compendiumSelectedItem: null,
    awardsTab: 'awards',
    showPrivacyModal: false,
    confirmResetStep: false,
    offlineClaimedThisSession: false,
    removeAdsPrice: 'USD 4.99',
    cloudStatus: 'Local Auto-Save Active · Tap Cloud Sync to back up',
  };

  private savedActiveRunBackup: SaveData['activeRun'] = null;
  private fixedAccumulator = 0;

  private mapSwapIndex: number | null = null;
  private activeNode: MapNode | null = null;
  private bazaarStock: BazaarStock | null = null;
  private salvageChoices: SalvageChoice[] = [];
  private sandstormEvent: {
    headline: string;
    narrative: string;
    options: SandstormDecision[];
  } | null = null;

  private combat: CombatEngine | null = null;
  private renderer: WebGLConvoyRenderer | null = null;
  private rafId: number | null = null;
  private lastFrameTs = 0;
  private combatPaused = false;
  private selectedHandIdx: number | null = null;
  private victoryDraft: { item: AnyCatalogItem; synergyHint: string | null }[] | null = null;
  private lastCombatHudTick = 0;
  private lastHudKey = '';
  private lastTacticalKey = '';
  private lastHandKey = '';
  private lastSynHtml = '';
  private draggingCarIndex: number | null = null;
  private draggingHoverIndex: number | null = null;
  private draggingLocoStartX: number | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
    this.save = loadSaveData();
    this.applyTheme();
    foleyAudio.applySettings(this.save.settings);
    this.bindGlobalEvents();
    void this.initPlatform();
    this.startSplashSequence();
  }

  private async initPlatform(): Promise<void> {
    const nativeRaw = await nativeBridge.loadSaveFromNative();
    const nativeSave = hydrateSaveFromNative(nativeRaw);
    if (nativeSave && nativeSave.updatedAt > this.save.updatedAt) {
      this.save = nativeSave;
      this.applyTheme();
      foleyAudio.applySettings(this.save.settings);
    }

    const res = await nativeBridge.initialize(this.save.removeAdsOwned);
    this.ui.removeAdsPrice = res.priceText;
    if (res.owned && !this.save.removeAdsOwned) {
      this.save.removeAdsOwned = true;
      this.persist();
    }
    if (res.insets.top > 0) {
      document.documentElement.style.setProperty('--safe-top', `${res.insets.top}px`);
    }
    if (res.insets.bottom > 0) {
      document.documentElement.style.setProperty('--safe-bottom', `${res.insets.bottom}px`);
    }
  }

  private persist(): void {
    this.save.lastActiveTimestamp = Date.now();
    persistSaveData(this.save);
    void nativeBridge.backupSaveToNative(serializeSaveForNative(this.save));
  }

  private applyTheme(): void {
    document.documentElement.setAttribute('data-theme', this.save.settings.theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute(
        'content',
        this.save.settings.theme === 'dark' ? '#0C101B' : '#F5EAD4',
      );
    }
  }

  private showToast(msg: string): void {
    this.toastMessage = msg;
    if (this.toastTimer) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastMessage = null;
      const el = document.getElementById('toast-banner');
      if (el) el.remove();
    }, 2600);
    this.mountToastOnly();
  }

  private mountToastOnly(): void {
    const shell = this.root.querySelector('.phone-shell');
    if (!shell) return;
    const old = document.getElementById('toast-banner');
    if (old) old.remove();
    if (this.toastMessage) {
      const div = document.createElement('div');
      div.id = 'toast-banner';
      div.className = 'toast-banner';
      div.textContent = this.toastMessage;
      shell.appendChild(div);
    }
  }

  private startSplashSequence(): void {
    this.screen = 'splash_game';
    this.render();
    this.splashTimeout = window.setTimeout(() => {
      if (this.screen === 'splash_game') this.advanceToF7Splash();
    }, 2200);
  }

  private advanceToF7Splash(): void {
    if (this.splashTimeout) window.clearTimeout(this.splashTimeout);
    this.screen = 'splash_f7';
    this.render();
    const vid = document.getElementById('f7-splash-video') as HTMLVideoElement | null;
    if (vid) {
      vid.onended = () => {
        if (this.screen === 'splash_f7') this.finishSplashSequence();
      };
      vid.onerror = () => {
        if (this.screen === 'splash_f7') {
          window.setTimeout(() => this.finishSplashSequence(), 1200);
        }
      };
      void vid.play().catch(() => {});
    }
    this.splashTimeout = window.setTimeout(() => {
      if (this.screen === 'splash_f7') this.finishSplashSequence();
    }, 4500);
  }

  private finishSplashSequence(): void {
    if (this.splashTimeout) window.clearTimeout(this.splashTimeout);
    if (!this.save.onboardingCompleted) {
      this.startCinematicIntro(1);
    } else {
      this.navigate('hub');
    }
  }

  private startCinematicIntro(sceneNum: 1 | 2 | 3): void {
    if (this.cinematicTimer) window.clearTimeout(this.cinematicTimer);
    this.ui.cinematicScene = sceneNum;
    this.screen = 'cinematic_intro';
    void nativeBridge.setBannerVisible(false, this.save.removeAdsOwned);
    this.render();

    foleyAudio.play('screen_whoosh', 0.65);
    const sc = CINEMATIC_SCENES[sceneNum - 1];
    foleyAudio.playVoScene(sceneNum, () => {
      // Gentle beat after narrator finishes before transitioning cleanly
      if (this.screen === 'cinematic_intro' && this.ui.cinematicScene === sceneNum) {
        this.cinematicTimer = window.setTimeout(() => this.advanceCinematicIntro(), 750);
      }
    });

    // Safety timer in case audio is muted or blocked before tap
    this.cinematicTimer = window.setTimeout(() => {
      if (this.screen === 'cinematic_intro' && this.ui.cinematicScene === sceneNum) {
        this.advanceCinematicIntro();
      }
    }, sc.durationMs);
  }

  private advanceCinematicIntro(): void {
    if (this.cinematicTimer) window.clearTimeout(this.cinematicTimer);
    foleyAudio.stopVo();
    if (this.ui.cinematicScene < 3) {
      this.startCinematicIntro((this.ui.cinematicScene + 1) as 1 | 2 | 3);
    } else {
      this.navigate(this.save.onboardingCompleted ? 'hub' : 'onboarding');
    }
  }

  private navigate(next: AppScreen): void {
    if (this.cinematicTimer) {
      window.clearTimeout(this.cinematicTimer);
      this.cinematicTimer = null;
    }
    foleyAudio.stopVo();
    if (this.screen === 'combat' && next !== 'combat') {
      this.stopCombatLoop();
    }
    this.screen = next;
    this.ui.confirmResetStep = false;
    foleyAudio.setCombatMode(next === 'combat');

    const allowBanner =
      !this.save.removeAdsOwned &&
      ['hub', 'drydock', 'compendium', 'daily', 'achievements', 'settings', 'about', 'map'].includes(
        next,
      );
    void nativeBridge.setBannerVisible(allowBanner, this.save.removeAdsOwned);

    this.render();
    if (next === 'hub' || next === 'map') {
      void preloadCombatAssets().catch(() => {});
    }
    if (next === 'combat') {
      this.attachCombatCanvas();
    }
  }

  private bindGlobalEvents(): void {
    const unlockAudio = () => {
      foleyAudio.unlock();
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        foleyAudio.pauseAll();
        this.persist();
      } else {
        foleyAudio.resumeAll();
      }
    });

    this.root.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-stop="1"]') && !target.closest('[data-action]')) {
        return;
      }
      const btn = target.closest('[data-action]') as HTMLElement | null;
      if (!btn || (btn as HTMLButtonElement).disabled) return;
      const action = btn.dataset.action!;
      foleyAudio.unlock();
      void this.handleAction(action, btn);
    });

    // Graceful Android hardware Back button handler (pause combat / close modal / return to Hub)
    (window as unknown as { __duneHandleBack?: () => boolean }).__duneHandleBack = () => {
      if (this.ui.showPrivacyModal) {
        this.ui.showPrivacyModal = false;
        this.render();
        return true;
      }
      if (this.ui.compendiumSelectedItem) {
        this.ui.compendiumSelectedItem = null;
        this.render();
        return true;
      }
      if (this.screen === 'combat' && this.combat?.status === 'active') {
        this.combatPaused = !this.combatPaused;
        this.render();
        this.attachCombatCanvas();
        return true;
      }
      if (['drydock', 'compendium', 'daily', 'achievements', 'settings', 'about', 'map'].includes(this.screen)) {
        this.navigate('hub');
        return true;
      }
      return false; // On Hub -> Android moves task cleanly to background
    };

    window.addEventListener('keydown', (ev) => {
      if (this.screen !== 'combat' || !this.combat || this.combatPaused || this.combat.status !== 'active') {
        return;
      }
      if (ev.key === 'ArrowLeft' || ev.key === 'a' || ev.key === 'A') {
        if (this.combat.steerLane(-1)) this.updateCombatOverlayDom();
      } else if (ev.key === 'ArrowRight' || ev.key === 'd' || ev.key === 'D') {
        if (this.combat.steerLane(1)) this.updateCombatOverlayDom();
      } else if (ev.key === 's' || ev.key === 'S') {
        this.combat.cycleStance();
        this.updateCombatOverlayDom();
      } else if ((ev.key === ' ' || ev.key === 'u' || ev.key === 'U') && this.combat.ultimateCharge >= 100) {
        ev.preventDefault();
        if (this.combat.triggerLocomotiveUltimate()) this.updateCombatOverlayDom();
      }
    });
  }

  private async handleAction(action: string, el: HTMLElement): Promise<void> {
    const haptics = this.save.settings.hapticsEnabled;

    switch (action) {
      case 'skip-splash-1':
        this.advanceToF7Splash();
        return;
      case 'skip-splash-2':
        this.finishSplashSequence();
        return;

      case 'cinematic-next':
        foleyAudio.play('tablet_press', 0.8);
        nativeBridge.haptic('light', haptics);
        this.advanceCinematicIntro();
        return;
      case 'skip-cinematic':
        foleyAudio.play('screen_whoosh', 0.7);
        this.navigate(this.save.onboardingCompleted ? 'hub' : 'onboarding');
        return;
      case 'replay-cinematic':
        this.startCinematicIntro(1);
        return;

      case 'onboarding-next':
        foleyAudio.play('tablet_press', 0.8);
        nativeBridge.haptic('light', haptics);
        this.ui.onboardingSlide = Math.min(2, this.ui.onboardingSlide + 1);
        this.render();
        return;
      case 'onboarding-prev':
        foleyAudio.play('tablet_press', 0.8);
        this.ui.onboardingSlide = Math.max(0, this.ui.onboardingSlide - 1);
        this.render();
        return;
      case 'finish-onboarding':
        foleyAudio.play('coupling_clang', 0.85);
        nativeBridge.haptic('medium', haptics);
        this.save.onboardingCompleted = true;
        this.persist();
        this.navigate('hub');
        return;

      case 'nav': {
        const dest = el.dataset.screen as AppScreen;
        foleyAudio.play(dest === 'map' ? 'parchment_map' : 'screen_whoosh', 0.72);
        nativeBridge.haptic('light', haptics);
        this.navigate(dest);
        return;
      }

      case 'toggle-theme':
        this.save.settings.theme = this.save.settings.theme === 'light' ? 'dark' : 'light';
        this.applyTheme();
        foleyAudio.play('tablet_press', 0.8);
        this.persist();
        this.render();
        return;

      case 'toggle-sfx':
        this.save.settings.sfxEnabled = !this.save.settings.sfxEnabled;
        foleyAudio.applySettings(this.save.settings);
        this.persist();
        this.render();
        return;

      case 'toggle-ambient':
        this.save.settings.ambientEnabled = !this.save.settings.ambientEnabled;
        foleyAudio.applySettings(this.save.settings);
        this.persist();
        this.render();
        return;

      case 'toggle-haptics':
        this.save.settings.hapticsEnabled = !this.save.settings.hapticsEnabled;
        this.persist();
        this.render();
        return;

      case 'set-mode':
        this.ui.selectedMode = (el.dataset.mode as GameMode) ?? 'expedition';
        foleyAudio.play('tablet_press', 0.7);
        this.render();
        return;

      case 'cycle-loco': {
        const dir = Number(el.dataset.dir || 1);
        const idx = LEAD_LOCOMOTIVES.findIndex((l) => l.id === this.ui.selectedLocoId);
        const nextIdx = (idx + dir + LEAD_LOCOMOTIVES.length) % LEAD_LOCOMOTIVES.length;
        this.ui.selectedLocoId = LEAD_LOCOMOTIVES[nextIdx].id;
        foleyAudio.play('coupling_clang', 0.7);
        this.render();
        return;
      }

      case 'set-tier': {
        const d = Number(el.dataset.delta || 0);
        this.ui.difficultyTier = Math.max(1, Math.min(15, this.ui.difficultyTier + d));
        foleyAudio.play('tablet_press', 0.7);
        this.render();
        return;
      }

      case 'launch-run':
        startNewExpedition(
          this.save,
          this.ui.selectedLocoId,
          this.ui.selectedMode,
          this.ui.difficultyTier,
        );
        foleyAudio.play('parchment_map', 0.9);
        nativeBridge.haptic('medium', haptics);
        this.persist();
        this.navigate('map');
        return;

      case 'resume-run':
        foleyAudio.play('parchment_map', 0.9);
        this.navigate('map');
        return;

      case 'abandon-run':
        this.save.activeRun = null;
        this.persist();
        this.render();
        return;

      case 'claim-offline': {
        const dbl = el.dataset.double === '1';
        const off = computeOfflineRewards(this.save);
        if (off.brassEarned <= 0) return;
        let mult = 1;
        if (dbl) {
          const ok = await nativeBridge.showRewarded('offline_2x');
          if (!ok) {
            this.showToast('Rewarded dispatch unavailable right now.');
            return;
          }
          mult = 2;
        }
        const total = off.brassEarned * mult;
        this.save.guildBrass += total;
        this.save.stats.totalBrassEarned += total;
        this.ui.offlineClaimedThisSession = true;
        foleyAudio.play('repair_rivet', 0.9);
        this.persist();
        this.render();
        this.showToast(`Claimed +${total} Offline Guild Brass!`);
        return;
      }

      case 'claim-daily': {
        const dbl = el.dataset.double === '1';
        if (dbl) {
          const ok = await nativeBridge.showRewarded('daily_2x');
          if (!ok) {
            this.showToast('Rewarded dispatch unavailable right now.');
            return;
          }
        }
        const res = claimDailyReward(this.save, dbl);
        if (res) {
          foleyAudio.play('victory_purge', 0.85);
          nativeBridge.haptic('medium', haptics);
          this.persist();
          this.render();
          this.showToast(`Collected +${res.brassAwarded} Guild Brass!`);
        }
        return;
      }

      case 'claim-ach': {
        const id = el.dataset.id!;
        const reward = claimAchievement(this.save, id);
        if (reward > 0) {
          foleyAudio.play('victory_purge', 0.85);
          nativeBridge.haptic('medium', haptics);
          this.persist();
          this.render();
          this.showToast(`Award Claimed: +${reward} Guild Brass!`);
        }
        return;
      }

      case 'set-awards-tab':
        this.ui.awardsTab = el.dataset.tab === 'contracts' ? 'contracts' : 'awards';
        foleyAudio.play('tablet_press', 0.7);
        this.render();
        return;

      case 'claim-contract': {
        const id = el.dataset.id!;
        const res = claimContract(this.save, id);
        if (res) {
          foleyAudio.play('victory_purge', 0.88);
          nativeBridge.haptic('medium', haptics);
          this.persist();
          this.render();
          this.showToast(`Contract Cleared: +${res.brass} Brass & +${res.xp} XP!`);
        }
        return;
      }

      case 'cloud-sync': {
        const serialized = serializeSaveForNative(this.save);
        const res = await nativeBridge.syncCloudSave(serialized);
        if (res.synced) {
          const remote = hydrateSaveFromNative(res.remoteSnapshot);
          if (remote && remote.updatedAt > this.save.updatedAt) {
            this.save = remote;
            this.applyTheme();
            this.persist();
          }
          const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          this.ui.cloudStatus = `Cloud Snapshot Synced at ${stamp} · Thermal: ${this.renderer?.qualityTier ?? 'HIGH'}`;
          foleyAudio.play('repair_rivet', 0.8);
          this.render();
          this.showToast('Cloud Save Snapshot Synced!');
        } else {
          this.showToast('Cloud Sync unavailable offline.');
        }
        return;
      }

      case 'launch-test-rig': {
        const id = el.dataset.id!;
        const item = CATALOG_BY_ID[id];
        if (!item) return;
        this.ui.compendiumSelectedItem = null;
        this.savedActiveRunBackup = this.save.activeRun;
        const rigRun = createTestRigRun(this.save, item);
        this.save.activeRun = rigRun;
        const testNode = rigRun.mapNodes.find((n) => n.available) ?? rigRun.mapNodes[0];
        this.activeNode = testNode;
        foleyAudio.play('coupling_clang', 0.9);
        this.beginCombatEncounter(testNode);
        this.showToast(`Test Rig Deployed: ${item.name}`);
        return;
      }

      case 'exit-test-rig':
        this.stopCombatLoop();
        this.combat = null;
        this.victoryDraft = null;
        this.activeNode = null;
        this.save.activeRun = this.savedActiveRunBackup;
        this.savedActiveRunBackup = null;
        this.navigate('compendium');
        return;

      case 'unlock-loco': {
        const id = el.dataset.id!;
        const loco = LEAD_LOCOMOTIVES.find((l) => l.id === id);
        if (!loco || this.save.guildBrass < loco.unlockCost) return;
        this.save.guildBrass -= loco.unlockCost;
        if (!this.save.unlockedLocomotives.includes(id)) {
          this.save.unlockedLocomotives.push(id);
        }
        this.ui.selectedLocoId = id;
        foleyAudio.play('coupling_clang', 0.95);
        this.persist();
        this.render();
        this.showToast(`Unlocked ${loco.name}!`);
        return;
      }

      case 'select-loco':
        this.ui.selectedLocoId = el.dataset.id ?? 'loco_rammer';
        foleyAudio.play('tablet_press', 0.8);
        this.navigate('hub');
        return;

      case 'upgrade-coupling': {
        const cost = this.save.maxCouplingTier === 0 ? 380 : 820;
        if (this.save.maxCouplingTier >= 2 || this.save.guildBrass < cost) return;
        this.save.guildBrass -= cost;
        this.save.maxCouplingTier += 1;
        foleyAudio.play('repair_rivet', 0.9);
        this.persist();
        this.render();
        this.showToast('Max Convoy Carriages Expanded!');
        return;
      }

      case 'upgrade-blueprints': {
        const cost = 260 + this.save.unlockedBlueprintPacks * 240;
        if (this.save.unlockedBlueprintPacks >= 3 || this.save.guildBrass < cost) return;
        this.save.guildBrass -= cost;
        this.save.unlockedBlueprintPacks += 1;
        foleyAudio.play('repair_rivet', 0.9);
        this.persist();
        this.render();
        this.showToast('Bazaar Foundry Stipend Upgraded!');
        return;
      }

      case 'upgrade-workshop': {
        const key = el.dataset.key as keyof DrydockWorkshopLevels | undefined;
        const cost = Number(el.dataset.cost || 0);
        if (!key || !this.save.workshop || !(key in this.save.workshop)) return;
        if (this.save.workshop[key] >= 5 || this.save.guildBrass < cost) return;
        this.save.guildBrass -= cost;
        this.save.workshop[key] += 1;
        foleyAudio.play('repair_rivet', 0.95);
        nativeBridge.haptic('medium', haptics);
        this.persist();
        this.render();
        this.showToast(`Workshop Upgraded to Rank ${this.save.workshop[key]}!`);
        return;
      }

      case 'buy-remove-ads': {
        const res = await nativeBridge.purchaseRemoveAds();
        if (res.owned) {
          this.save.removeAdsOwned = true;
          void nativeBridge.setBannerVisible(false, true);
          this.persist();
          this.render();
          this.showToast('Remove Ads Charter Activated!');
        } else if (!res.cancelled) {
          this.showToast('Purchase could not be completed.');
        }
        return;
      }

      case 'restore-purchases': {
        const owned = await nativeBridge.restorePurchases();
        if (owned || this.save.removeAdsOwned) {
          this.save.removeAdsOwned = true;
          void nativeBridge.setBannerVisible(false, true);
          this.persist();
          this.render();
          this.showToast('Remove Ads Purchase Restored!');
        } else {
          this.showToast('No previous purchases found.');
        }
        return;
      }

      case 'rate-app':
        await nativeBridge.requestRateApp();
        this.showToast('Thank you for supporting F7 Developer!');
        return;

      case 'share-progress': {
        const text = `Commanding a Sandship Convoy in Dune Caravan by F7 Developer! Raiders Scrapped: ${this.save.stats.enemiesDestroyed} | Loops: ${this.save.stats.coolingLoopsBuilt} | High Tier: T-${Math.max(1, this.save.stats.highestDifficultyCleared)}.`;
        const ok = await nativeBridge.shareExpedition('Dune Caravan: Sandship Convoy', text);
        this.showToast(ok ? 'Caravan dispatch shared!' : 'Share sheet closed.');
        return;
      }

      case 'open-privacy':
        this.ui.showPrivacyModal = true;
        this.render();
        return;
      case 'close-privacy':
        this.ui.showPrivacyModal = false;
        this.render();
        return;

      case 'arm-reset-save':
        this.ui.confirmResetStep = true;
        this.render();
        return;
      case 'confirm-reset-save': {
        const keepRemoveAds = this.save.removeAdsOwned;
        this.save = createDefaultSave();
        this.save.removeAdsOwned = keepRemoveAds;
        this.save.onboardingCompleted = true;
        this.applyTheme();
        this.persist();
        this.navigate('hub');
        this.showToast('Local expedition save reset.');
        return;
      }

      case 'comp-cat':
        this.ui.compendiumCategory = (el.dataset.cat as HubUiState['compendiumCategory']) ?? 'all';
        this.render();
        return;
      case 'comp-tag':
        this.ui.compendiumTag = (el.dataset.tag as HubUiState['compendiumTag']) ?? 'all';
        this.render();
        return;
      case 'comp-inspect': {
        const id = el.dataset.id!;
        this.ui.compendiumSelectedItem = CATALOG_BY_ID[id] ?? null;
        foleyAudio.play('parchment_map', 0.65);
        this.render();
        return;
      }
      case 'comp-close':
        this.ui.compendiumSelectedItem = null;
        this.render();
        return;

      case 'map-swap-car': {
        const run = this.save.activeRun;
        if (!run) return;
        const idx = Number(el.dataset.idx);
        if (this.mapSwapIndex === null) {
          this.mapSwapIndex = idx;
          foleyAudio.play('tablet_press', 0.7);
          this.render();
        } else if (this.mapSwapIndex === idx) {
          this.mapSwapIndex = null;
          this.render();
        } else {
          const [moved] = run.carriages.splice(this.mapSwapIndex, 1);
          run.carriages.splice(idx, 0, moved);
          this.mapSwapIndex = null;
          this.save.stats.carriagesReordered += 1;
          foleyAudio.play('coupling_clang', 0.9);
          nativeBridge.haptic('medium', haptics);
          this.persist();
          this.render();
          this.showToast('Carriages Re-Coupled — Synergies Updated!');
        }
        return;
      }

      case 'enter-node': {
        const run = this.save.activeRun;
        if (!run) return;
        const node = run.mapNodes.find((n) => n.id === el.dataset.id);
        if (!node || !node.available) return;
        this.activeNode = node;
        run.currentNodeId = node.id;
        run.coal = Math.max(0, run.coal - 8);
        this.mapSwapIndex = null;

        if (node.type === 'bazaar') {
          const workshopDiscount = (this.save.workshop?.bazaarCharter ?? 0) * 0.04;
          this.bazaarStock = generateBazaarStock(run, node.seedOffset, false, workshopDiscount);
          this.applyOasisBonusRelics(run);
          foleyAudio.play('parchment_map', 0.85);
          this.navigate('bazaar');
        } else if (node.type === 'salvage') {
          this.salvageChoices = generateSalvageChoices(run, node.seedOffset);
          this.applyOasisBonusRelics(run);
          foleyAudio.play('coupling_clang', 0.85);
          this.navigate('salvage');
        } else if (node.type === 'sandstorm') {
          this.sandstormEvent = generateSandstormEvent(run, node.seedOffset);
          foleyAudio.play('valve_hiss', 0.85);
          this.navigate('sandstorm');
        } else {
          this.beginCombatEncounter(node);
        }
        return;
      }

      case 'bazaar-supply': {
        const run = this.save.activeRun;
        if (!run || !this.bazaarStock) return;
        const kind = el.dataset.kind;
        if (kind === 'hull' && run.tradeBrass >= this.bazaarStock.repairCost) {
          run.tradeBrass -= this.bazaarStock.repairCost;
          run.hullHp = Math.min(run.hullMaxHp, run.hullHp + 70);
          foleyAudio.play('repair_rivet', 0.9);
        } else if (kind === 'water' && run.tradeBrass >= this.bazaarStock.waterRefillCost) {
          run.tradeBrass -= this.bazaarStock.waterRefillCost;
          run.water = Math.min(run.maxWater, run.water + 40);
          foleyAudio.play('water_condense', 0.9);
        } else if (kind === 'coal' && run.tradeBrass >= this.bazaarStock.coalRefillCost) {
          run.tradeBrass -= this.bazaarStock.coalRefillCost;
          run.coal = Math.min(run.maxCoal, run.coal + 40);
          foleyAudio.play('valve_hiss', 0.9);
        }
        this.persist();
        this.render();
        return;
      }

      case 'bazaar-buy': {
        const run = this.save.activeRun;
        if (!run || !this.bazaarStock) return;
        const entry = this.bazaarStock.items[Number(el.dataset.idx)];
        if (!entry || entry.purchased || run.tradeBrass < entry.finalPrice) return;
        run.tradeBrass -= entry.finalPrice;
        entry.purchased = true;
        this.grantItemToRun(run, entry.item);
        this.save.stats.bazaarPurchases += 1;
        foleyAudio.play('coupling_clang', 0.9);
        this.persist();
        this.render();
        this.showToast(`Installed ${entry.item.name}!`);
        return;
      }

      case 'bazaar-forge-car': {
        const run = this.save.activeRun;
        if (!run || !this.bazaarStock) return;
        const idx = Number(el.dataset.idx);
        const car = run.carriages[idx];
        if (!car) return;
        const mk = car.upgradeLevel ?? 1;
        const cost = this.bazaarStock.forgeUpgradeCost * mk;
        if (mk >= 3 || run.tradeBrass < cost) return;
        run.tradeBrass -= cost;
        car.upgradeLevel = mk + 1;
        this.save.stats.carriagesForged += 1;
        const hpBoost = Math.round(car.maxHp * 0.22);
        car.maxHp += hpBoost;
        car.hp += hpBoost;
        run.hullMaxHp += hpBoost;
        run.hullHp = Math.min(run.hullMaxHp, run.hullHp + hpBoost);
        foleyAudio.play('repair_rivet', 0.95);
        nativeBridge.haptic('medium', haptics);
        this.persist();
        this.render();
        const def = CARRIAGE_BY_ID[car.defId];
        this.showToast(`Forged ${def?.name ?? 'Carriage'} to Mk ${car.upgradeLevel}!`);
        return;
      }

      case 'bazaar-weld-fusion': {
        const run = this.save.activeRun;
        if (!run || !this.bazaarStock) return;
        const idx = Number(el.dataset.idx);
        const car = run.carriages[idx];
        if (
          !car ||
          car.masterworkWelded ||
          this.bazaarStock.weldedThisVisit ||
          run.tradeBrass < this.bazaarStock.weldFusionCost
        ) {
          return;
        }
        run.tradeBrass -= this.bazaarStock.weldFusionCost;
        car.masterworkWelded = true;
        this.bazaarStock.weldedThisVisit = true;
        this.save.stats.masterworkWelds += 1;
        foleyAudio.play('victory_purge', 0.9);
        nativeBridge.haptic('heavy', haptics);
        this.persist();
        this.render();
        const def = CARRIAGE_BY_ID[car.defId];
        this.showToast(`Masterwork Weld Fused: ${def?.name ?? 'Carriage'} (+35% Output)!`);
        return;
      }

      case 'bazaar-purge-order': {
        const run = this.save.activeRun;
        if (!run || !this.bazaarStock) return;
        if (
          this.bazaarStock.purgedThisVisit ||
          run.deckOrderIds.length <= 5 ||
          run.tradeBrass < this.bazaarStock.deckPurgeCost
        ) {
          return;
        }
        run.tradeBrass -= this.bazaarStock.deckPurgeCost;
        const removedId = run.deckOrderIds.shift();
        this.bazaarStock.purgedThisVisit = true;
        foleyAudio.play('valve_hiss', 0.85);
        this.persist();
        this.render();
        this.showToast(`Trimmed "${removedId ? (ORDER_BY_ID[removedId]?.name ?? 'Tablet') : 'Tablet'}" from Deck!`);
        return;
      }

      case 'bazaar-extra-ad': {
        const run = this.save.activeRun;
        if (!run || !this.activeNode) return;
        const ok = await nativeBridge.showRewarded('extra_bazaar_blueprints');
        if (!ok) {
          this.showToast('Rewarded dispatch unavailable.');
          return;
        }
        run.extraBazaarUsedNodeId = this.activeNode.id;
        const workshopDiscount = (this.save.workshop?.bazaarCharter ?? 0) * 0.04;
        this.bazaarStock = generateBazaarStock(run, this.activeNode.seedOffset, true, workshopDiscount);
        foleyAudio.play('parchment_map', 0.9);
        this.persist();
        this.render();
        this.showToast('+2 Extra Oasis Blueprints Unlocked!');
        return;
      }

      case 'leave-node':
        this.completeActiveNode();
        return;

      case 'pick-salvage': {
        const run = this.save.activeRun;
        if (!run) return;
        const ch = this.salvageChoices[Number(el.dataset.idx)];
        if (!ch) return;
        if (ch.item) {
          this.grantItemToRun(run, ch.item);
          this.showToast(`Salvaged ${ch.item.name}!`);
        } else {
          run.tradeBrass += ch.brassBonus ?? 95;
          run.hullHp = Math.min(run.hullMaxHp, run.hullHp + (ch.hullHeal ?? 30));
          this.showToast(`Dismantled Wreckage: +${ch.brassBonus} Brass!`);
        }
        foleyAudio.play('repair_rivet', 0.9);
        this.completeActiveNode();
        return;
      }

      case 'pick-storm': {
        const run = this.save.activeRun;
        if (!run || !this.sandstormEvent) return;
        const opt = this.sandstormEvent.options[Number(el.dataset.idx)];
        if (!opt) return;
        run.hullHp = Math.max(12, Math.min(run.hullMaxHp, run.hullHp + opt.hullDelta));
        run.water = Math.max(5, Math.min(run.maxWater, run.water + opt.waterDelta));
        run.coal = Math.max(5, Math.min(run.maxCoal, run.coal + opt.coalDelta));
        run.tradeBrass += opt.brassDelta;
        if (opt.rewardOrder) {
          this.grantItemToRun(run, opt.rewardOrder);
        }
        foleyAudio.play('valve_hiss', 0.9);
        this.showToast(`${opt.title} Executed!`);
        this.completeActiveNode();
        return;
      }

      case 'combat-pause':
        this.combatPaused = true;
        this.render();
        this.attachCombatCanvas();
        return;
      case 'combat-resume':
        this.combatPaused = false;
        this.render();
        this.attachCombatCanvas();
        return;

      case 'steer-lane': {
        if (!this.combat || this.combatPaused || this.combat.status !== 'active') return;
        const dir = Number(el.dataset.dir) < 0 ? -1 : 1;
        if (this.combat.steerLane(dir)) {
          this.updateCombatOverlayDom();
        }
        return;
      }

      case 'trigger-ultimate': {
        if (!this.combat || this.combatPaused || this.combat.status !== 'active') return;
        if (this.combat.triggerLocomotiveUltimate()) {
          this.updateCombatOverlayDom();
        }
        return;
      }

      case 'combat-speed': {
        if (!this.combat) return;
        this.combat.toggleSpeed();
        this.updateCombatOverlayDom();
        return;
      }

      case 'combat-stance': {
        if (!this.combat || this.combatPaused || this.combat.status !== 'active') return;
        this.combat.cycleStance();
        this.updateCombatOverlayDom();
        return;
      }

      case 'tap-order': {
        if (!this.combat || this.combatPaused) return;
        const idx = Number(el.dataset.idx);
        const oid = this.combat.handOrderIds[idx];
        const def = oid ? ORDER_BY_ID[oid] : undefined;
        if (!def) return;
        foleyAudio.play('tablet_press', 0.8);

        if (def.targetType === 'convoy' || this.selectedHandIdx === idx) {
          if (this.combat.playOrder(idx, 0)) {
            this.selectedHandIdx = null;
            this.combat.tacticalSlowMo = false;
          }
        } else {
          this.selectedHandIdx = idx;
          this.combat.tacticalSlowMo = true;
        }
        this.updateCombatOverlayDom();
        return;
      }

      case 'execute-selected-order':
        if (this.combat && this.selectedHandIdx !== null) {
          this.combat.playOrder(this.selectedHandIdx, 0);
          this.selectedHandIdx = null;
          this.combat.tacticalSlowMo = false;
          this.updateCombatOverlayDom();
        }
        return;

      case 'emergency-hull-patch': {
        if (!this.combat) return;
        const ok = await nativeBridge.showRewarded('emergency_hull_patch');
        if (!ok) {
          this.showToast('Rewarded repair dispatch unavailable.');
          return;
        }
        this.combat.applyEmergencyHullPatch();
        this.combatPaused = false;
        this.persist();
        this.render();
        this.attachCombatCanvas();
        return;
      }

      case 'pick-victory-draft': {
        const run = this.save.activeRun;
        if (!run || !this.combat) return;
        const idx = Number(el.dataset.idx);
        const pick = this.victoryDraft?.[idx];
        if (!pick) return;
        this.grantItemToRun(run, pick.item);
        this.save.stats.enemiesDestroyed += this.combat.enemiesKilled;
        this.save.guildXp += this.combat.isBossFight ? 120 : 40;
        if (this.combat.bossDefeated) {
          run.bossesDefeated += 1;
          this.save.stats.bossesDefeated += 1;
        }
        foleyAudio.play('victory_purge', 0.85);
        nativeBridge.haptic('medium', haptics);
        this.victoryDraft = null;
        this.combat = null;
        this.showToast(`Coupled ${pick.item.name}!`);
        this.completeActiveNode();
        return;
      }

      case 'finish-combat-victory': {
        const run = this.save.activeRun;
        if (!run || !this.combat) return;
        run.tradeBrass += 45;
        this.save.stats.enemiesDestroyed += this.combat.enemiesKilled;
        this.save.guildXp += this.combat.isBossFight ? 120 : 40;
        if (this.combat.bossDefeated) {
          run.bossesDefeated += 1;
          this.save.stats.bossesDefeated += 1;
        }
        foleyAudio.play('repair_rivet', 0.85);
        this.victoryDraft = null;
        this.combat = null;
        this.showToast('+45 Salvage Trade Brass!');
        this.completeActiveNode();
        return;
      }

      case 'finish-combat-defeat': {
        const run = this.save.activeRun;
        if (run) {
          const guildPayout = Math.round(55 + run.nodesCleared * 22 + run.tradeBrass * 0.25);
          const xpGain = Math.round(35 + run.nodesCleared * 18);
          this.save.guildBrass += guildPayout;
          this.save.guildXp += xpGain;
          this.save.stats.totalBrassEarned += guildPayout;
          if (run.mode === 'endless') {
            this.save.stats.endlessBestNodes = Math.max(
              this.save.stats.endlessBestNodes,
              run.nodesCleared,
            );
          }
          if (run.mode === 'daily_seed') {
            this.save.stats.dailySeedBestScore = Math.max(
              this.save.stats.dailySeedBestScore,
              run.score,
            );
          }
          this.save.activeRun = null;
        }
        this.victoryDraft = null;
        this.combat = null;
        this.persist();
        const shown = await nativeBridge.maybeShowInterstitial(
          this.save.removeAdsOwned,
          this.save.lastInterstitialTimestamp,
          this.save.stats.runsStarted,
        );
        if (shown) {
          this.save.lastInterstitialTimestamp = Date.now();
          this.persist();
        }
        this.navigate('hub');
        return;
      }

      case 'claim-run-victory': {
        const run = this.save.activeRun;
        if (run) {
          const guildReward = Math.round(260 + run.score * 0.08 + run.difficultyTier * 48);
          this.save.guildBrass += guildReward;
          this.save.guildXp += 450;
          this.save.stats.totalBrassEarned += guildReward;
          this.save.stats.runsWon += 1;
          this.save.stats.highestDifficultyCleared = Math.max(
            this.save.stats.highestDifficultyCleared,
            run.difficultyTier,
          );
          if (run.mode === 'daily_seed') {
            this.save.dailyCompletedDate = getTodayDateKey();
            this.save.stats.dailySeedBestScore = Math.max(
              this.save.stats.dailySeedBestScore,
              run.score,
            );
            void nativeBridge.submitDailyLeaderboard(run.score, getTodayDateKey());
          }
          this.save.activeRun = null;
        }
        this.persist();
        const shown = await nativeBridge.maybeShowInterstitial(
          this.save.removeAdsOwned,
          this.save.lastInterstitialTimestamp,
          this.save.stats.runsStarted,
        );
        if (shown) {
          this.save.lastInterstitialTimestamp = Date.now();
          this.persist();
        }
        this.navigate('hub');
        this.showToast('Expedition Victory Logged in Drydock!');
        return;
      }
    }
  }

  private applyOasisBonusRelics(run: SaveData['activeRun']): void {
    if (!run) return;
    if (run.relicIds.includes('rel_07')) {
      run.hullHp = Math.min(run.hullMaxHp, run.hullHp + 35);
      run.water = Math.min(run.maxWater, run.water + 35);
    }
    if (run.relicIds.includes('rel_25')) {
      run.hullHp = Math.min(run.hullMaxHp, run.hullHp + 25);
    }
  }

  private grantItemToRun(run: NonNullable<SaveData['activeRun']>, item: AnyCatalogItem): void {
    markDiscovered(this.save, [item.id]);
    const maxCars = getMaxCarriagesForRun(this.save, run.locomotiveId);
    if (item.category === 'carriage') {
      if (run.carriages.length < maxCars) {
        const inst = createCarriageInstance(item.id);
        run.carriages.push(inst);
        run.hullMaxHp += inst.maxHp;
        run.hullHp += inst.maxHp;
        if (inst.turretId) markDiscovered(this.save, [inst.turretId]);
      } else {
        run.tradeBrass += Math.round(item.cost * 0.6);
      }
    } else if (item.category === 'turret') {
      const mount =
        run.carriages.find((c) => CARRIAGE_BY_ID[c.defId]?.hasTurretMount && !c.turretId) ??
        run.carriages.find((c) => c.turretId !== null) ??
        run.carriages[run.carriages.length - 1];
      if (mount) mount.turretId = item.id;
    } else if (item.category === 'order') {
      run.deckOrderIds.push(item.id);
    } else if (item.category === 'augment') {
      const target = run.carriages.reduce((best, cur) =>
        cur.augmentIds.length < best.augmentIds.length ? cur : best,
      );
      if (target) target.augmentIds.push(item.id);
    } else if (item.category === 'relic') {
      if (!run.relicIds.includes(item.id)) run.relicIds.push(item.id);
    }
  }

  private completeActiveNode(): void {
    const run = this.save.activeRun;
    if (!run || !this.activeNode) {
      this.navigate('map');
      return;
    }
    this.activeNode.visited = true;
    this.activeNode.available = false;
    run.nodesCleared += 1;
    run.score += 150;

    for (const n of run.mapNodes) {
      if (n.row === this.activeNode.row) {
        n.available = false;
      }
      if (this.activeNode.nextIds.includes(n.id)) {
        n.available = true;
      }
    }

    if (this.activeNode.type === 'boss') {
      const nextBiome = run.biomeIndex + 1;
      if (run.mode !== 'endless' && nextBiome >= BIOMES.length) {
        this.persist();
        this.navigate('run_victory');
        return;
      }
      run.biomeIndex = nextBiome;
      run.mapNodes = generateBiomeMap(run.seed, nextBiome);
      run.hullHp = Math.min(run.hullMaxHp, run.hullHp + Math.round(run.hullMaxHp * 0.35));
      run.water = run.maxWater;
      run.coal = run.maxCoal;
      this.showToast(`Entered ${BIOMES[nextBiome % BIOMES.length].name}!`);
    }

    this.activeNode = null;
    this.persist();
    this.navigate('map');
  }

  private beginCombatEncounter(node: MapNode): void {
    const run = this.save.activeRun;
    if (!run) return;
    this.combatPaused = false;
    this.selectedHandIdx = null;
    this.victoryDraft = null;
    this.combat = new CombatEngine(
      run,
      node,
      {
        onSfx: (id, vol, pan) => foleyAudio.play(id, vol, pan),
        onRadio: (id, urgent) => foleyAudio.playRadio(id, urgent),
        onHaptic: (st) => nativeBridge.haptic(st, this.save.settings.hapticsEnabled),
        onCoolingLoopTriggered: () => {
          this.save.stats.coolingLoopsBuilt += 1;
        },
        onOrderPlayed: () => {
          this.save.stats.ordersPlayed += 1;
        },
        onRamKill: () => {
          this.save.stats.ramKills += 1;
        },
        onCarriageReordered: () => {
          this.save.stats.carriagesReordered += 1;
        },
        onBoulderRam: () => {
          this.save.stats.bouldersRammed += 1;
        },
        onMortarDodged: () => {
          this.save.stats.mortarsDodged += 1;
        },
        onBossPodDestroyed: () => {
          this.save.stats.bossPodsDestroyed += 1;
        },
        onOverheatVent: () => {
          this.save.stats.overheatVents += 1;
        },
      },
      this.save.workshop,
    );
    this.navigate('combat');
  }

  private attachCombatCanvas(): void {
    const glCanvas = document.getElementById('combat-gl-canvas') as HTMLCanvasElement | null;
    const fxCanvas = document.getElementById('combat-fx-canvas') as HTMLCanvasElement | null;
    if (!glCanvas || !fxCanvas || !this.combat) return;

    this.renderer = new WebGLConvoyRenderer(glCanvas, fxCanvas);
    const rect = glCanvas.getBoundingClientRect();
    this.renderer.resize(rect.width || 412, rect.height || 800);
    void this.renderer.loadAssets();
    void nativeBridge.getThermalQualityTier().then((tier) => {
      this.renderer?.setThermalQualityCap(tier);
    });

    fxCanvas.onpointerdown = (ev) => {
      if (!this.combat || !this.renderer || this.combatPaused || this.combat.status !== 'active') return;
      const pt = this.renderer.screenToWorld(ev.clientX, ev.clientY);
      const snap = this.combat.getSnapshot();

      let hitCarIdx: number | null = null;
      for (let i = 0; i < snap.carriageCoords.length; i++) {
        const c = snap.carriageCoords[i];
        if (Math.abs(pt.x - c.x) < 42 && Math.abs(pt.y - c.y) < 30) {
          hitCarIdx = i;
          break;
        }
      }

      if (this.selectedHandIdx !== null) {
        const oid = this.combat.handOrderIds[this.selectedHandIdx];
        const def = oid ? ORDER_BY_ID[oid] : undefined;
        if (def) {
          this.combat.playOrder(this.selectedHandIdx, hitCarIdx ?? 0, pt.x, pt.y);
          this.selectedHandIdx = null;
          this.combat.tacticalSlowMo = false;
          this.updateCombatOverlayDom();
          return;
        }
      }

      // Drag Lead Locomotive horizontally to swerve across the 3 desert dune lanes!
      if (Math.abs(pt.x - snap.locoX) < 48 && Math.abs(pt.y - snap.locoY) < 44) {
        this.draggingLocoStartX = pt.x;
        fxCanvas.setPointerCapture(ev.pointerId);
        return;
      }

      if (hitCarIdx !== null) {
        this.draggingCarIndex = hitCarIdx;
        this.draggingHoverIndex = hitCarIdx;
        this.renderer.dragFromIndex = hitCarIdx;
        this.renderer.dragHoverIndex = hitCarIdx;
        this.combat.tacticalSlowMo = true;
        fxCanvas.setPointerCapture(ev.pointerId);
      } else {
        this.combat.setFocusTarget(pt.x, pt.y);
      }
    };

    fxCanvas.onpointermove = (ev) => {
      if (!this.combat || !this.renderer) return;
      const pt = this.renderer.screenToWorld(ev.clientX, ev.clientY);

      if (this.draggingLocoStartX !== null) {
        const nextLane: -1 | 0 | 1 = pt.x < 178 ? -1 : pt.x > 272 ? 1 : 0;
        if (nextLane !== this.combat.laneIndex) {
          this.combat.setLane(nextLane);
          this.updateCombatOverlayDom();
        }
        return;
      }

      if (this.draggingCarIndex === null) return;
      const coords = this.combat.carriageCoords;
      let nearest = this.draggingCarIndex;
      let bestDist = Infinity;
      for (let i = 0; i < coords.length; i++) {
        const d = Math.abs(pt.y - coords[i].y);
        if (d < bestDist) {
          bestDist = d;
          nearest = i;
        }
      }
      this.draggingHoverIndex = nearest;
      this.renderer.dragHoverIndex = nearest;
    };

    const finishDrag = () => {
      if (
        this.draggingCarIndex !== null &&
        this.draggingHoverIndex !== null &&
        this.combat &&
        this.draggingCarIndex !== this.draggingHoverIndex
      ) {
        this.combat.reorderCarriage(this.draggingCarIndex, this.draggingHoverIndex);
      }
      this.draggingCarIndex = null;
      this.draggingHoverIndex = null;
      this.draggingLocoStartX = null;
      if (this.combat) {
        this.combat.tacticalSlowMo = this.selectedHandIdx !== null;
      }
      if (this.renderer) {
        this.renderer.dragFromIndex = null;
        this.renderer.dragHoverIndex = null;
      }
    };
    fxCanvas.onpointerup = finishDrag;
    fxCanvas.onpointercancel = finishDrag;

    this.startCombatLoop();
  }

  private startCombatLoop(): void {
    this.stopCombatLoop();
    this.lastFrameTs = performance.now();
    this.fixedAccumulator = 0;
    this.lastCombatHudTick = 0;
    this.lastHudKey = '';
    this.lastTacticalKey = '';
    this.lastHandKey = '';
    this.lastSynHtml = '';

    const FIXED_DT = 1 / 60;

    const tick = (now: number) => {
      if (this.screen !== 'combat' || !this.combat || !this.save.activeRun) return;
      const frameMs = Math.max(1, now - this.lastFrameTs);
      const frameDt = Math.min(0.064, frameMs / 1000);
      this.lastFrameTs = now;

      const prevStatus = this.combat.status;
      if (!this.combatPaused && this.combat.status === 'active') {
        // Fixed-Timestep Accumulator -> 100% deterministic physics across 60Hz, 90Hz & 120Hz Android screens!
        this.fixedAccumulator += frameDt;
        let substeps = 0;
        while (this.fixedAccumulator >= FIXED_DT && substeps < 4) {
          this.combat.step(FIXED_DT);
          this.fixedAccumulator -= FIXED_DT;
          substeps++;
          if (this.combat.status !== 'active') break;
        }
      }

      const snap = this.combat.getSnapshot();
      if (this.renderer) {
        this.renderer.recordFrameDuration(frameMs);
        const selDef =
          this.selectedHandIdx !== null
            ? ORDER_BY_ID[snap.handOrderIds[this.selectedHandIdx] ?? '']
            : undefined;
        this.renderer.selectedOrderCarriageTarget = selDef?.targetType === 'carriage';
        this.renderer.render(snap, this.save.activeRun, this.save.settings.theme);
      }

      // Auto-dismiss Boss Warning Blueprint Banner smoothly once timer ends
      if (snap.bossIntroTimer <= 0) {
        const bBanner = this.root.querySelector('.boss-warning-banner');
        if (bBanner) bBanner.remove();
      }

      if (now - this.lastCombatHudTick > 150) {
        this.lastCombatHudTick = now;
        this.updateCombatOverlayDom();
      }

      if (prevStatus === 'active' && snap.status !== 'active') {
        this.combat.tacticalSlowMo = false;
        this.selectedHandIdx = null;
        if (snap.status === 'victory' && !this.save.activeRun.isTestRig) {
          this.victoryDraft = generatePostCombatDraft(
            this.save.activeRun,
            this.activeNode?.seedOffset ?? 77,
            snap.isBossFight,
            this.activeNode?.type === 'elite',
          );
        }
        if (!this.save.activeRun.isTestRig) this.persist();
        this.render();
        this.attachCombatCanvas();
        return;
      }

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  private stopCombatLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private updateCombatOverlayDom(): void {
    if (!this.combat || !this.save.activeRun) return;
    const snap = this.combat.getSnapshot();
    const hudTop = this.root.querySelector('.combat-hud-top');
    const handDock = this.root.querySelector('.combat-hand-dock');
    if (!hudTop || !handDock) return;

    const hudKey = [
      Math.round(snap.hullHp),
      Math.round(snap.steam),
      Math.round(snap.water),
      snap.waveIndex,
      this.save.activeRun.tradeBrass,
      snap.stance,
      snap.speedMultiplier,
      snap.bossPhase,
      Math.round(snap.overheatProgress * 10),
      Math.ceil(snap.slipstreamTimer),
      snap.tacticalSlowMo ? 1 : 0,
      snap.synergy.coolingLoopCount,
      snap.lowCoalWarning ? 1 : 0,
      Math.ceil(snap.activeBuffs.sandBrakeTimer),
      Math.ceil(snap.activeBuffs.dustScreenTimer),
      Math.ceil(snap.activeBuffs.ramSurgeTimer),
      Math.ceil(snap.activeBuffs.overpressureTimer),
    ].join('|');

    const tacticalKey = `${snap.laneIndex}|${Math.floor(snap.ultimateCharge)}|${snap.ultimateCharge >= 100 ? 1 : 0}`;

    const affordMask = snap.handOrderIds
      .map((oid) => {
        const d = ORDER_BY_ID[oid];
        return d && snap.steam >= d.steamCost && snap.water >= d.waterCost ? '1' : '0';
      })
      .join('');
    const handKey = `${snap.handOrderIds.join(',')}|${affordMask}|${this.selectedHandIdx ?? -1}`;

    if (
      hudKey === this.lastHudKey &&
      tacticalKey === this.lastTacticalKey &&
      handKey === this.lastHandKey
    ) {
      return;
    }

    if (hudKey !== this.lastHudKey) {
      this.lastHudKey = hudKey;
      // Zero-GC direct in-place updates for top pills & 3 sight-tube gauges (no full shell HTML re-parse!)
      const waveEl = hudTop.querySelector('.combat-wave-pill');
      const brassEl = hudTop.querySelector('.combat-brass-pill');
      const stanceEl = hudTop.querySelector('.combat-stance-btn');
      const speedEl = hudTop.querySelector('.combat-speed-btn');
      const biomeShort: Record<string, string> = {
        salt_flats: 'Salt Flats',
        red_canyon: 'Red Canyon',
        obsidian_ridge: 'Obsidian Ridge',
        citadel_oasis: 'Citadel Oasis',
      };
      const curBiome = BIOMES[this.save.activeRun.biomeIndex % BIOMES.length];
      if (waveEl) {
        waveEl.textContent = snap.isBossFight
          ? `BOSS P${snap.bossPhase}`
          : `${biomeShort[curBiome.id] ?? curBiome.name} · W${snap.waveIndex}/${snap.totalWaves}`;
      }
      if (brassEl) brassEl.textContent = `${this.save.activeRun.tradeBrass} B`;
      if (stanceEl) {
        stanceEl.textContent =
          snap.stance === 'broadside' ? 'SIDE' : snap.stance === 'wedge' ? 'WEDGE' : 'TIGHT';
      }
      if (speedEl) speedEl.textContent = `${snap.speedMultiplier}×`;

      const tubes = hudTop.querySelectorAll('.sight-tube');
      const gaugeVals: [number, number, string][] = [
        [snap.hullHp, snap.hullMaxHp, `${Math.round(snap.hullHp)}/${Math.round(snap.hullMaxHp)}`],
        [snap.steam, snap.maxSteam, `${Math.round(snap.steam)}`],
        [snap.water, snap.maxWater, `${Math.round(snap.water)}`],
      ];
      for (let gi = 0; gi < Math.min(3, tubes.length); gi++) {
        const [val, max, txt] = gaugeVals[gi];
        const pct = Math.max(0, Math.min(100, (val / Math.max(1, max)) * 100));
        const valSpan = tubes[gi].querySelector('.sight-tube-header span:last-child');
        const fillEl = tubes[gi].querySelector('.sight-tube-fill') as HTMLElement | null;
        if (valSpan) valSpan.textContent = txt;
        if (fillEl) fillEl.style.width = `${pct.toFixed(1)}%`;
      }

      const synBar = hudTop.querySelector('.combat-synergy-bar');
      if (synBar) {
        const chips: string[] = [];
        if (this.save.activeRun.isTestRig) chips.push(`<span class="synergy-chip" style="border-color:#4de8de;color:#c2fffc">CODEX TEST RIG</span>`);
        if (snap.tacticalSlowMo) chips.push(`<span class="synergy-chip" style="border-color:#ffe07a;color:#fff6cc">0.25× SLOW-MO AIM</span>`);
        if (snap.overheatProgress > 0.25) chips.push(`<span class="synergy-chip warn">VENTING ${Math.round(snap.overheatProgress * 100)}%</span>`);
        if (snap.slipstreamTimer > 0) chips.push(`<span class="synergy-chip loop">TAILWIND ${snap.slipstreamTimer.toFixed(0)}s</span>`);
        if (snap.synergy.coolingLoopCount > 0) chips.push(`<span class="synergy-chip loop">${snap.synergy.coolingLoopCount} Loop</span>`);
        if (snap.lowCoalWarning) chips.push(`<span class="synergy-chip warn">LOW COAL</span>`);
        if (snap.activeBuffs.sandBrakeTimer > 0) chips.push(`<span class="synergy-chip">ANCHOR ${snap.activeBuffs.sandBrakeTimer.toFixed(0)}s</span>`);
        if (snap.activeBuffs.dustScreenTimer > 0) chips.push(`<span class="synergy-chip">DUST ${snap.activeBuffs.dustScreenTimer.toFixed(0)}s</span>`);
        if (snap.activeBuffs.ramSurgeTimer > 0) chips.push(`<span class="synergy-chip">RAM ${snap.activeBuffs.ramSurgeTimer.toFixed(0)}s</span>`);
        if (snap.activeBuffs.overpressureTimer > 0) chips.push(`<span class="synergy-chip">OVERDRIVE ${snap.activeBuffs.overpressureTimer.toFixed(0)}s</span>`);
        const synHtml = chips.join('');
        if (synHtml !== this.lastSynHtml) {
          this.lastSynHtml = synHtml;
          synBar.innerHTML = synHtml;
        }
      }
    }
    if (tacticalKey !== this.lastTacticalKey) {
      this.lastTacticalKey = tacticalKey;
      const leftBtn = handDock.querySelector('.steer-left-btn') as HTMLButtonElement | null;
      const rightBtn = handDock.querySelector('.steer-right-btn') as HTMLButtonElement | null;
      const ultBtn = handDock.querySelector('.ultimate-lever-btn') as HTMLButtonElement | null;
      const ultFill = handDock.querySelector('.ultimate-lever-fill') as HTMLElement | null;
      const ultLabel = handDock.querySelector('.ultimate-lever-label') as HTMLElement | null;
      const ultReady = snap.ultimateCharge >= 100;
      if (leftBtn) leftBtn.disabled = snap.laneIndex <= -1;
      if (rightBtn) rightBtn.disabled = snap.laneIndex >= 1;
      if (ultBtn) {
        ultBtn.disabled = !ultReady;
        ultBtn.classList.toggle('ready', ultReady);
      }
      if (ultFill) ultFill.style.width = `${Math.min(100, Math.round(snap.ultimateCharge))}%`;
      if (ultLabel) {
        ultLabel.textContent = ultReady
          ? `PULL: ${snap.ultimateName}!`
          : `${snap.ultimateName} ${Math.floor(snap.ultimateCharge)}%`;
      }
    }
    if (handKey !== this.lastHandKey) {
      this.lastHandKey = handKey;
      const temp = document.createElement('div');
      temp.innerHTML = renderCombatShell(
        this.save.activeRun,
        snap,
        this.selectedHandIdx,
        this.combatPaused,
        this.victoryDraft,
      );
      for (const sel of ['.combat-armed-slot', '.combat-cards-wrap']) {
        const cur = handDock.querySelector(sel);
        const nxt = temp.querySelector(sel);
        if (cur && nxt) cur.innerHTML = nxt.innerHTML;
      }
    }
  }

  private render(): void {
    let body = '';
    const run = this.save.activeRun;

    switch (this.screen) {
      case 'splash_game':
        body = renderGameSplash();
        break;
      case 'splash_f7':
        body = renderF7Splash();
        break;
      case 'cinematic_intro':
        body = renderCinematicIntro(this.ui.cinematicScene, this.save.settings.sfxEnabled);
        break;
      case 'onboarding':
        body = renderOnboarding(this.ui.onboardingSlide);
        break;
      case 'hub':
        body = renderHub(this.save, this.ui);
        break;
      case 'drydock':
        body = renderDrydock(this.save, this.ui.removeAdsPrice);
        break;
      case 'compendium':
        body = renderCompendium(this.save, this.ui);
        break;
      case 'daily':
        body = renderDailyRewards(this.save);
        break;
      case 'achievements':
        body = renderAchievements(this.save, this.ui);
        break;
      case 'settings':
        body = renderSettings(this.save, this.ui);
        break;
      case 'about':
        body = renderAbout(this.save);
        break;
      case 'map':
        body = run
          ? renderExpeditionMap(run, this.mapSwapIndex)
          : renderHub(this.save, this.ui);
        break;
      case 'combat':
        body =
          run && this.combat
            ? renderCombatShell(
                run,
                this.combat.getSnapshot(),
                this.selectedHandIdx,
                this.combatPaused,
                this.victoryDraft,
              )
            : renderHub(this.save, this.ui);
        break;
      case 'bazaar':
        body =
          run && this.activeNode && this.bazaarStock
            ? renderBazaar(
                run,
                this.activeNode,
                this.bazaarStock,
                getMaxCarriagesForRun(this.save, run.locomotiveId),
              )
            : renderHub(this.save, this.ui);
        break;
      case 'salvage':
        body = renderSalvageYard(this.salvageChoices);
        break;
      case 'sandstorm':
        body = this.sandstormEvent
          ? renderSandstormHazard(this.sandstormEvent)
          : renderHub(this.save, this.ui);
        break;
      case 'run_victory':
        body = run ? renderRunVictoryScreen(run) : renderHub(this.save, this.ui);
        break;
    }

    const showWebAdPreview =
      !nativeBridge.isAndroidNative() &&
      !this.save.removeAdsOwned &&
      ['hub', 'drydock', 'compendium', 'daily', 'achievements', 'settings', 'about', 'map'].includes(
        this.screen,
      );

    this.root.innerHTML = `<div class="phone-shell">
      ${body}
      ${showWebAdPreview ? `<div class="safe-ad-spacer">AdMob Safe-Area Banner Slot</div>` : ''}
    </div>`;
    this.mountToastOnly();

    // Auto-scroll Expedition Map parchment smoothly to the currently available row!
    if (this.screen === 'map') {
      const box = document.getElementById('map-scroll-box');
      const avail = box?.querySelector('.map-pin.available') as HTMLElement | null;
      if (box && avail) {
        box.scrollTop = Math.max(0, avail.offsetTop - box.clientHeight * 0.62);
      }
    }
  }
}

const mount = document.getElementById('app');
if (mount) {
  new DuneCaravanApp(mount);
}
