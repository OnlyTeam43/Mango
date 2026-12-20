# Mango Calls for Android

Install Mango-Calls.apk on the Android phone receiving standard cellular calls. This test app is separate from Mango CRM and requires Android 7+. Tap Allow call history, review the disclosure, and accept the system permission if available. Android may restrict call history access depending on the installer or device policy. Use + Add to paste a number if unavailable.

The local queue reads up to 30 days of available call history when opened, resumed, refreshed or while visible. Hidden callers and rejected calls are skipped. Repeated missed calls group by number with Indian number normalization. A later incoming or outgoing call with positive duration moves the number to Done. Reopen if the call reached voicemail. Done and manual entries are kept in private preferences for up to 30 days, cleaned when refreshed. Uninstalling or clearing app data removes these entries.

Call back opens the dialer. CRM opens Mango in the browser and passes only the chosen number in a URL fragment. Check the active business before saving a new Phone lead. The app does not sync a call log to a server or run a background service.

Run bash android/build.sh with JDK 17 and Android SDK platform 35 and build tools 35.0.0. It runs queue tests, compiles the APK, signs with an ephemeral test key, and checks the signature and launcher. Later builds signed with different keys require uninstalling the old test APK first.
