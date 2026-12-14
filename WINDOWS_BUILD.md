# Building SafeNest Parent for Windows (.exe) via GitHub Actions

This repository includes a Windows desktop wrapper under `/windows` using Electron and `electron-builder`.

## Build Automatically on GitHub

1. Push this repository to GitHub (`main` or `master` branch).
2. Open your repository on GitHub and click the **Actions** tab.
3. Select **Build SafeNest Windows App** and click **Run workflow** (or let it run automatically on push).
4. When the build finishes, download either file from **Artifacts**:
   - `SafeNest-Parent-Windows-Installer` (`SafeNest-Parent-Setup.exe`) — standard Windows installer with Start Menu and Desktop shortcuts
   - `SafeNest-Parent-Windows-Portable` (`SafeNest-Parent-Portable.exe`) — standalone portable `.exe` you can run immediately without installing

## Features Included in the Windows App

- Full SafeNest Parent Dashboard, bilingual English (LTR) & Arabic (RTL), and live Dual-Phone Emulator
- Real-time Firebase sync with both **SafeNest Parent** and **SafeNest Kids** Android APKs
- Serves on `http://localhost` internally so Google Sign-In works directly in the desktop window
