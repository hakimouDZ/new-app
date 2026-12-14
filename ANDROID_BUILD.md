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

## One-Time Firebase Console Setup for Normal Email & Password Login

Both Android APKs, the Windows `.exe`, and the Web Console use standard **Email & Password** login so you do not need Google Play Services or SHA-1 configuration:

1. Open [Firebase Authentication Sign-in method](https://console.firebase.google.com/project/serious-tiger-9f6vf/authentication/providers) for project `serious-tiger-9f6vf`.
2. Click **Email/Password** (or **Add new provider** -> **Email/Password**).
3. Turn **Enable** on and click **Save**.
4. Open the **SafeNest Parent** app on your phone (or the Windows app), choose **Create Account**, and sign in with the same email and password on **SafeNest Kids** when linking your child's phone.
