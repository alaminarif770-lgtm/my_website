package com.payverify.gateway;

import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.regex.Pattern;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/**
 * টাকার SMS আগে ফোনে জমা রাখা হয়, তারপর সার্ভারে যায়। সার্ভার না নেওয়া পর্যন্ত মোছা হয় না।
 * টাকা ঠিক আছে কিনা সেটা সার্ভার যাচাই করে, ফোন শুধু খবর পৌঁছে দেয়।
 */
public final class Gate {
    private Gate() {}

    private static final Object STORE = new Object();
    private static final Object SENDING = new Object();
    private static final Pattern TRX = Pattern.compile("(TrxID|TxnID|TxID)", Pattern.CASE_INSENSITIVE);
    static final int JOB_NOW = 41;
    static final int JOB_EVERY = 42;

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("gate", Context.MODE_PRIVATE);
    }

    static boolean paired(Context c) {
        return prefs(c).getString("secret", "").length() > 0;
    }

    /** শুধু কোম্পানির নামে আসা SMS। সাধারণ নাম্বারের SMS ফোনের বাইরে যায় না। */
    static boolean fromWallet(String sender) {
        if (sender == null) return false;
        String s = sender.trim().toLowerCase(Locale.ROOT);
        return s.equals("bkash") || s.equals("nagad") || s.equals("16216") || s.equals("rocket");
    }

    static boolean allowed(Context c, String permission) {
        return Build.VERSION.SDK_INT < 23 || c.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
    }

    private static JSONArray array(Context c, String key) {
        try {
            return new JSONArray(prefs(c).getString(key, "[]"));
        } catch (Exception e) {
            return new JSONArray();
        }
    }

    private static String hex(byte[] bytes) {
        StringBuilder out = new StringBuilder();
        for (byte b : bytes) out.append(String.format(Locale.ROOT, "%02x", b & 0xff));
        return out.toString();
    }

    private static String idOf(String sender, String body) throws Exception {
        return hex(MessageDigest.getInstance("SHA-1").digest((sender.toLowerCase(Locale.ROOT) + "|" + body.trim()).getBytes("UTF-8")));
    }

    private static boolean has(JSONArray list, String id) {
        for (int i = 0; i < list.length(); i++) {
            Object x = list.opt(i);
            String other = x instanceof JSONObject ? ((JSONObject) x).optString("id") : String.valueOf(x);
            if (id.equals(other)) return true;
        }
        return false;
    }

    /** নতুন টাকার SMS সারিতে রাখে। */
    static void keep(Context c, String sender, String body, long time) {
        if (!paired(c) || !fromWallet(sender) || body == null || !TRX.matcher(body).find()) return;
        synchronized (STORE) {
            try {
                String id = idOf(sender.trim(), body);
                JSONArray queue = array(c, "queue");
                if (has(queue, id) || has(array(c, "done"), id)) return;
                queue.put(new JSONObject().put("id", id).put("from", sender.trim()).put("body", body).put("time", time));
                prefs(c).edit().putString("queue", queue.toString()).commit();
            } catch (Exception ignored) {
            }
        }
    }

    /** অ্যাপ বন্ধ থাকার সময় আসা SMS ইনবক্স থেকে তুলে নেয় (অ্যাক্টিভ করার পরের, সর্বোচ্চ ৩ দিন) */
    static void catchUp(Context c) {
        if (!paired(c) || !allowed(c, android.Manifest.permission.READ_SMS)) return;
        Cursor cur = null;
        try {
            long from = Math.max(prefs(c).getLong("since", System.currentTimeMillis()), System.currentTimeMillis() - 3L * 24 * 60 * 60 * 1000);
            cur = c.getContentResolver().query(Uri.parse("content://sms/inbox"),
                    new String[]{"address", "body", "date"}, "date > ?", new String[]{String.valueOf(from)}, "date ASC");
            while (cur != null && cur.moveToNext()) keep(c, cur.getString(0), cur.getString(1), cur.getLong(2));
        } catch (Exception ignored) {
        } finally {
            if (cur != null) cur.close();
        }
    }

    static int waiting(Context c) {
        return array(c, "queue").length();
    }

    private static JSONObject post(String url, String body, String device, String secret, long time) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        try {
            h.setRequestMethod("POST");
            h.setConnectTimeout(20000);
            h.setReadTimeout(70000); // ফ্রি সার্ভার ঘুম থেকে উঠতে সময় নেয়
            h.setInstanceFollowRedirects(false);
            h.setDoOutput(true);
            h.setRequestProperty("Content-Type", "application/json");
            byte[] bytes = body.getBytes("UTF-8");
            if (secret != null) {
                Mac mac = Mac.getInstance("HmacSHA256");
                mac.init(new SecretKeySpec(secret.getBytes("UTF-8"), "HmacSHA256"));
                mac.update((time + "\n").getBytes("UTF-8"));
                h.setRequestProperty("X-Device", device);
                h.setRequestProperty("X-Time", String.valueOf(time));
                h.setRequestProperty("X-Sign", hex(mac.doFinal(bytes)));
            }
            OutputStream out = h.getOutputStream();
            out.write(bytes);
            out.close();
            int code = h.getResponseCode();
            InputStream in = code < 400 ? h.getInputStream() : h.getErrorStream();
            ByteArrayOutputStream all = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            for (int n; in != null && (n = in.read(buf)) > 0; ) all.write(buf, 0, n);
            JSONObject j;
            try {
                j = new JSONObject(all.toString("UTF-8"));
            } catch (Exception e) {
                j = new JSONObject();
            }
            return j.put("status", code);
        } finally {
            h.disconnect();
        }
    }

    private static JSONObject signed(Context c, String path, String body) throws Exception {
        SharedPreferences p = prefs(c);
        String url = p.getString("server", "") + path;
        String device = p.getString("device", ""), secret = p.getString("secret", "");
        JSONObject j = post(url, body, device, secret, System.currentTimeMillis() + p.getLong("offset", 0));
        if (j.optInt("status") == 409 && j.has("serverTime")) { // ফোনের ঘড়ি ভুল থাকলে
            long offset = j.getLong("serverTime") - System.currentTimeMillis();
            p.edit().putLong("offset", offset).apply();
            j = post(url, body, device, secret, System.currentTimeMillis() + offset);
        }
        return j;
    }

    private static String problem(int status) {
        if (status == 401) return "এই ফোনটি আর অ্যাক্টিভ নেই। অ্যাডমিন প্যানেল থেকে নতুন কোড নিন।";
        if (status == 403) return "অ্যাডমিন প্যানেল থেকে এই ফোন বন্ধ করা আছে।";
        return "সার্ভার সমস্যা (" + status + ")। একটু পরে আবার চেষ্টা হবে।";
    }

    /** সারিতে যা আছে পাঠায়। সব গেলে true। */
    static boolean flush(Context c) {
        synchronized (SENDING) {
            try {
                while (paired(c)) {
                    JSONArray queue = array(c, "queue");
                    if (queue.length() == 0) return true;
                    JSONArray batch = new JSONArray();
                    for (int i = 0; i < queue.length() && i < 20; i++) batch.put(queue.getJSONObject(i));
                    JSONObject j = signed(c, "/sms-app/push", new JSONObject().put("messages", batch).toString());
                    int status = j.optInt("status");
                    if (status != 200) {
                        prefs(c).edit().putString("error", problem(status)).apply();
                        return false;
                    }
                    synchronized (STORE) {
                        JSONArray now = array(c, "queue"), left = new JSONArray(), done = array(c, "done"), trimmed = new JSONArray();
                        for (int i = 0; i < now.length(); i++) {
                            JSONObject x = now.getJSONObject(i);
                            if (has(batch, x.optString("id"))) done.put(x.optString("id"));
                            else left.put(x);
                        }
                        for (int i = Math.max(0, done.length() - 600); i < done.length(); i++) trimmed.put(done.get(i));
                        prefs(c).edit().putString("queue", left.toString()).putString("done", trimmed.toString())
                                .putString("error", "").putLong("ok", System.currentTimeMillis()).commit();
                    }
                }
            } catch (Exception e) {
                prefs(c).edit().putString("error", "ইন্টারনেট বা সার্ভারে পৌঁছানো যায়নি। পরে আবার পাঠানো হবে।").apply();
            }
            return false;
        }
    }

    /** সার্ভারকে জানায় ফোন চালু আছে, আর সাম্প্রতিক পেমেন্টগুলো আনে */
    static boolean ping(Context c) {
        if (!paired(c)) return true;
        try {
            JSONObject j = signed(c, "/sms-app/ping", "{}");
            int status = j.optInt("status");
            if (status != 200) {
                prefs(c).edit().putString("error", problem(status)).apply();
                return false;
            }
            prefs(c).edit().putString("shop", j.optString("shop")).putString("name", j.optString("name"))
                    .putString("wallets", String.valueOf(j.optJSONArray("wallets")))
                    .putString("recent", String.valueOf(j.optJSONArray("recent")))
                    .putString("error", "").putLong("ok", System.currentTimeMillis()).apply();
            return true;
        } catch (Exception e) {
            prefs(c).edit().putString("error", "সার্ভারে পৌঁছানো যায়নি। ইন্টারনেট দেখুন।").apply();
            return false;
        }
    }

    /** অ্যাক্টিভেশন। সফল হলে খালি লেখা, না হলে কারণ। */
    static String pair(Context c, String server, String code) {
        server = server.trim().replaceAll("/+$", "");
        if (!server.startsWith("https://")) return "সার্ভারের ঠিকানা https:// দিয়ে শুরু হতে হবে।";
        try {
            JSONObject body = new JSONObject().put("code", code).put("model", Build.MANUFACTURER + " " + Build.MODEL + " · Android " + Build.VERSION.RELEASE);
            JSONObject j = post(server + "/sms-app/pair", body.toString(), null, null, 0);
            int status = j.optInt("status");
            if (status == 404) return "কোডটি ভুল বা পুরোনো। অ্যাডমিন প্যানেল থেকে নতুন কোড নিন।";
            if (status != 200) return "হয়নি (" + status + ")। একটু পরে আবার চেষ্টা করুন।";
            prefs(c).edit().clear()
                    .putString("server", server)
                    .putString("device", j.getString("deviceId"))
                    .putString("secret", j.getString("secret"))
                    .putString("shop", j.optString("shop"))
                    .putString("name", j.optString("name"))
                    .putString("wallets", String.valueOf(j.optJSONArray("wallets")))
                    .putLong("offset", j.optLong("serverTime", System.currentTimeMillis()) - System.currentTimeMillis())
                    .putLong("since", System.currentTimeMillis())
                    .putLong("ok", System.currentTimeMillis())
                    .commit();
            schedule(c);
            start(c);
            return "";
        } catch (Exception e) {
            return "সার্ভারে পৌঁছানো যায়নি। ইন্টারনেট আর ঠিকানা দেখুন।";
        }
    }

    static void unpair(Context c) {
        prefs(c).edit().clear().commit();
        c.stopService(new Intent(c, Watch.class));
        JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (js != null) js.cancelAll();
    }

    static void start(Context c) {
        if (!paired(c)) return;
        try {
            Intent i = new Intent(c, Watch.class);
            // নতুন নিয়ম (Android 8+); পুরোনো SDK দিয়েও বিল্ড হয় বলে এভাবে ডাকা
            if (Build.VERSION.SDK_INT >= 26) Context.class.getMethod("startForegroundService", Intent.class).invoke(c, i);
            else c.startService(i);
        } catch (Exception ignored) {
            // অনুমতি না পেলেও ১৫ মিনিটের কাজটা চলতে থাকে
        }
    }

    /** ok, wait অথবা bad */
    static String health(Context c) {
        SharedPreferences p = prefs(c);
        if (!allowed(c, android.Manifest.permission.RECEIVE_SMS) || p.getString("error", "").length() > 0) return "bad";
        if (waiting(c) > 0 || System.currentTimeMillis() - p.getLong("ok", 0) > 3 * 60 * 1000) return "wait";
        return "ok";
    }

    /** প্রতি ১৫ মিনিটে একবার দেখে নেয়; ফোন রিস্টার্ট হলেও চলে */
    static void schedule(Context c) {
        try {
            JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
            js.schedule(new JobInfo.Builder(JOB_EVERY, new ComponentName(c, SendJob.class))
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                    .setPeriodic(15 * 60 * 1000L)
                    .setPersisted(true)
                    .build());
        } catch (Exception ignored) {
        }
    }

    /** ইন্টারনেট পেলেই পাঠায় */
    static void soon(Context c) {
        try {
            JobScheduler js = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
            js.schedule(new JobInfo.Builder(JOB_NOW, new ComponentName(c, SendJob.class))
                    .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                    .setPersisted(true)
                    .build());
        } catch (Exception ignored) {
        }
    }
}
