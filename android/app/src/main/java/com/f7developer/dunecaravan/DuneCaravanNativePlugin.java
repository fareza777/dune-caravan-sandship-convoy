package com.f7developer.dunecaravan;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.util.DisplayMetrics;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;

import androidx.annotation.NonNull;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;
import com.google.android.play.core.review.ReviewInfo;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;

import java.util.Collections;
import java.util.List;

/**
 * Unified Native Android Bridge for Dune Caravan: Sandship Convoy.
 * Implements Google AdMob (Safe-Area Adaptive Banner, Interstitial, Rewarded),
 * Google Play Billing v7 (Remove Ads $4.99 + Restore Purchases),
 * Google Play In-App Review, Android Share Sheet, Haptics, Safe-Area Insets,
 * and Crash-Safe SharedPreferences Backup.
 */
@CapacitorPlugin(name = "DuneCaravanNative")
public class DuneCaravanNativePlugin extends Plugin implements PurchasesUpdatedListener {
    private static final String PREFS_NAME = "dune_caravan_native_prefs";
    private static final String PREF_REMOVE_ADS = "remove_ads_owned";

    private boolean adsInitialized = false;
    private boolean removeAdsOwned = false;
    private String bannerUnitId = AdMobConfig.getBannerId();
    private String interstitialUnitId = AdMobConfig.getInterstitialId();
    private String rewardedUnitId = AdMobConfig.getRewardedId();

    private FrameLayout bannerContainer;
    private AdView bannerAdView;
    private InterstitialAd interstitialAd;
    private RewardedAd rewardedAd;
    private int cachedBannerHeightDp = 52;

    private BillingClient billingClient;
    private ProductDetails removeAdsProduct;
    private PluginCall pendingPurchaseCall;

    private int insetTopPx = 0;
    private int insetBottomPx = 0;
    private int insetLeftPx = 0;
    private int insetRightPx = 0;

    @Override
    public void load() {
        super.load();
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        removeAdsOwned = prefs.getBoolean(PREF_REMOVE_ADS, false);
        installInsetsTracker();
        initBillingClient();
    }

    private void installInsetsTracker() {
        Activity act = getActivity();
        if (act == null) return;
        act.runOnUiThread(() -> {
            View root = act.findViewById(android.R.id.content);
            if (root == null) return;
            ViewCompat.setOnApplyWindowInsetsListener(root, (v, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                insetTopPx = bars.top;
                insetBottomPx = bars.bottom;
                insetLeftPx = bars.left;
                insetRightPx = bars.right;
                updateBannerMargins();
                return windowInsets;
            });
            ViewCompat.requestApplyInsets(root);
        });
    }

    private void updateBannerMargins() {
        if (bannerContainer == null) return;
        ViewGroup.LayoutParams lp = bannerContainer.getLayoutParams();
        if (lp instanceof FrameLayout.LayoutParams) {
            FrameLayout.LayoutParams flp = (FrameLayout.LayoutParams) lp;
            // Strictly clears Android system navigation bar so banner never overlaps OS controls!
            flp.bottomMargin = insetBottomPx;
            bannerContainer.setLayoutParams(flp);
        }
    }

    private void initBillingClient() {
        billingClient = BillingClient.newBuilder(getContext())
            .setListener(this)
            .enablePendingPurchases(
                com.android.billingclient.api.PendingPurchasesParams.newBuilder()
                    .enableOneTimeProducts()
                    .build()
            )
            .build();

        billingClient.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(@NonNull BillingResult result) {
                if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    queryRemoveAdsDetails(null);
                    syncExistingPurchases(null);
                }
            }

