# Fix iOS overscroll background gaps

## What & Why
When a user scrolls all the way up or down in the iOS app, a gap appears revealing an incorrect background. The root cause is two things: the native WKWebView background is transparent, and the iOS rubber-band bounce effect is active. The goal is to eliminate overscroll entirely so no gap is ever visible, and also fix the native background color as a fallback.

## Done looks like
- Scrolling all the way up or down in the iOS app stops at the content boundary — no bounce, no gap, no revealed background
- No white, grey, or off-color strips appear at the top or bottom of any screen under any scroll condition

## Out of scope
- Changes to the starfield or background image itself
- Any Android-side changes

## Tasks
1. **Disable overscroll bounce natively**: In `ViewController.swift`, after `applyBackground()` is called, set `webView?.scrollView.bounces = false` and `webView?.scrollView.alwaysBounceVertical = false`. This disables the iOS rubber-band scroll bounce at the native WKWebView level — the most reliable way to stop overscroll on iOS.

2. **Disable overscroll in CSS**: In `client/src/index.css`, add `overscroll-behavior: none` to `html` and `body`. This covers the web layer and also prevents the pull-to-refresh gesture from triggering.

3. **Fix native background color**: In `ViewController.swift`, change `UIColor.clear` to `UIColor(red:0.047, green:0.082, blue:0.157, alpha:1)` (which is `#0c1528`) for `view.backgroundColor`, `webView?.backgroundColor`, and `webView?.scrollView.backgroundColor`. This ensures that if any native background is ever briefly exposed, it matches the app's dark navy rather than showing a white or transparent gap.

## Relevant files
- `ios/App/App/ViewController.swift`
- `client/src/index.css`
