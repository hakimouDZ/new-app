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

## One-Time Firebase Console Setup for Google Sign-In on Android (Fixes Error `10`)

Both APKs are now signed with a deterministic debug keystore (`android/debug.keystore`), so their SHA-1 fingerprint never changes between GitHub Actions builds.

If Google Sign-In shows **`10`** (`DEVELOPER_ERROR`) after choosing a Google account, register both Android apps and the fixed SHA-1 below in your Firebase project (`serious-tiger-9f6vf`):

1. Open the [Firebase Console](https://console.firebase.google.com/project/serious-tiger-9f6vf/settings/general).
2. Under **Your apps**, click **Add app -> Android** twice and register:
   - **`com.safenest.parent`** with SHA-1: `C1:BD:BC:B0:F8:AE:23:66:43:DB:D4:47:8F:1F:B7:A6:7B:CC:B3:B9`
   - **`com.safenest.child`** with SHA-1: `C1:BD:BC:B0:F8:AE:23:66:43:DB:D4:47:8F:1F:B7:A6:7B:CC:B3:B9`
3. Wait ~1 minute for Google Cloud OAuth propagation, then retry **Continue with Google** (no need to re-download `google-services.json`, though you must rebuild and install the APK built with `android/debug.keystore`).
4. Also ensure **Authentication -> Sign-in method -> Google** is enabled in Firebase Console.
