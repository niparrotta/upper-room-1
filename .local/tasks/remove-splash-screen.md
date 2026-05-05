# Remove Logo Splash Screen on App Open

## What & Why
The app currently shows a native logo/splash screen for 2 seconds every time it opens on iOS and Android. The user wants this removed so the app goes straight to the content on launch.

## Done looks like
- Opening the app on iOS or Android goes directly to the app content with no logo screen delay
- No visible splash animation or hold before the UI appears

## Out of scope
- Any web browser loading behavior
- The in-app loading spinner (small spinner while auth/data loads)

## Steps
1. **Disable the native splash screen** — In `capacitor.config.ts`, set `launchShowDuration` to `0` so the splash screen is dismissed immediately. Alternatively remove the SplashScreen plugin block entirely.
2. **Clean up the hide call** — In `client/src/main.tsx`, the `SplashScreen.hide()` call can be removed or kept harmlessly (calling hide on an already-hidden splash is safe and already catches the error), but remove it to keep the startup code clean.

## Relevant files
- `capacitor.config.ts`
- `client/src/main.tsx`
