#!/bin/bash
set -eu
cd "$(dirname "$0")"
out=$(mktemp -d)
trap 'rm -rf "$out"' EXIT
java -jar "$ECJ" -proc:none -source 1.8 -target 1.8 -classpath "$ANDROID_JAR" -d "$out" *.java
"$BUILD_TOOLS/d8" --lib "$ANDROID_JAR" --min-api 29 --output "$out" "$out"/app/mango/screen/*.class
"$BUILD_TOOLS/aapt" package -f -M AndroidManifest.xml -I "$ANDROID_JAR" -F "$out/base.apk"
(cd "$out"; zip -q base.apk classes.dex)
"$BUILD_TOOLS/zipalign" -f 4 "$out/base.apk" "$out/aligned.apk"
"$BUILD_TOOLS/apksigner" sign --ks "$KEYSTORE" --ks-pass env:KS_PASS --out "$APK" "$out/aligned.apk"
"$BUILD_TOOLS/apksigner" verify --verbose "$APK"
