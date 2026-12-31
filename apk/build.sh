#!/usr/bin/env bash
# بناء APK لتطبيق نور القرآن — بدون Gradle.
# الاستخدام: ./build.sh /path/to/android-sdk
# المتطلبات: JDK 17، build-tools 34، platform android-34 (android.jar).
set -euo pipefail

SDK="${1:-/workspace/android}"
BT="$SDK/bt34/android-14"          # مجلد build-tools بعد فك build-tools_r34-linux.zip
AJ="${AJ:-/tmp/android34/android.jar}"   # android.jar من platform-34-ext12_r01.zip
APP="$(cd "$(dirname "$0")" && pwd)"
SRC="$(cd "$APP/.." && pwd)"       # جذر المستودع: فيه apps/ و assets/
OUT="$APP/out"

[ -f "$AJ" ] || { echo "android.jar مش موجود في $AJ"; exit 1; }
[ -d "$SRC/apps/quran" ] || { echo "apps/quran مش موجود جنب مجلد apk"; exit 1; }

rm -rf "$OUT" && mkdir -p "$OUT/classes" "$OUT/gen" "$OUT/dex" "$OUT/assets"

# 1) نجمع ملفات الموقع جوه assets بتاع الـ APK
mkdir -p "$OUT/assets/apps" "$OUT/assets/assets"
cp -r "$SRC/apps/quran" "$OUT/assets/apps/"
cp -r "$SRC/assets/"* "$OUT/assets/assets/"
rm -f "$OUT/assets/apps/quran/index.html.orig" "$OUT/assets/apps/quran/test.html" "$OUT/assets/apps/quran/mushaf.js"
# الأصوات بتتقدم للـWebView من res/raw عن طريق الـintercept، فمش محتاجين نسخة تانية في assets
rm -rf "$OUT/assets/apps/quran/sounds"
grep -o "VERSION = '[^']*'" "$SRC/sw.js" | head -1 | cut -d"'" -f2 > "$OUT/assets/version.txt"

# 2) الموارد والمانيفست
"$BT/aapt2" compile --dir res -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/base.apk" -I "$AJ" --manifest AndroidManifest.xml -R "$OUT/res.zip" \
  --java "$OUT/gen" --auto-add-overlay --min-sdk-version 21 --target-sdk-version 34 -A "$OUT/assets"

# 3) الكود
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$AJ" -classpath "$AJ" \
  -d "$OUT/classes" $(find src "$OUT/gen" -name "*.java")
"$BT/d8" --lib "$AJ" --min-api 21 --output "$OUT/dex" $(find "$OUT/classes" -name "*.class")

# 4) التغليف والتوقيع
cp "$OUT/base.apk" "$OUT/unsigned.apk"
(cd "$OUT" && zip -q -j unsigned.apk dex/classes.dex)
"$BT/zipalign" -f 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
: "${KS:?محتاج KS=مسار ملف keystore و KS_PASS=كلمة السر}"
"$BT/apksigner" sign --ks "$KS" --ks-pass "pass:$KS_PASS" --key-pass "pass:$KS_PASS" \
  --out "$OUT/noor-quran.apk" "$OUT/aligned.apk"
echo "تم: $OUT/noor-quran.apk"
