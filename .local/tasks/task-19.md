---
title: Fix iOS white strip — set native WKWebView background color
---
# Fix iOS white strip at top and bottom (native WKWebView background)

## What & Why
The white strips visible at the top and bottom of the screen on iPhone are caused
by the native WKWebView layer showing through — not the web content layer. CSS
changes (html background, safe area insets) only affect the web layer and cannot
reach the native iOS view behind it.

Two specific causes:
1. The WKWebView native background color is white (default). It shows on page load,
   during scroll bounce, and in safe area regions not covered by web content.
2. iOS rubber-band overscroll (the bounce effect when you reach the top/bottom of
   a page) briefly reveals the native WKWebView canvas behind the web document.

## Changes required

### 1. capacitor.config.ts — add `ios.backgroundColor`
Add an `ios` block to the Capacitor config with `backgroundColor: '#081225'`.
This tells Capacitor to set the native WKWebView's background color to the dark
navy before any web content loads, so safe area regions and scroll bounce areas
are dark instead of white. This gets applied on the next `npx cap sync ios`.

```ts
ios: {
  backgroundColor: '#081225',
},
```

### 2. client/src/index.css — add overscroll-behavior: none
Add `overscroll-behavior: none` to the `html, body, #root` rule so iOS
rubber-band bouncing never reveals the native layer at all. This is a
belt-and-suspenders guard on top of the native background color fix.

## Done looks like
- No white strip visible at top (status bar / Dynamic Island area) on iPhone
- No white strip visible at bottom (home indicator area) on iPhone
- No white flash during page load
- No white bounce when overscrolling past top or bottom of any page
- User runs `npx cap sync ios` and rebuilds in Xcode — fix is visible immediately

## Files to change
- `capacitor.config.ts`
- `client/src/index.css`