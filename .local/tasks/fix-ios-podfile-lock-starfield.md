# Fix iOS starfield pull-down on fresh Xcode build

## What & Why
On a fresh Xcode download and build, the starfield background is not anchored — scrolling up pulls the background down and exposes the navy blue behind it. The working TestFlight build does not have this issue. The root cause is a missing `Podfile.lock` in the repo: without it, every fresh `pod install` pulls whatever Capacitor version is latest that day, which may handle WKWebView scroll behavior differently from the version used in the working build. The fix is to lock the Capacitor version and reinforce the native overscroll prevention.

## Done looks like
- A fresh Xcode build (`pod install` + build) produces the same scroll behavior as the working TestFlight build
- Scrolling up on any screen does not pull the starfield background down or reveal navy blue behind it
- `Podfile.lock` is committed to the repo so every developer and every build uses the exact same Capacitor version

## Out of scope
- Changes to the starfield image or CSS styling
- Android platform changes
- Any backend or web code changes

## Tasks
1. **Generate and commit Podfile.lock** — Inside `ios/App/`, run `pod install` to generate a `Podfile.lock` that records the exact version of Capacitor and every other pod currently installed. Commit this file so future Xcode builds use identical versions.

2. **Reinforce overscroll prevention in ViewController.swift** — Ensure `bounces`, `alwaysBounceVertical`, `alwaysBounceHorizontal`, and `contentInsetAdjustmentBehavior` are all set correctly in both `viewDidLoad` and `viewDidAppear` so newer Capacitor versions cannot override or reset them.

3. **Add overscroll-behavior CSS as a web-layer safety net** — In `client/src/index.css`, ensure `overscroll-behavior: none` is set on both `html` and `body` so the web layer also blocks any pull gesture regardless of Capacitor version.

## Relevant files
- `ios/App/Podfile`
- `ios/App/App/ViewController.swift`
- `ios/App/App/AppDelegate.swift`
- `client/src/index.css`
