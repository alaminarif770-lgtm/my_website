package com.payverify.gateway;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

/** অ্যাপের পর্দা: assets/index.html, আর পর্দার বোতামগুলোর কাজ */
public class Screen {
    private final Activity activity;
    private volatile boolean busy;
    private volatile String message = "";

    public Screen(Activity activity) {
        this.activity = activity;
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    public void show() {
        if (Build.VERSION.SDK_INT >= 21) activity.getWindow().setStatusBarColor(0xFF312E81);
        WebView web = new WebView(activity);
        web.getSettings().setJavaScriptEnabled(true);
        web.addJavascriptInterface(new Bridge(), "Gate");
        web.setWebChromeClient(new WebChromeClient()); // confirm() চালাতে
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return true; // অ্যাপের পাতা ছাড়া কোথাও যাবে না
            }
        });
        web.loadUrl("file:///android_asset/index.html");
        activity.setContentView(web);
        if (Gate.paired(activity)) {
            Gate.schedule(activity);
            Gate.start(activity);
            refresh();
        }
    }

    private volatile boolean syncing;

    private void refresh() {
        if (syncing) return;
        syncing = true;
        new Thread(new Runnable() {
            @Override
            public void run() {
                Gate.catchUp(activity);
                Gate.flush(activity);
                Gate.ping(activity);
                syncing = false;
            }
        }).start();
    }

    private void open(Intent intent) {
        try {
            activity.startActivity(intent);
        } catch (Exception e) {
            appPage();
        }
    }

    private void appPage() {
        try {
            activity.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + activity.getPackageName())));
        } catch (Exception ignored) {
        }
    }

    private boolean batteryFree() {
        if (Build.VERSION.SDK_INT < 23) return true;
        PowerManager pm = (PowerManager) activity.getSystemService(Activity.POWER_SERVICE);
        return pm.isIgnoringBatteryOptimizations(activity.getPackageName());
    }

    public class Bridge {
        @JavascriptInterface
        public String state() {
            try {
                android.content.SharedPreferences p = Gate.prefs(activity);
                JSONObject s = new JSONObject();
                s.put("paired", Gate.paired(activity));
                s.put("busy", busy);
                s.put("message", message);
                s.put("server", p.getString("server", ""));
                s.put("name", p.getString("name", ""));
                s.put("wallets", new JSONArray(p.getString("wallets", "[]")));
                s.put("recent", new JSONArray(p.getString("recent", "[]")));
                s.put("waiting", Gate.waiting(activity));
                s.put("ok", p.getLong("ok", 0));
                s.put("error", p.getString("error", ""));
                s.put("sms", Gate.allowed(activity, android.Manifest.permission.RECEIVE_SMS)
                        && Gate.allowed(activity, android.Manifest.permission.READ_SMS));
                s.put("battery", batteryFree());
                s.put("overlay", Build.VERSION.SDK_INT < 23 || Settings.canDrawOverlays(activity));
                s.put("autostart", p.getBoolean("autostartDone", false));
                s.put("shop", p.getString("shop", ""));
                return s.toString();
            } catch (Exception e) {
                return "{}";
            }
        }

        @JavascriptInterface
        public void pair(final String server, final String code) {
            if (busy) return;
            busy = true;
            message = "";
            new Thread(new Runnable() {
                @Override
                public void run() {
                    message = Gate.pair(activity.getApplicationContext(), server, code);
                    busy = false;
                    if (message.length() == 0) Gate.ping(activity);
                }
            }).start();
        }

        @JavascriptInterface
        public void allowSms() {
            activity.runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (Build.VERSION.SDK_INT >= 23) {
                        activity.requestPermissions(Build.VERSION.SDK_INT >= 33
                                ? new String[]{android.Manifest.permission.RECEIVE_SMS, android.Manifest.permission.READ_SMS, "android.permission.POST_NOTIFICATIONS"}
                                : new String[]{android.Manifest.permission.RECEIVE_SMS, android.Manifest.permission.READ_SMS}, 7);
                    }
                }
            });
        }

        @JavascriptInterface
        public void appSettings() {
            appPage();
        }

        @JavascriptInterface
        public void battery() {
            open(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + activity.getPackageName())));
        }

        @JavascriptInterface
        public void autostart() {
            String maker = Build.MANUFACTURER.toLowerCase(java.util.Locale.ROOT);
            ComponentName page = null;
            if (maker.contains("xiaomi")) page = new ComponentName("com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity");
            else if (maker.contains("oppo") || maker.contains("realme")) page = new ComponentName("com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity");
            else if (maker.contains("vivo")) page = new ComponentName("com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity");
            else if (maker.contains("huawei")) page = new ComponentName("com.huawei.systemmanager", "com.huawei.systemmanager.optimize.process.ProtectActivity");
            if (page == null) appPage();
            else open(new Intent().setComponent(page));
        }

        @JavascriptInterface
        public void sync() {
            refresh();
        }

        @JavascriptInterface
        public void live() {
            if (activity.hasWindowFocus() && Gate.paired(activity)) refresh();
        }

        @JavascriptInterface
        public void overlay() {
            open(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + activity.getPackageName())));
        }

        @JavascriptInterface
        public void autostartDone() {
            Gate.prefs(activity).edit().putBoolean("autostartDone", true).apply();
        }

        @JavascriptInterface
        public void remove() {
            Gate.unpair(activity);
        }
    }
}
