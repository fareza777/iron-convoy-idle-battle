package com.f7developer.ironconvoy;

import androidx.annotation.NonNull;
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
import java.util.Collections;
import java.util.List;

@CapacitorPlugin(name = "F7Billing")
public class F7BillingPlugin extends Plugin implements PurchasesUpdatedListener {
    private static final String REMOVE_ADS_SKU = "remove_ads";
    private BillingClient billingClient;
    private PluginCall pendingPurchaseCall;

    @Override
    public void load() {
        billingClient = BillingClient.newBuilder(getContext())
            .setListener(this)
            .enablePendingPurchases()
            .build();
    }

    private void ensureConnected(Runnable onReady, PluginCall call) {
        if (billingClient == null) {
            JSObject ret = new JSObject();
            ret.put("purchased", false);
            ret.put("removeAds", false);
            ret.put("message", "Billing client unavailable.");
            call.resolve(ret);
            return;
        }
        if (billingClient.isReady()) {
            onReady.run();
            return;
        }
        billingClient.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(@NonNull BillingResult result) {
                if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    onReady.run();
                } else {
                    JSObject ret = new JSObject();
                    ret.put("purchased", false);
                    ret.put("removeAds", false);
                    ret.put("message", "Google Play Billing not ready (" + result.getDebugMessage() + ").");
                    call.resolve(ret);
                }
            }

            @Override
            public void onBillingServiceDisconnected() {
                // Next user action will reconnect cleanly
            }
        });
    }

    @PluginMethod
    public void purchaseRemoveAds(PluginCall call) {
        ensureConnected(() -> {
            QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                .setProductList(Collections.singletonList(
                    QueryProductDetailsParams.Product.newBuilder()
                        .setProductId(REMOVE_ADS_SKU)
                        .setProductType(BillingClient.ProductType.INAPP)
                        .build()
                ))
                .build();

            billingClient.queryProductDetailsAsync(params, (billingResult, productDetailsList) -> {
                if (billingResult.getResponseCode() != BillingClient.BillingResponseCode.OK
                    || productDetailsList == null
                    || productDetailsList.isEmpty()) {
                    JSObject ret = new JSObject();
                    ret.put("purchased", false);
                    ret.put("message", "Remove Ads SKU (USD 4.99) not active yet in Play Console.");
                    call.resolve(ret);
                    return;
                }

                ProductDetails details = productDetailsList.get(0);
                BillingFlowParams flowParams = BillingFlowParams.newBuilder()
                    .setProductDetailsParamsList(Collections.singletonList(
                        BillingFlowParams.ProductDetailsParams.newBuilder()
                            .setProductDetails(details)
                            .build()
                    ))
                    .build();

                pendingPurchaseCall = call;
                getActivity().runOnUiThread(() -> {
                    BillingResult launchRes = billingClient.launchBillingFlow(getActivity(), flowParams);
                    if (launchRes.getResponseCode() != BillingClient.BillingResponseCode.OK && pendingPurchaseCall != null) {
                        JSObject ret = new JSObject();
                        ret.put("purchased", false);
                        ret.put("message", "Unable to open Google Play checkout.");
                        pendingPurchaseCall.resolve(ret);
                        pendingPurchaseCall = null;
                    }
                });
            });
        }, call);
    }

    @PluginMethod
    public void restorePurchases(PluginCall call) {
        ensureConnected(() -> {
            QueryPurchasesParams params = QueryPurchasesParams.newBuilder()
                .setProductType(BillingClient.ProductType.INAPP)
                .build();

            billingClient.queryPurchasesAsync(params, (billingResult, purchases) -> {
                boolean ownsRemoveAds = false;
                if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK && purchases != null) {
                    for (Purchase p : purchases) {
                        if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED
                            && p.getProducts().contains(REMOVE_ADS_SKU)) {
                            ownsRemoveAds = true;
                            acknowledgeIfNeeded(p);
                        }
                    }
                }
                JSObject ret = new JSObject();
                ret.put("removeAds", ownsRemoveAds);
                ret.put("message", ownsRemoveAds
                    ? "Remove Ads purchase restored from Google Play!"
                    : "No previous Remove Ads purchase found on this account.");
                call.resolve(ret);
            });
        }, call);
    }

    @Override
    public void onPurchasesUpdated(@NonNull BillingResult billingResult, List<Purchase> purchases) {
        if (pendingPurchaseCall == null) return;
        PluginCall call = pendingPurchaseCall;
        pendingPurchaseCall = null;

        if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK && purchases != null) {
            for (Purchase p : purchases) {
                if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED
                    && p.getProducts().contains(REMOVE_ADS_SKU)) {
                    acknowledgeIfNeeded(p);
                    JSObject ret = new JSObject();
                    ret.put("purchased", true);
                    ret.put("message", "Remove Ads unlocked permanently! Thank you!");
                    call.resolve(ret);
                    return;
                }
            }
        }

        JSObject ret = new JSObject();
        ret.put("purchased", false);
        ret.put("message", billingResult.getResponseCode() == BillingClient.BillingResponseCode.USER_CANCELED
            ? "Purchase cancelled."
            : "Purchase did not complete.");
        call.resolve(ret);
    }

    private void acknowledgeIfNeeded(Purchase purchase) {
        if (!purchase.isAcknowledged()) {
            AcknowledgePurchaseParams ackParams = AcknowledgePurchaseParams.newBuilder()
                .setPurchaseToken(purchase.getPurchaseToken())
                .build();
            billingClient.acknowledgePurchase(ackParams, billingResult -> {});
        }
    }
}
