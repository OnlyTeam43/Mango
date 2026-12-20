#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
sdk="${ANDROID_HOME:?Set ANDROID_HOME to an Android SDK with platform 35 and build tools 35.0.0}"
tools="$sdk/build-tools/35.0.0"
platform="$sdk/platforms/android-35/android.jar"
build="$(mktemp -d)"
trap 'rm -rf "$build"' EXIT
mkdir "$build/classes" "$build/dex"
"$tools/aapt2" compile --dir res -o "$build/res.zip"
"$tools/aapt2" link -I "$platform" --manifest AndroidManifest.xml -o "$build/app.apk" "$build/res.zip"
javac --release 8 -d "$build/tests" Calls.java CallsTest.java
java -ea -cp "$build/tests" app.mangoleads.callbacks.CallsTest
javac --release 8 -classpath "$platform" -d "$build/classes" Calls.java MainActivity.java PhoneSync.java
"$tools/d8" --min-api 24 --lib "$platform" --output "$build/dex" "$build/classes/app/mangoleads/callbacks/"*.class
zip -jq "$build/app.apk" "$build/dex/classes.dex"
"$tools/zipalign" -f 4 "$build/app.apk" "$build/aligned.apk"
keytool -genkeypair -keystore "$build/test.jks" -storepass android -keypass android -alias mango -keyalg RSA -keysize 2048 -validity 3650 -dname "CN=Mango Test"
"$tools/apksigner" sign --ks "$build/test.jks" --ks-pass pass:android --out Mango-Calls.apk "$build/aligned.apk"
"$tools/apksigner" verify --verbose --print-certs Mango-Calls.apk
"$tools/aapt" dump badging Mango-Calls.apk | grep "^launchable-activity: name='app.mangoleads.callbacks.MainActivity'"
sha256sum Mango-Calls.apk
