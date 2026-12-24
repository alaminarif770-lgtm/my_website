# Builds ArifStore.apk from the shop files of this repository. Run again after any change to the shop's code.
set -e; unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS; cd "$(dirname "$(readlink -f "$0")")"
APP=$PWD; R=$APP/..
KEYS=${KEYS:-$HOME/payverify-keys}   # never inside the repository
J=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
rm -rf build && mkdir -p build/classes build/assets/www build/res/mipmap-xxxhdpi
for f in "$R"/*.html; do [ "$(basename "$f")" = admin.html ] || cp "$f" build/assets/www/; done
cp -r "$R/js" "$R/css" "$R/fonts" "$R/img" "$R/site.webmanifest" "$R/version.json" build/assets/www/
cp -r vendor build/assets/; cp app.js build/assets/
cp "$R/img/icon-512.png" build/res/mipmap-xxxhdpi/ic_launcher.png
cat > build/AndroidManifest.xml <<'XML'
<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.arifstore.shop" android:versionCode="1" android:versionName="1.0">
<uses-sdk android:minSdkVersion="21" android:targetSdkVersion="33" />
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
<application android:label="ARIF STORE" android:icon="@mipmap/ic_launcher" android:allowBackup="false" android:theme="@android:style/Theme.Material.Light.NoActionBar">
<activity android:name="com.arifstore.shop.MainActivity" android:exported="true" android:launchMode="singleTask" android:configChanges="orientation|screenSize|keyboardHidden" android:windowSoftInputMode="adjustResize">
<intent-filter><action android:name="android.intent.action.MAIN" /><category android:name="android.intent.category.LAUNCHER" /></intent-filter>
</activity>
</application>
</manifest>
XML
if [ ! -f "$KEYS/pay.keystore" ]; then mkdir -p "$KEYS"; head -c 24 /dev/urandom | base64 > "$KEYS/pass"; keytool -genkeypair -keystore "$KEYS/pay.keystore" -storepass:file "$KEYS/pass" -alias pay -keyalg RSA -keysize 2048 -validity 10000 -dname CN=PayVerify; fi
javac -encoding UTF-8 -source 8 -target 8 -Xlint:-options -bootclasspath "$J" -d build/classes java/*.java
cd build
dalvik-exchange --dex --output=classes.dex classes
aapt package -f -M AndroidManifest.xml -S res -A assets -I "$J" -F base.apk
aapt add base.apk classes.dex >/dev/null
zipalign -f 4 base.apk aligned.apk
apksigner sign --ks "$KEYS/pay.keystore" --ks-pass "file:$KEYS/pass" --out "$APP/ArifStore.apk" aligned.apk
apksigner verify "$APP/ArifStore.apk"
aapt dump badging "$APP/ArifStore.apk" | grep -E "^package|label:|targetSdk"
