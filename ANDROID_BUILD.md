# Building SafeNest Parent & Child Android APKs via GitHub Actions

This repository contains both the **SafeNest Web Console** and a complete multi-module **Android Kotlin** project under `/android`:

- **`android/parent-app`** (`com.safenest.parent`) — Father / Parent Console APK
- **`android/child-app`** (`com.safenest.child`) — Child Companion APK (App Blocker AccessibilityService, Notification Listener Sync, GPS & Geofence Foreground Service, Device Admin uninstall protection, SOS button, and Remote Command handler)
- **`android/shared-core`** (`com.safenest.core`) — Shared Firestore models, repository, and Firebase config loader reading `firebase-applet-config.json`

## Build Both APKs Automatically on GitHub

1. Push this repository to GitHub (`main` or `master` branch).
2. Open your repository on GitHub and click the **Actions** tab.
3. Select **Build SafeNest Parent & Child APKs** and click **Run workflow** (or let it run automatically on push).
4. When the workflow completes, scroll down to **Artifacts** and download:
   - `SafeNest-Parent-APK` (`parent-app-debug.apk`) — install on the father's Android phone
   - `SafeNest-Child-APK` (`child-app-debug.apk`) — install on the child's Android phone

## One-Time Firebase Console Setup for Google Sign-In on Android

Your Firebase project (`firebase-applet-config.json`) is pre-configured for Firestore. To allow Google Sign-In on physical Android phones:

1. Open the [Firebase Console](https://console.firebase.google.com/) for your project.
2. Add two Android apps in **Project Settings**:
   - `com.safenest.parent`
   - `com.safenest.child`
3. Add your debug/release signing certificate **SHA-1** fingerprint to both Android apps (for debug builds, you can check the SHA-1 from Android Studio or `keytool -list -v -keystore ~/.android/debug.keystore`).
