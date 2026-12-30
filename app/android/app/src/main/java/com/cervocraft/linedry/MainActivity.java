package com.cervocraft.linedry;

import android.content.Context;
import android.content.pm.ActivityInfo;
import android.content.pm.ApplicationInfo;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import java.util.Locale;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // CervoCraft standard: lock portrait on phones (< 600dp), allow free orientation on tablets/large screens (Android 16)
        if (getResources().getConfiguration().smallestScreenWidthDp < 600) {
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_PORTRAIT);
        }
    }

    @Override
    protected void load() {
        WebView webView = findViewById(com.getcapacitor.android.R.id.webview);
        if (webView != null) {
            webView.addJavascriptInterface(
                new NativeLocaleBridge(getApplicationContext()),
                "LineDryNative"
            );
        }
        super.load();
    }

    private static final class NativeLocaleBridge {
        private final Context appContext;

        NativeLocaleBridge(Context appContext) {
            this.appContext = appContext;
        }

        @JavascriptInterface
        public String getLocale() {
            Locale locale = null;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                if (!appContext.getResources().getConfiguration().getLocales().isEmpty()) {
                    locale = appContext.getResources().getConfiguration().getLocales().get(0);
                }
            }
            if (locale == null) {
                locale = Locale.getDefault();
            }
            return locale != null ? locale.toLanguageTag() : "";
        }

        @JavascriptInterface
        public boolean isDebugBuild() {
            return (appContext.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        }
    }
}
