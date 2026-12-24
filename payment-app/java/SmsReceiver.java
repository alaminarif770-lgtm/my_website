package com.payverify.gateway;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.telephony.SmsMessage;

import java.util.LinkedHashMap;
import java.util.Map;

public class SmsReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (!"android.provider.Telephony.SMS_RECEIVED".equals(intent.getAction())) return;
        final Context app = context.getApplicationContext();
        try {
            Object[] pdus = (Object[]) intent.getExtras().get("pdus");
            String format = intent.getStringExtra("format");
            // লম্বা SMS কয়েক টুকরোয় আসে; জোড়া না দিলে TrxID হারায়
            LinkedHashMap<String, StringBuilder> parts = new LinkedHashMap<String, StringBuilder>();
            for (Object pdu : pdus) {
                SmsMessage sms = Build.VERSION.SDK_INT >= 23
                        ? SmsMessage.createFromPdu((byte[]) pdu, format)
                        : SmsMessage.createFromPdu((byte[]) pdu);
                String from = sms.getDisplayOriginatingAddress();
                if (!parts.containsKey(from)) parts.put(from, new StringBuilder());
                parts.get(from).append(sms.getDisplayMessageBody());
            }
            for (Map.Entry<String, StringBuilder> e : parts.entrySet()) {
                Gate.keep(app, e.getKey(), e.getValue().toString(), System.currentTimeMillis());
            }
        } catch (Exception ignored) {
        }
        if (Gate.waiting(app) == 0) return;
        Gate.start(app);
        Gate.soon(app); // এখনই না গেলে পরে যাবে
        final PendingResult pending = goAsync();
        final Thread send = new Thread(new Runnable() {
            @Override
            public void run() {
                Gate.flush(app);
            }
        });
        send.start();
        new Thread(new Runnable() {
            @Override
            public void run() {
                try {
                    send.join(8000); // রিসিভারকে ১০ সেকেন্ডের বেশি ধরে রাখা যায় না
                } catch (InterruptedException ignored) {
                }
                pending.finish();
            }
        }).start();
    }
}
