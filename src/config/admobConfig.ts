/**
 * Centralized AdMob & Google Play Billing configuration for Dune Caravan: Sandship Convoy.
 * Policy-compliant defaults: Official Google Test Ad Unit IDs are enabled until
 * USE_PRODUCTION_ADS is flipped to true before Google Play production submission.
 */
export const ADMOB_CONFIG = {
  /** Flip to true only with live F7 Developer AdMob IDs before Play Store production rollout. */
  USE_PRODUCTION_ADS: false,

  /** Official Google Play Billing SKU for permanent Remove Ads ($4.99 non-consumable). */
  REMOVE_ADS_SKU: 'com.f7developer.dunecaravan.remove_ads',
  REMOVE_ADS_FALLBACK_PRICE: 'USD 4.99',

  /** Google Play package identifier */
  PACKAGE_ID: 'com.f7developer.dunecaravan',
  APP_VERSION: '3.1.0',
  APP_VERSION_CODE: 4,

  /** Policy-safe natural-break interstitial pacing */
  INTERSTITIAL_COOLDOWN_MS: 180_000, // Minimum 3 minutes between interstitials
  INTERSTITIAL_MIN_RUNS_BEFORE_SHOW: 1, // Never interrupt the player's very first run

  /** Official Google AdMob Test Unit IDs (Android) */
  TEST_IDS: {
    APP_ID: 'ca-app-pub-3940256099942544~3347511713',
    BANNER: 'ca-app-pub-3940256099942544/6300978111',
    INTERSTITIAL: 'ca-app-pub-3940256099942544/1033173712',
    REWARDED: 'ca-app-pub-3940256099942544/5224354917',
  },

  /** Replace with live F7 Developer AdMob Unit IDs before enabling USE_PRODUCTION_ADS */
  PRODUCTION_IDS: {
    APP_ID: 'ca-app-pub-3940256099942544~3347511713',
    BANNER: 'ca-app-pub-3940256099942544/6300978111',
    INTERSTITIAL: 'ca-app-pub-3940256099942544/1033173712',
    REWARDED: 'ca-app-pub-3940256099942544/5224354917',
  },
} as const;

export type RewardedPlacement =
  | 'offline_2x'
  | 'daily_2x'
  | 'emergency_hull_patch'
  | 'extra_bazaar_blueprints';

export function getActiveAdUnitIds() {
  return ADMOB_CONFIG.USE_PRODUCTION_ADS
    ? ADMOB_CONFIG.PRODUCTION_IDS
    : ADMOB_CONFIG.TEST_IDS;
}
