package com.f7developer.dunecaravan;

/**
 * Centralized native AdMob & Play Billing configuration.
 * Matches src/config/admobConfig.ts so Test/Production switches stay in one place.
 */
public final class AdMobConfig {
    private AdMobConfig() {}

    public static final boolean USE_PRODUCTION_ADS = false;
    public static final String REMOVE_ADS_SKU = "com.f7developer.dunecaravan.remove_ads";
    public static final String REMOVE_ADS_FALLBACK_PRICE = "USD 4.99";

    public static final String TEST_BANNER_ID = "ca-app-pub-3940256099942544/6300978111";
    public static final String TEST_INTERSTITIAL_ID = "ca-app-pub-3940256099942544/1033173712";
    public static final String TEST_REWARDED_ID = "ca-app-pub-3940256099942544/5224354917";

    // Replace with live F7 Developer AdMob Unit IDs before enabling USE_PRODUCTION_ADS
    public static final String PROD_BANNER_ID = TEST_BANNER_ID;
    public static final String PROD_INTERSTITIAL_ID = TEST_INTERSTITIAL_ID;
    public static final String PROD_REWARDED_ID = TEST_REWARDED_ID;

    public static String getBannerId() {
        return USE_PRODUCTION_ADS ? PROD_BANNER_ID : TEST_BANNER_ID;
    }

    public static String getInterstitialId() {
        return USE_PRODUCTION_ADS ? PROD_INTERSTITIAL_ID : TEST_INTERSTITIAL_ID;
    }

    public static String getRewardedId() {
        return USE_PRODUCTION_ADS ? PROD_REWARDED_ID : TEST_REWARDED_ID;
    }
}
