# Building SafeNest Parent for Windows (.exe) via GitHub Actions

This repository includes a Windows desktop app under `/windows` using Electron and `electron-builder`.

## Build Automatically on GitHub

1. Push this repository to GitHub (`main` or `master` branch).
2. Open your repository on GitHub and click the **Actions** tab.
3. Select **Build SafeNest Windows App** and click **Run workflow** (or let it run automatically on push).
4. When the build finishes, download either file from **Artifacts**:
   - `SafeNest-Parent-Windows-Installer` (`SafeNest-Parent-Setup.exe`) — standard Windows installer with Start Menu and Desktop shortcuts
   - `SafeNest-Parent-Windows-Portable` (`SafeNest-Parent-Portable.exe`) — standalone portable `.exe` you can run immediately without installing

## One-Time Firebase Setup for Email & Password Login

1. Open [Firebase Authentication Sign-in method](https://console.firebase.google.com/project/serious-tiger-9f6vf/authentication/providers).
2. Click **Add new provider** (or **Email/Password**), turn **Enable** on, and click **Save**.
3. Now you can create an account or sign in with your normal email and password across the Windows app, Web Console, Android Parent APK, and Android Child APK.