            @Override
            public void onBillingServiceDisconnected() {
                // Will reconnect automatically on next query/purchase
            }
        });
    }

    private void queryRemoveAdsDetails(Runnable onDone) {
        if (billingClient == null || !billingClient.isReady()) {
            if (onDone != null) onDone.run();
            return;
        }
        QueryProductDetailsParams.Product prod = QueryProductDetailsParams.Product.newBuilder()
            .setProductId(AdMobConfig.REMOVE_ADS_SKU)
            .setProductType(BillingClient.ProductType.INAPP)
            .build();
        QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
            .setProductList(Collections.singletonList(prod))
            .build();
        billingClient.queryProductDetailsAsync(params, (billingResult, list) -> {
            if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK && list != null && !list.isEmpty()) {
                removeAdsProduct = list.get(0);
            }
            if (onDone != null) onDone.run();
        });
    }

    private void syncExistingPurchases(PluginCall optionalCall) {
        if (billingClient == null || !billingClient.isReady()) {
            if (optionalCall != null) {
                JSObject ret = new JSObject();
                ret.put("owned", removeAdsOwned);
                optionalCall.resolve(ret);
            }
            return;
        }
        QueryPurchasesParams params = QueryPurchasesParams.newBuilder()
            .setProductType(BillingClient.ProductType.INAPP)
            .build();
        billingClient.queryPurchasesAsync(params, (billingResult, purchases) -> {
            if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK && purchases != null) {
                for (Purchase p : purchases) {
                    if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED
                        && p.getProducts().contains(AdMobConfig.REMOVE_ADS_SKU)) {
                        markRemoveAdsOwned();
                        acknowledgeIfNeeded(p);
                    }
                }
            }
            if (optionalCall != null) {
                JSObject ret = new JSObject();
                ret.put("owned", removeAdsOwned);
                optionalCall.resolve(ret);
            }
        });
    }

    private void markRemoveAdsOwned() {
        removeAdsOwned = true;
        getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(PREF_REMOVE_ADS, true)
            .apply();
        destroyBanner();
        interstitialAd = null;
    }

    private void acknowledgeIfNeeded(Purchase purchase) {
        if (purchase.isAcknowledged() || billingClient == null) return;
        AcknowledgePurchaseParams params = AcknowledgePurchaseParams.newBuilder()
            .setPurchaseToken(purchase.getPurchaseToken())
            .build();
        billingClient.acknowledgePurchase(params, r -> {});
    }

    @Override
    public void onPurchasesUpdated(@NonNull BillingResult billingResult, List<Purchase> purchases) {
        int code = billingResult.getResponseCode();
        if (code == BillingClient.BillingResponseCode.OK && purchases != null) {
            for (Purchase p : purchases) {
                if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED
                    && p.getProducts().contains(AdMobConfig.REMOVE_ADS_SKU)) {
                    markRemoveAdsOwned();
                    acknowledgeIfNeeded(p);
                }
            }
            if (pendingPurchaseCall != null) {
                JSObject ret = new JSObject();
                ret.put("owned", removeAdsOwned);
                pendingPurchaseCall.resolve(ret);
                pendingPurchaseCall = null;
            }
        } else if (pendingPurchaseCall != null) {
            JSObject ret = new JSObject();
            ret.put("owned", removeAdsOwned);
            ret.put("cancelled", code == BillingClient.BillingResponseCode.USER_CANCELED);
            pendingPurchaseCall.resolve(ret);
            pendingPurchaseCall = null;
        }
    }

    @PluginMethod
    public void initAds(PluginCall call) {
        bannerUnitId = call.getString("bannerId", AdMobConfig.getBannerId());
        interstitialUnitId = call.getString("interstitialId", AdMobConfig.getInterstitialId());
        rewardedUnitId = call.getString("rewardedId", AdMobConfig.getRewardedId());
        if (call.getBoolean("removeAdsOwned", false)) {
            markRemoveAdsOwned();
        }

        Activity act = getActivity();
        if (act == null) {
            JSObject ret = new JSObject();
            ret.put("initialized", false);
            call.resolve(ret);
            return;
        }

        act.runOnUiThread(() -> {
            if (!adsInitialized) {
                MobileAds.initialize(act, status -> {
                    adsInitialized = true;
                    if (!removeAdsOwned) {
                        preloadInterstitial();
                    }
                    preloadRewarded();
                });
            }
            JSObject ret = new JSObject();
            ret.put("initialized", true);
            call.resolve(ret);
        });
    }

    private AdSize getAdaptiveBannerSize(Activity act) {
        DisplayMetrics dm = act.getResources().getDisplayMetrics();
        int widthDp = Math.max(320, (int) (dm.widthPixels / dm.density));
        return AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(act, widthDp);
    }

    @PluginMethod
    public void setBannerVisible(PluginCall call) {
        boolean visible = call.getBoolean("visible", false) && !removeAdsOwned;
        Activity act = getActivity();
        if (act == null) {
            JSObject ret = new JSObject();
            ret.put("heightDp", 0);
            call.resolve(ret);
            return;
        }

        act.runOnUiThread(() -> {
            if (!visible) {
                if (bannerContainer != null) {
                    bannerContainer.setVisibility(View.GONE);
                }
                JSObject ret = new JSObject();
                ret.put("heightDp", 0);
                call.resolve(ret);
                return;
            }

            if (bannerContainer == null) {
                ViewGroup root = act.findViewById(android.R.id.content);
                bannerContainer = new FrameLayout(act);
                FrameLayout.LayoutParams flp = new FrameLayout.LayoutParams(
                    FrameLayout.LayoutParams.MATCH_PARENT,
                    FrameLayout.LayoutParams.WRAP_CONTENT,
                    Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL
                );
                flp.bottomMargin = insetBottomPx;
                bannerContainer.setLayoutParams(flp);

                AdSize adSize = getAdaptiveBannerSize(act);
                cachedBannerHeightDp = Math.max(50, adSize.getHeight());

                bannerAdView = new AdView(act);
                bannerAdView.setAdUnitId(bannerUnitId);
                bannerAdView.setAdSize(adSize);
                bannerContainer.addView(bannerAdView);
                root.addView(bannerContainer);
                bannerAdView.loadAd(new AdRequest.Builder().build());
            }

            updateBannerMargins();
            bannerContainer.setVisibility(View.VISIBLE);
            JSObject ret = new JSObject();
            ret.put("heightDp", cachedBannerHeightDp);
            call.resolve(ret);
        });
    }

    private void destroyBanner() {
        Activity act = getActivity();
        if (act == null) return;
        act.runOnUiThread(() -> {
            if (bannerAdView != null) {
                bannerAdView.destroy();
                bannerAdView = null;
            }
            if (bannerContainer != null) {
                ViewGroup parent = (ViewGroup) bannerContainer.getParent();
                if (parent != null) parent.removeView(bannerContainer);
                bannerContainer = null;
            }
        });
    }

    private void preloadInterstitial() {
        if (removeAdsOwned || getActivity() == null) return;
        getActivity().runOnUiThread(() ->
            InterstitialAd.load(
                getContext(),
                interstitialUnitId,
                new AdRequest.Builder().build(),
                new InterstitialAdLoadCallback() {
                    @Override
                    public void onAdLoaded(@NonNull InterstitialAd ad) {
                        interstitialAd = ad;
                    }

                    @Override
                    public void onAdFailedToLoad(@NonNull LoadAdError error) {
                        interstitialAd = null;
                    }
                }
            )
        );
    }

    @PluginMethod
    public void showInterstitial(PluginCall call) {
        if (removeAdsOwned || interstitialAd == null || getActivity() == null) {
            if (!removeAdsOwned) preloadInterstitial();
            JSObject ret = new JSObject();
            ret.put("shown", false);
            call.resolve(ret);
            return;
        }
        Activity act = getActivity();
        act.runOnUiThread(() -> {
            InterstitialAd ad = interstitialAd;
            interstitialAd = null;
            ad.setFullScreenContentCallback(new FullScreenContentCallback() {
                @Override
                public void onAdDismissedFullScreenContent() {
                    preloadInterstitial();
                    JSObject ret = new JSObject();
                    ret.put("shown", true);
                    call.resolve(ret);
                }

                @Override
                public void onAdFailedToShowFullScreenContent(@NonNull AdError err) {
                    preloadInterstitial();
                    JSObject ret = new JSObject();
                    ret.put("shown", false);
                    call.resolve(ret);
                }
            });
            ad.show(act);
        });
    }

    private void preloadRewarded() {
        if (getActivity() == null) return;
        getActivity().runOnUiThread(() ->
            RewardedAd.load(
                getContext(),
                rewardedUnitId,
                new AdRequest.Builder().build(),
                new RewardedAdLoadCallback() {
                    @Override
                    public void onAdLoaded(@NonNull RewardedAd ad) {
                        rewardedAd = ad;
                    }

                    @Override
                    public void onAdFailedToLoad(@NonNull LoadAdError error) {
                        rewardedAd = null;
                    }
                }
            )
        );
    }

    @PluginMethod
    public void showRewarded(PluginCall call) {
        Activity act = getActivity();
        if (act == null || rewardedAd == null) {
            preloadRewarded();
            JSObject ret = new JSObject();
            ret.put("rewarded", false);
            call.resolve(ret);
            return;
        }
        act.runOnUiThread(() -> {
            RewardedAd ad = rewardedAd;
            rewardedAd = null;
            final boolean[] earned = {false};
            ad.setFullScreenContentCallback(new FullScreenContentCallback() {
                @Override
                public void onAdDismissedFullScreenContent() {
                    preloadRewarded();
                    JSObject ret = new JSObject();
                    ret.put("rewarded", earned[0]);
                    call.resolve(ret);
                }

                @Override
                public void onAdFailedToShowFullScreenContent(@NonNull AdError adError) {
                    preloadRewarded();
                    JSObject ret = new JSObject();
                    ret.put("rewarded", false);
                    call.resolve(ret);
                }
            });
            ad.show(act, rewardItem -> earned[0] = true);
        });
    }

    @PluginMethod
    public void queryRemoveAds(PluginCall call) {
        String price = AdMobConfig.REMOVE_ADS_FALLBACK_PRICE;
        if (removeAdsProduct != null && removeAdsProduct.getOneTimePurchaseOfferDetails() != null) {
            price = removeAdsProduct.getOneTimePurchaseOfferDetails().getFormattedPrice();
        }
        JSObject ret = new JSObject();
        ret.put("owned", removeAdsOwned);
        ret.put("priceText", price);
        call.resolve(ret);
    }

    @PluginMethod
    public void purchaseRemoveAds(PluginCall call) {
        Activity act = getActivity();
        if (removeAdsOwned) {
            JSObject ret = new JSObject();
            ret.put("owned", true);
            call.resolve(ret);
            return;
        }
        if (act == null || billingClient == null || !billingClient.isReady()) {
            JSObject ret = new JSObject();
            ret.put("owned", false);
            call.resolve(ret);
            return;
        }
        Runnable launchFlow = () -> {
            if (removeAdsProduct == null) {
                JSObject ret = new JSObject();
                ret.put("owned", false);
                call.resolve(ret);
                return;
            }
            pendingPurchaseCall = call;
            BillingFlowParams.ProductDetailsParams pdp = BillingFlowParams.ProductDetailsParams.newBuilder()
                .setProductDetails(removeAdsProduct)
                .build();
            BillingFlowParams flowParams = BillingFlowParams.newBuilder()
                .setProductDetailsParamsList(Collections.singletonList(pdp))
                .build();
            billingClient.launchBillingFlow(act, flowParams);
        };
        if (removeAdsProduct == null) {
            queryRemoveAdsDetails(() -> act.runOnUiThread(launchFlow));
        } else {
            act.runOnUiThread(launchFlow);
        }
    }

    @PluginMethod
    public void restorePurchases(PluginCall call) {
        syncExistingPurchases(call);
    }

    @PluginMethod
    public void requestInAppReview(PluginCall call) {
        Activity act = getActivity();
        if (act == null) {
            JSObject ret = new JSObject();
            ret.put("launched", false);
            call.resolve(ret);
            return;
        }
        ReviewManager manager = ReviewManagerFactory.create(act);
        manager.requestReviewFlow().addOnCompleteListener(task -> {
            if (task.isSuccessful()) {
                ReviewInfo info = task.getResult();
                manager.launchReviewFlow(act, info).addOnCompleteListener(flowTask -> {
                    JSObject ret = new JSObject();
                    ret.put("launched", true);
                    call.resolve(ret);
                });
            } else {
                // Graceful fallback to Google Play Store listing
                try {
                    Intent intent = new Intent(
                        Intent.ACTION_VIEW,
                        Uri.parse("market://details?id=" + act.getPackageName())
                    );
                    act.startActivity(intent);
                } catch (Exception ignored) {
                    Intent web = new Intent(
                        Intent.ACTION_VIEW,
                        Uri.parse("https://play.google.com/store/apps/details?id=" + act.getPackageName())
                    );
                    act.startActivity(web);
                }
                JSObject ret = new JSObject();
                ret.put("launched", true);
                call.resolve(ret);
            }
        });
    }

    @PluginMethod
    public void shareText(PluginCall call) {
        Activity act = getActivity();
        if (act == null) {
            JSObject ret = new JSObject();
            ret.put("shared", false);
            call.resolve(ret);
            return;
        }
        String title = call.getString("title", "Dune Caravan: Sandship Convoy");
        String text = call.getString("text", "");
        Intent sendIntent = new Intent(Intent.ACTION_SEND);
        sendIntent.setType("text/plain");
        sendIntent.putExtra(Intent.EXTRA_SUBJECT, title);
        sendIntent.putExtra(Intent.EXTRA_TEXT, text);
        act.startActivity(Intent.createChooser(sendIntent, title));
        JSObject ret = new JSObject();
        ret.put("shared", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void haptic(PluginCall call) {
        String style = call.getString("style", "light");
        long ms = "heavy".equals(style) ? 34L : "medium".equals(style) ? 18L : 9L;
        int amp = "heavy".equals(style) ? 210 : "medium".equals(style) ? 140 : 80;
        try {
            Vibrator vibrator;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm = (VibratorManager) getContext().getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                vibrator = vm != null ? vm.getDefaultVibrator() : null;
            } else {
                vibrator = (Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
            }
            if (vibrator != null && vibrator.hasVibrator()) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator.vibrate(VibrationEffect.createOneShot(ms, amp));
                } else {
                    vibrator.vibrate(ms);
                }
            }
        } catch (Exception ignored) {}
        call.resolve();
    }

    @PluginMethod
    public void getSafeInsets(PluginCall call) {
        float density = Math.max(1f, getContext().getResources().getDisplayMetrics().density);
        JSObject ret = new JSObject();
        ret.put("top", Math.round(insetTopPx / density));
        ret.put("bottom", Math.round(insetBottomPx / density));
        ret.put("left", Math.round(insetLeftPx / density));
        ret.put("right", Math.round(insetRightPx / density));
        call.resolve(ret);
    }

    @PluginMethod
    public void saveNativeBackup(PluginCall call) {
        String key = call.getString("key", "dune_caravan_save_v1");
        String value = call.getString("value", "");
        getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(key, value)
            .apply();
        call.resolve();
    }

    @PluginMethod
    public void loadNativeBackup(PluginCall call) {
        String key = call.getString("key", "dune_caravan_save_v1");
        String value = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(key, null);
        JSObject ret = new JSObject();
        ret.put("value", value);
        call.resolve(ret);
    }

    /**
     * Reads real Android hardware thermal status (API 29+) so WebGL2 renderer can proactively
     * scale DPR (HIGH / BALANCED / ECO) to keep mid-range phones cool and locked at 60 FPS.
     */
    @PluginMethod
    public void getThermalQualityTier(PluginCall call) {
        String tier = "HIGH";
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    int st = pm.getCurrentThermalStatus();
                    if (st >= PowerManager.THERMAL_STATUS_SEVERE) {
                        tier = "ECO";
                    } else if (st >= PowerManager.THERMAL_STATUS_MODERATE) {
                        tier = "BALANCED";
                    }
                }
            }
        } catch (Exception ignored) {}
        JSObject ret = new JSObject();
        ret.put("tier", tier);
        call.resolve(ret);
    }

    /**
     * Persists a versioned Android Auto-Backup / Google Play Cloud Sync snapshot & Daily Seed record.
     */
    @PluginMethod
    public void syncCloudSnapshot(PluginCall call) {
        String snapshot = call.getString("snapshot", "");
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String existing = prefs.getString("cloud_snapshot_v3", null);
        if (snapshot != null && !snapshot.isEmpty()) {
            prefs.edit()
                .putString("cloud_snapshot_v3", snapshot)
                .putLong("cloud_snapshot_ts", System.currentTimeMillis())
                .apply();
        }
        JSObject ret = new JSObject();
        ret.put("synced", true);
        ret.put("previousSnapshot", existing);
        call.resolve(ret);
    }

    @PluginMethod
    public void submitDailyScore(PluginCall call) {
        int score = call.getInt("score", 0);
        String dateKey = call.getString("dateKey", "");
        SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        int prevBest = prefs.getInt("daily_best_" + dateKey, 0);
        if (score > prevBest) {
            prefs.edit().putInt("daily_best_" + dateKey, score).apply();
        }
        JSObject ret = new JSObject();
        ret.put("submitted", true);
        ret.put("bestScore", Math.max(score, prevBest));
        call.resolve(ret);
    }
}
