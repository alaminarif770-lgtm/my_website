# PayVerify 1.2 (পেমেন্ট SMS যাচাই অ্যাপ)

- `PayVerify.apk`: ইনস্টল করার ফাইল। `PayVerify.swb`: Sketchware Pro প্রজেক্ট।
- `java/`, `assets/index.html`: সোর্স। `pack.py` SWB বানায়, `build.sh` SWB ও APK দুটোই বানায়।
- লাগে: `python3` (cairocffi, cryptography), JDK, `aapt`, `dalvik-exchange`, `zipalign`, `apksigner`, android-23 `android.jar` (`ANDROID_JAR`)।
- সাইনিং চাবি রিপোজিটরিতে রাখা হয় না (`KEYS`, ডিফল্ট `~/payverify-keys`)। চাবি না থাকলে নতুন হবে; তখন ফোনে পুরোনো অ্যাপ মুছে নতুনটা বসিয়ে নতুন অ্যাক্টিভেশন কোড নিতে হবে।
- ভার্সন বাড়াতে `pack.py` (`sc_ver_*`) আর `build.sh` (`versionCode`) দুটোই বদলান।
