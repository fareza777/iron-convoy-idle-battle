package com.f7developer.ironconvoy;

import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(F7BillingPlugin.class);
        super.onCreate(savedInstanceState);

        // Android 15+ (targetSdk 35) safe-area guard:
        // Margin the WebView directly (not android.R.id.content) so Capacitor AdMob's
        // Android 15 bottom-inset banner sits flush above the Android nav bar without double offset.
        WindowCompat.setDecorFitsSystemWindows(getWindow(), true);
        View webView = this.bridge != null ? this.bridge.getWebView() : null;
        if (webView != null) {
            ViewCompat.setOnApplyWindowInsetsListener(webView, (v, windowInsets) -> {
                Insets bars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars());
                ViewGroup.LayoutParams lp = v.getLayoutParams();
                if (lp instanceof ViewGroup.MarginLayoutParams) {
                    ViewGroup.MarginLayoutParams mlp = (ViewGroup.MarginLayoutParams) lp;
                    if (mlp.leftMargin != bars.left || mlp.topMargin != bars.top ||
                        mlp.rightMargin != bars.right || mlp.bottomMargin != bars.bottom) {
                        mlp.setMargins(bars.left, bars.top, bars.right, bars.bottom);
                        v.setLayoutParams(mlp);
                    }
                } else {
                    v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                }
                return windowInsets;
            });
            ViewCompat.requestApplyInsets(webView);
        }
    }
}
