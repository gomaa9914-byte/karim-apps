# Quran APK build (2026-12-25)

Toolchain (all under /workspace/android, survives a rebuild):
- JDK 17: /workspace/android/jdk-17.0.21.1+2  (sdkmanager needs 17; system java is 11)
- cmdline-tools: /workspace/android/cmdline-tools/latest
- build-tools: /workspace/android/bt34/android-14 (unzipped from build-tools_r34-linux.zip)
- android.jar: /tmp/android34/android.jar (from platform-34-ext12_r01.zip; /tmp is scratch,
  re-extract with: python3 zipfile copy of android-34-ext12/android.jar)

Build (no Gradle):
  aapt2 compile --dir res -o out/res.zip
  aapt2 link -o out/base.apk -I $AJ --manifest AndroidManifest.xml -R out/res.zip \
      --java out/gen --auto-add-overlay --min-sdk-version 21 --target-sdk-version 34
  javac -source 8 -target 8 -bootclasspath $AJ -d out/classes src/**/*.java out/gen/**/R.java
  d8 --lib $AJ --min-api 21 --output out/dex out/classes/**/*.class
  zip -j out/unsigned.apk dex/classes.dex   (base.apk copied first)
  zipalign -f 4 out/unsigned.apk out/aligned.apk
  apksigner sign --ks keystore/noorquran.jks ...

Keystore: /workspace/apkbuild-quran/keystore/noorquran.jks (alias noorquran,
storepass/keypass karimapps2026, validity 10000 days). Do not lose it: losing it means
another identity change.

App: com.kareem.noorquran, label نور القرآن, thin WebView wrapper around
https://gomaa9914-byte.github.io/karim-apps/apps/quran/ (JS, DOM storage, media without
gesture, back button handled). Needs a connection on first launch; the service worker then
serves it offline.

## Bundled build (25 Dec 2026)
- The site is copied into assets/ (apps/quran/*, assets/css/*, assets/js/*) and served by
  shouldInterceptRequest for the fake origin https://app.local/, so localStorage, fonts and
  relative paths behave as on the web.
- assets/version.txt holds the sw.js VERSION that was bundled (karim-apps-v31).
- Update path: on every start a background thread fetches the live sw.js, reads VERSION, and
  if it differs downloads the FILES list into files/web_new, writes version.txt, then swaps
  it over files/web. The next launch serves the new copy. No network or any failure means
  the current copy keeps serving.
- FILES list lives in MainActivity; a NEW file added to the web app must be added there too.
- Build: same aapt2/d8/zipalign/apksigner chain with `-A assets` on the aapt2 link step.
- Output: out/noor-quran-bundled.apk (1.3 MB), versionCode 2, versionName 1.1.
- NOT TESTED ON A DEVICE: no emulator or phone in this environment. First install on his
  phone is the real test.
