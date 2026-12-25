import { Capacitor, registerPlugin } from '@capacitor/core';
import {
  ADMOB_CONFIG,
  getActiveAdUnitIds,
  type RewardedPlacement,
} from '../config/admobConfig';

export interface SafeInsets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

interface DuneCaravanNativePlugin {
  initAds(opts: {
    bannerId: string;
    interstitialId: string;
    rewardedId: string;
    removeAdsOwned: boolean;
  }): Promise<{ initialized: boolean }>;
  setBannerVisible(opts: { visible: boolean }): Promise<{ heightDp: number }>;
  showInterstitial(): Promise<{ shown: boolean }>;
  showRewarded(opts: { placement: string }): Promise<{ rewarded: boolean }>;
  queryRemoveAds(): Promise<{ owned: boolean; priceText: string }>;
  purchaseRemoveAds(opts: { sku: string }): Promise<{ owned: boolean; cancelled?: boolean }>;
  restorePurchases(opts: { sku: string }): Promise<{ owned: boolean }>;
  requestInAppReview(): Promise<{ launched: boolean }>;
  shareText(opts: { title: string; text: string }): Promise<{ shared: boolean }>;
  haptic(opts: { style: 'light' | 'medium' | 'heavy' }): Promise<void>;
  getSafeInsets(): Promise<SafeInsets>;
  saveNativeBackup(opts: { key: string; value: string }): Promise<void>;
  loadNativeBackup(opts: { key: string }): Promise<{ value: string | null }>;
}

const NativePlugin = registerPlugin<DuneCaravanNativePlugin>('DuneCaravanNative');

class NativeBridge {
  private readonly isNative = Capacitor.isNativePlatform();
  private cachedPrice: string = ADMOB_CONFIG.REMOVE_ADS_FALLBACK_PRICE;
  private bannerHeightPx = 0;

  isAndroidNative(): boolean {
    return this.isNative;
  }

  getRemoveAdsPrice(): string {
    return this.cachedPrice;
  }

  getBannerHeightPx(): number {
    return this.bannerHeightPx;
  }

  async initialize(removeAdsOwned: boolean): Promise<{
    insets: SafeInsets;
    owned: boolean;
    priceText: string;
  }> {
    const ids = getActiveAdUnitIds();
    if (!this.isNative) {
      return {
        insets: { top: 0, bottom: 0, left: 0, right: 0 },
        owned: removeAdsOwned,
        priceText: ADMOB_CONFIG.REMOVE_ADS_FALLBACK_PRICE,
      };
    }

    try {
      const [insets, billing] = await Promise.all([
        NativePlugin.getSafeInsets().catch(() => ({
          top: 0,
          bottom: 0,
          left: 0,
          right: 0,
        })),
        NativePlugin.queryRemoveAds().catch(() => ({
          owned: removeAdsOwned,
          priceText: ADMOB_CONFIG.REMOVE_ADS_FALLBACK_PRICE,
        })),
      ]);
      const finalOwned = removeAdsOwned || billing.owned;
      this.cachedPrice = billing.priceText || ADMOB_CONFIG.REMOVE_ADS_FALLBACK_PRICE;

      await NativePlugin.initAds({
        bannerId: ids.BANNER,
        interstitialId: ids.INTERSTITIAL,
        rewardedId: ids.REWARDED,
        removeAdsOwned: finalOwned,
      }).catch(() => {});

      return { insets, owned: finalOwned, priceText: this.cachedPrice };
    } catch {
      return {
        insets: { top: 0, bottom: 0, left: 0, right: 0 },
        owned: removeAdsOwned,
        priceText: this.cachedPrice,
      };
    }
  }

