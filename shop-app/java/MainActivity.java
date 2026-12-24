package com.arifstore.shop;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.util.HashMap;

/**
 * দোকানের সব পাতা, কোড, ফন্ট আর Firebase SDK অ্যাপের ভেতরে (assets)। শুধু ডেটা অনলাইনে যায়।
 * পাতাগুলো দোকানের নিজের ঠিকানায় দেখানো হয়, যাতে সার্ভার আর Firebase আগের মতোই কাজ করে।
 */
public class MainActivity extends Activity {
    static final String HOST = "alaminarif770-lgtm.github.io"; // ডোমেইন বদলালে এখানেও বদলান
    static final String BASE = "/my_website/";
    static final int PICK = 7;

    private WebView web;
    private WebView printer; // ছাপা শেষ হওয়া পর্যন্ত ধরে রাখতে হয়
    private ValueCallback<Uri[]> picking;
    private volatile boolean atHome;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (android.os.Build.VERSION.SDK_INT >= 21) getWindow().setStatusBarColor(0xFF312E81);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        web.addJavascriptInterface(new Bridge(), "ShopApp");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return local(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return outside(view, url);
            }

            @Override
            public void onPageStarted(WebView view, String url, android.graphics.Bitmap icon) {
                atHome = url.startsWith("https://" + HOST + BASE);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                if (atHome) view.evaluateJavascript(asset("app.js"), null);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (picking != null) picking.onReceiveValue(null);
                picking = callback;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), PICK);
                } catch (Exception e) {
                    picking = null;
                    return false;
                }
                return true;
            }
        });
        setContentView(web);
        if (state == null || web.restoreState(state) == null) web.loadUrl("https://" + HOST + BASE + "index.html");
    }

    private String asset(String name) {
        try {
            java.io.InputStream in = getAssets().open(name);
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
            in.close();
            return out.toString("UTF-8");
        } catch (Exception e) {
            return "";
        }
    }

    /** অ্যাপের ভেতরে থাকা ফাইল; অন্য সব অনুরোধ (ডেটা, ছবি) ইন্টারনেটে যায় */
    private WebResourceResponse local(Uri url) {
        String host = url.getHost(), path = url.getPath();
        if (host == null || path == null || !"https".equals(url.getScheme())) return null;
        String file = null;
        if (host.equals(HOST) && path.startsWith(BASE)) {
            file = "www/" + path.substring(BASE.length());
            if (file.endsWith("/")) file += "index.html";
        } else if (host.equals("www.gstatic.com") && path.startsWith("/firebasejs/10.14.1/")) {
            file = "vendor/" + url.getLastPathSegment();
        } else if (host.equals("fonts.googleapis.com")) {
            file = "vendor/inter.css";
        } else if (host.equals("fonts.gstatic.com") && path.startsWith("/app/")) {
            file = "vendor/" + url.getLastPathSegment();
        }
        if (file == null) return null;
        HashMap<String, String> headers = new HashMap<String, String>();
        headers.put("Access-Control-Allow-Origin", "*");
        headers.put("Cache-Control", "no-store");
        String ext = file.substring(file.lastIndexOf('.') + 1);
        String type = ext.equals("html") ? "text/html" : ext.equals("js") ? "text/javascript" : ext.equals("css") ? "text/css"
                : ext.equals("png") ? "image/png" : ext.equals("svg") ? "image/svg+xml" : ext.equals("woff2") ? "font/woff2"
                : ext.equals("ttf") ? "font/ttf" : "application/json";
        try {
            return new WebResourceResponse(type, "UTF-8", 200, "OK", headers, getAssets().open(file));
        } catch (Exception e) {
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not found", headers, new ByteArrayInputStream(new byte[0]));
        }
    }

    /** WhatsApp, ফোন, ফেসবুক ইত্যাদি বাইরের অ্যাপে খোলে; পেমেন্ট গেটওয়ে ভেতরেই থাকে */
    private boolean outside(WebView view, String url) {
        Uri u = Uri.parse(url);
        String host = u.getHost() == null ? "" : u.getHost();
        boolean secure = "https".equals(u.getScheme());
        if (secure && (host.equals(HOST) || host.endsWith(".onrender.com") || host.endsWith(".sslcommerz.com"))) return false;
        String now = view.getUrl();
        String from = now == null ? "" : String.valueOf(Uri.parse(now).getHost());
        if (secure && (from.endsWith(".onrender.com") || from.endsWith(".sslcommerz.com"))) return false;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, u));
        } catch (Exception ignored) {
        }
        return true;
    }

    public class Bridge {
        /** ইনভয়েস: ফোনের Print খুলে দেয়, সেখান থেকে PDF সেভ করা যায় */
        @JavascriptInterface
        public void print(final String name, final String html) {
            if (!atHome) return;
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    printer = new WebView(MainActivity.this);
                    printer.setWebViewClient(new WebViewClient() {
                        @Override
                        public void onPageFinished(WebView view, String url) {
                            PrintManager pm = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                            pm.print(name, view.createPrintDocumentAdapter(name), new PrintAttributes.Builder().build());
                        }
                    });
                    printer.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
                }
            });
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request != PICK || picking == null) return;
        picking.onReceiveValue(result == RESULT_OK && data != null && data.getData() != null ? new Uri[]{data.getData()} : null);
        picking = null;
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }
}
