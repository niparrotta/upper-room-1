---
title: iOS TestFlight distribution via Capacitor
---
# iOS TestFlight Distribution via Capacitor

## What & Why
Wrap the existing web app in a native iOS shell using Capacitor so it can be distributed through TestFlight for real-device testing. The iOS app loads the production deployed URL inside a WKWebView — this means no complex local bundling, auth flows work identically to the web version, and any production updates show up in the app automatically.

## Done looks like
- `capacitor.config.ts` exists at the project root with the correct app ID, name, and deployed server URL
- All required iOS app icon sizes are generated and placed where Capacitor expects them (1024x1024 for App Store, plus smaller sizes)
- A splash screen configuration is in place matching the app's dark navy theme
- Status bar is configured (dark background, light text) to match the app's dark UI
- A `TESTFLIGHT_SETUP.md` file at the project root walks the user through every Mac/Xcode/App Store Connect step needed after pulling these code changes
- The app's `package.json` scripts section is not modified (Capacitor CLI commands are run directly with `npx`)

## Out of scope
- The actual Xcode project generation (`npx cap add ios`) — this must run on macOS and cannot be done inside Replit
- App Store Connect setup, signing, provisioning profiles — requires the user's Apple Developer credentials on their Mac
- Push notifications, deep linking, or any advanced native plugins
- In-app purchases or native payment flows

## Tasks

1. **Install Capacitor packages** — Add `@capacitor/core`, `@capacitor/cli`, `@capacitor/ios`, `@capacitor/status-bar`, and `@capacitor/splash-screen` to the project using the package manager.

2. **Create capacitor.config.ts** — Configure the app with bundle ID `com.theupperroom.app`, display name "The Upper Room", webDir pointing to `dist/public`, and the `server.url` set to the production deployed URL. Enable cleartext to false. Add status bar and splash screen plugin config blocks (dark background, light style, auto-hide splash after 2s).

3. **Generate iOS app icons** — The existing `client/public/icon-512.png` will be used as the source. Generate all required iOS icon sizes (20, 29, 40, 58, 60, 76, 80, 87, 120, 152, 167, 180, 1024 px) and write them to `ios-icons/` at the project root. Capacitor picks them up from this directory during `cap add ios`. If sharp is not available, write a Node script `scripts/generate-icons.js` the user can run with `node scripts/generate-icons.js` after installing sharp locally.

4. **Configure status bar and splash screen in the web layer** — In `client/src/main.tsx`, conditionally import and initialize `StatusBar` (style: Dark, background: #0f172a) and `SplashScreen.hide()` when Capacitor is available (detect via `Capacitor.isNativePlatform()`). This prevents the white flash on launch.

5. **Write TESTFLIGHT_SETUP.md** — Comprehensive step-by-step guide covering: prerequisites (Xcode 15+, Apple Developer membership), how to pull the code to a Mac, run `npm install && npm run build && npx cap add ios && npx cap sync`, open in Xcode (`npx cap open ios`), set the bundle ID and Team in Signing & Capabilities, create the app in App Store Connect, archive the build (Product > Archive), upload via Xcode Organizer, and invite testers in App Store Connect > TestFlight. Include screenshots callouts for the non-obvious steps.

## Relevant files
- `client/public/icon-512.png`
- `client/public/manifest.json`
- `client/src/main.tsx`
- `vite.config.ts`
- `package.json`