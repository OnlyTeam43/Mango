# Mango Android test build

Install Mango.apk on Android 7 or later. It opens the live Mango CRM over HTTPS in a browser Custom Tab, with a regular browser as fallback. Sign in through the browser. Website updates apply immediately. The launcher does not bundle business data or support offline access.

Run `bash android/build.sh` with JDK 17, Android SDK platform 35, build tools 35.0.0 and ANDROID_HOME set. The script checks the APK signature and launcher. Each build uses a temporary test key. Uninstall an older test build before installing a newer one signed with another key. For Play distribution configure a stable private release key first.
