---
title: Fix iOS bottom nav floating
---
# Fix iOS Bottom Nav Floating

## What & Why
The mobile bottom nav uses `position: fixed` which iOS WKWebView handles unreliably during scroll and rubber-band bouncing, causing the nav to visually float above empty space. The fix is to restructure the app shell into a flex column so the content scrolls inside its own container and the nav sits naturally at the bottom without needing to be fixed.

## Done looks like
- Bottom nav is always locked to the bottom of the iPhone screen
- Nav never floats or drifts during scroll
- Starfield background still fills the full screen behind all content
- Safe area insets (notch top, home indicator bottom) are correctly handled
- All pages scroll normally within the content area

## Out of scope
- Any page-level background color changes
- Desktop sidebar navigation (unchanged)
- Audio player positioning

## Tasks
1. **Restructure app shell layout** — Change the app shell from `min-h-screen` with a fixed nav to a full-height flex column where the main content area is `flex-1 overflow-y-auto` and the mobile nav is a natural bottom element (not fixed). Remove the fixed positioning from the mobile bottom nav.

2. **Preserve safe area handling** — Ensure the top safe area inset (notch) still pads the content and the bottom safe area inset (home indicator) still pads the nav, without any separate dark cap divs.

3. **Verify mini player and scroll behavior** — Confirm the mini audio player still positions correctly above the nav, and content scrolling does not reveal wrong background colors.

## Relevant files
- `client/src/App.tsx`
- `client/src/components/Navigation.tsx`
- `client/src/index.css`