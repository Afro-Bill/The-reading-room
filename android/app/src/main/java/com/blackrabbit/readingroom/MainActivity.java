package com.blackrabbit.readingroom;

import android.os.Bundle;
import android.view.KeyEvent;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

/*
 * The Reading Room
 * Copyright (c) 2026 Black Rabbit. All rights reserved.
 */
public class MainActivity extends BridgeActivity {
    private volatile boolean volumeKeys = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        WebView wv = getBridge().getWebView();
        wv.addJavascriptInterface(new NativeBridge(), "RRNative");
    }

    /** Small bridge the web app uses for things a web page cannot do on its own. */
    public class NativeBridge {
        @JavascriptInterface
        public void setVolumeKeys(boolean on) { volumeKeys = on; }

        @JavascriptInterface
        public void keepAwake(final boolean on) {
            runOnUiThread(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            });
        }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        if (volumeKeys && (code == KeyEvent.KEYCODE_VOLUME_DOWN || code == KeyEvent.KEYCODE_VOLUME_UP)) {
            if (event.getAction() == KeyEvent.ACTION_DOWN) {
                final int dir = code == KeyEvent.KEYCODE_VOLUME_UP ? 1 : -1;
                getBridge().getWebView().post(() -> getBridge().getWebView().evaluateJavascript(
                    "window.readingRoomVolume&&window.readingRoomVolume(" + dir + ")", null));
            }
            return true;
        }
        return super.dispatchKeyEvent(event);
    }
}
