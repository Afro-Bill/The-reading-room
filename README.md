# The Reading Room — by Black Rabbit

Android app (Capacitor 8). The whole app lives in `www/`.

## Build the APK without installing anything (recommended)
1. Create a free account at github.com and a new **private** repository.
2. Upload everything in this folder to it (or let Claude push it once GitHub is connected).
3. Open the **Actions** tab, choose **Build Android APK**, press **Run workflow**.
4. When it finishes (about 5–8 minutes), open the run and download **the-reading-room-apk**.
5. Unzip it, copy `app-debug.apk` to your phone, open it and allow "Install unknown apps".

## Build on your own computer
Needs Node.js 22, JDK 21 and the Android SDK (Android Studio or the command-line tools).
```
npm ci
npx cap sync android
cd android
./gradlew assembleDebug      (Windows: gradlew.bat assembleDebug)
```
The APK appears in `android/app/build/outputs/apk/debug/`.

## Updating the app
Replace the files in `www/` with the new version, then build again.

Copyright (c) 2026 Black Rabbit. All rights reserved.
