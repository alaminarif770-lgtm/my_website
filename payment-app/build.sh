set -e; unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS; cd "$(dirname "$(readlink -f "$0")")"
A=$PWD
KEYS=${KEYS:-$HOME/payverify-keys}   # never inside the repository
J=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
python3 pack.py >/dev/null
rm -rf build/apk && mkdir -p build/apk/res/mipmap-xxxhdpi build/apk/classes build/apk/assets build/out
if [ ! -f "$KEYS/pay.keystore" ]; then mkdir -p "$KEYS"; head -c 24 /dev/urandom | base64 > "$KEYS/pass"; keytool -genkeypair -keystore "$KEYS/pay.keystore" -storepass:file "$KEYS/pass" -alias pay -keyalg RSA -keysize 2048 -validity 10000 -dname CN=PayVerify; fi
cp build/icon.png build/apk/res/mipmap-xxxhdpi/ic_launcher.png; cp assets/index.html build/apk/assets/
python3 - <<'PY'
m=open('pack.py').read()
man=m.split("manifest=\x27\x27\x27")[1].split("\x27\x27\x27")[0].replace('android:name="."','')
for n in ('SmsReceiver','Watch','BootReceiver','SendJob'): man=man.replace('".%s"'%n,'"com.payverify.gateway.%s"'%n)
man=man.replace('\n    android:foregroundServiceType="dataSync"','')
perms=['INTERNET','ACCESS_NETWORK_STATE','RECEIVE_SMS','READ_SMS','RECEIVE_BOOT_COMPLETED','REQUEST_IGNORE_BATTERY_OPTIMIZATIONS','FOREGROUND_SERVICE','SYSTEM_ALERT_WINDOW','POST_NOTIFICATIONS']
open('build/apk/AndroidManifest.xml','w').write('<?xml version="1.0" encoding="utf-8"?>\n<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.payverify.gateway" android:versionCode="3" android:versionName="1.2">\n<uses-sdk android:minSdkVersion="21" android:targetSdkVersion="33" />\n'
 +''.join('<uses-permission android:name="android.permission.%s" />\n'%p for p in perms)
 +'<application android:label="PayVerify" android:icon="@mipmap/ic_launcher" android:allowBackup="false" android:theme="@android:style/Theme.Material.Light.NoActionBar">\n<activity android:name="com.payverify.gateway.MainActivity" android:exported="true" android:launchMode="singleTask" android:configChanges="orientation|screenSize|keyboardHidden" android:windowSoftInputMode="adjustResize">\n<intent-filter><action android:name="android.intent.action.MAIN" /><category android:name="android.intent.category.LAUNCHER" /></intent-filter>\n</activity>\n'
 +man+'</application>\n</manifest>\n')
PY
printf 'package com.payverify.gateway;\npublic class MainActivity extends android.app.Activity {\n    protected void onCreate(android.os.Bundle b) { super.onCreate(b); new Screen(this).show(); }\n}\n' > build/out/MainActivity.java
javac -encoding UTF-8 -source 8 -target 8 -Xlint:-options -bootclasspath $J -d build/apk/classes java/*.java build/out/MainActivity.java 2>&1 | grep -v ^Note || true
cd build/apk && dalvik-exchange --dex --output=classes.dex classes
aapt package -f -M AndroidManifest.xml -S res -A assets -I $J -F base.apk
aapt add base.apk classes.dex >/dev/null
zipalign -f 4 base.apk aligned.apk
apksigner sign --ks "$KEYS/pay.keystore" --ks-pass "file:$KEYS/pass" --out "$A/PayVerify.apk" aligned.apk
apksigner verify "$A/PayVerify.apk"
aapt dump badging "$A/PayVerify.apk" | grep -E "^package|label:|targetSdk"