  async setBannerVisible(visible: boolean, removeAdsOwned: boolean): Promise<number> {
    const shouldShow = visible && !removeAdsOwned;
    if (!this.isNative) {
      this.bannerHeightPx = shouldShow ? 52 : 0;
      document.documentElement.style.setProperty(
        '--ad-banner-h',
        `${this.bannerHeightPx}px`,
      );
      return this.bannerHeightPx;
    }
    try {
      const res = await NativePlugin.setBannerVisible({ visible: shouldShow });
      this.bannerHeightPx = shouldShow ? Math.max(50, res.heightDp) : 0;
      document.documentElement.style.setProperty(
        '--ad-banner-h',
        `${this.bannerHeightPx}px`,
      );
      return this.bannerHeightPx;
    } catch {
      return 0;
    }
  }

  async maybeShowInterstitial(
    removeAdsOwned: boolean,
    lastShownTs: number,
    runsStarted: number,
  ): Promise<boolean> {
    if (removeAdsOwned) return false;
    if (runsStarted <= ADMOB_CONFIG.INTERSTITIAL_MIN_RUNS_BEFORE_SHOW) return false;
    if (Date.now() - lastShownTs < ADMOB_CONFIG.INTERSTITIAL_COOLDOWN_MS) return false;
    if (!this.isNative) return false;
    try {
      const res = await NativePlugin.showInterstitial();
      return res.shown;
    } catch {
      return false;
    }
  }

  /**
   * 100% opt-in Rewarded Ad. Preserved even when Remove Ads IAP is owned.
   */
  async showRewarded(placement: RewardedPlacement): Promise<boolean> {
    if (!this.isNative) {
      // Smooth local preview simulation (short 800ms reward confirmation in web test mode)
      await new Promise((r) => setTimeout(r, 650));
      return true;
    }
    try {
      const res = await NativePlugin.showRewarded({ placement });
      return res.rewarded;
    } catch {
      return false;
    }
  }

  async purchaseRemoveAds(): Promise<{ owned: boolean; cancelled?: boolean }> {
    if (!this.isNative) {
      return { owned: true };
    }
    try {
      return await NativePlugin.purchaseRemoveAds({
        sku: ADMOB_CONFIG.REMOVE_ADS_SKU,
      });
    } catch {
      return { owned: false };
    }
  }

  async restorePurchases(): Promise<boolean> {
    if (!this.isNative) return false;
    try {
      const res = await NativePlugin.restorePurchases({
        sku: ADMOB_CONFIG.REMOVE_ADS_SKU,
      });
      return res.owned;
    } catch {
      return false;
    }
  }

  async requestRateApp(): Promise<boolean> {
    if (this.isNative) {
      try {
        const res = await NativePlugin.requestInAppReview();
        return res.launched;
      } catch {
        return false;
      }
    }
    return true;
  }

  async shareExpedition(title: string, text: string): Promise<boolean> {
    if (this.isNative) {
      try {
        const res = await NativePlugin.shareText({ title, text });
        return res.shared;
      } catch {
        return false;
      }
    }
    if (navigator.share) {
      try {
        await navigator.share({ title, text });
        return true;
      } catch {
        return false;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }

  haptic(style: 'light' | 'medium' | 'heavy', enabled: boolean): void {
    if (!enabled) return;
    if (this.isNative) {
      void NativePlugin.haptic({ style }).catch(() => {});
    } else if (navigator.vibrate) {
      navigator.vibrate(style === 'heavy' ? 32 : style === 'medium' ? 16 : 8);
    }
  }

  async backupSaveToNative(serialized: string): Promise<void> {
    if (!this.isNative) return;
    await NativePlugin.saveNativeBackup({
      key: 'dune_caravan_save_v1',
      value: serialized,
    }).catch(() => {});
  }

  async loadSaveFromNative(): Promise<string | null> {
    if (!this.isNative) return null;
    try {
      const res = await NativePlugin.loadNativeBackup({
        key: 'dune_caravan_save_v1',
      });
      return res.value ?? null;
    } catch {
      return null;
    }
  }
}

export const nativeBridge = new NativeBridge();
