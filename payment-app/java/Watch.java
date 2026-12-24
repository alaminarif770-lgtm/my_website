package com.payverify.gateway;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.graphics.PixelFormat;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.Settings;
import android.view.Gravity;
import android.view.WindowManager;
import android.widget.TextView;

import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/** সব সময় চালু থাকে: প্রতি ৩০ সেকেন্ডে সার্ভারের সাথে মিলায়, আর স্ক্রিনের কোণে ছোট করে অবস্থা দেখায় */
public class Watch extends Service {
    private final Handler screen = new Handler(Looper.getMainLooper());
    private ScheduledExecutorService worker;
    private TextView pill;
    private ConnectivityManager.NetworkCallback net;

    /** নেট ফিরলেই জমা থাকা SMS পাঠায় */
    private void watchNetwork() {
        try {
            net = new ConnectivityManager.NetworkCallback() {
                @Override
                public void onAvailable(Network network) {
                    try {
                        worker.execute(new Runnable() {
                            @Override
                            public void run() {
                                Gate.catchUp(Watch.this);
                                Gate.flush(Watch.this);
                                Gate.ping(Watch.this);
                            }
                        });
                    } catch (Exception ignored) {
                    }
                }
            };
            ((ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE)).registerNetworkCallback(
                    new NetworkRequest.Builder().addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET).build(), net);
        } catch (Exception ignored) {
            net = null;
        }
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        Gate.schedule(this);
        Gate.soon(this);
    }
    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            paint();
            screen.postDelayed(this, 3000);
        }
    };

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        try {
            Notification.Builder b;
            if (Build.VERSION.SDK_INT >= 26) {
                Class<?> channel = Class.forName("android.app.NotificationChannel");
                NotificationManager.class.getMethod("createNotificationChannel", channel).invoke(getSystemService(NOTIFICATION_SERVICE),
                        channel.getConstructor(String.class, CharSequence.class, int.class).newInstance("watch", "চালু থাকার খবর", 2));
                b = Notification.Builder.class.getConstructor(android.content.Context.class, String.class).newInstance(this, "watch");
            } else {
                b = new Notification.Builder(this);
            }
            Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
            b.setContentTitle("PayVerify চালু আছে").setContentText("পেমেন্টের SMS পাহারা দিচ্ছে")
                    .setSmallIcon(android.R.drawable.stat_notify_sync).setOngoing(true)
                    .setContentIntent(PendingIntent.getActivity(this, 0, open, 67108864)); // FLAG_IMMUTABLE
            startForeground(1, b.build());
        } catch (Exception ignored) {
        }
        worker = Executors.newSingleThreadScheduledExecutor();
        worker.scheduleWithFixedDelay(new Runnable() {
            @Override
            public void run() {
                try {
                    Gate.catchUp(Watch.this);
                    Gate.flush(Watch.this);
                    Gate.ping(Watch.this);
                } catch (Exception ignored) {
                }
            }
        }, 1, 30, TimeUnit.SECONDS);
        screen.post(tick);
        watchNetwork();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (!Gate.paired(this)) stopSelf();
        return START_STICKY;
    }

    private void paint() {
        try {
            WindowManager windows = (WindowManager) getSystemService(WINDOW_SERVICE);
            if (Build.VERSION.SDK_INT >= 23 && !Settings.canDrawOverlays(this)) return;
            if (pill == null) {
                TextView view = new TextView(this);
                view.setTextColor(0xFFFFFFFF);
                view.setTextSize(10);
                view.setPadding(18, 4, 18, 4);
                WindowManager.LayoutParams p = new WindowManager.LayoutParams(
                        WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT,
                        Build.VERSION.SDK_INT >= 26 ? 2038 : 2006,
                        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE,
                        PixelFormat.TRANSLUCENT);
                p.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
                p.alpha = 0.8f; // এর বেশি হলে Android নিচের বোতাম চাপতে দেয় না
                windows.addView(view, p);
                pill = view;
            }
            String state = Gate.health(this);
            GradientDrawable back = new GradientDrawable();
            back.setCornerRadius(40f);
            back.setColor(state.equals("ok") ? 0xFF047857 : state.equals("wait") ? 0xFFB45309 : 0xFFB91C1C);
            pill.setBackground(back);
            pill.setText(state.equals("ok") ? "● Pay চালু" : state.equals("wait") ? "● Pay অপেক্ষায়" : "● Pay সমস্যা");
        } catch (Exception ignored) {
        }
    }

    /** Android 15+ লম্বা সময় চললে এটা ডাকতে পারে; থেমে না গেলে অ্যাপ বন্ধ হয়ে যায়। পরের SMS-এ আবার চালু হয়। */
    public void onTimeout(int startId, int type) {
        stopSelf();
    }

    @Override
    public void onDestroy() {
        screen.removeCallbacks(tick);
        try {
            if (net != null) ((ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE)).unregisterNetworkCallback(net);
        } catch (Exception ignored) {
        }
        if (worker != null) worker.shutdown();
        try {
            if (pill != null) ((WindowManager) getSystemService(WINDOW_SERVICE)).removeView(pill);
        } catch (Exception ignored) {
        }
        pill = null;
        super.onDestroy();
    }
}
