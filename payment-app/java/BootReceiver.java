package com.payverify.gateway;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** ফোন রিস্টার্ট বা অ্যাপ আপডেটের পর আবার চালু হয় */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        Gate.start(context);
    }
}
