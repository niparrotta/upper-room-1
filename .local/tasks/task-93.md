---
title: Fix mobile bottom nav bar alignment
---
# Fix Mobile Bottom Nav Bar Alignment

## What & Why

The mobile bottom navigation bar (`MobileBottomNav`) has two alignment problems affecting iOS and Android users:

1. **Both platforms**: There is visible unused space below the nav bar icons. This is caused by the `paddingBottom: env(safe-area-inset-bottom, 0px)` being applied to the nav element — it correctly fills the home-indicator/gesture-bar zone, but the background color sometimes does not cover the full physical bottom edge, leaving a visible gap. Additionally, the `.mini-player-position` CSS uses `env(safe-area-inset-bottom, 20px)` — the 20px fallback incorrectly adds extra bottom space on Android devices that report no safe-area inset (the correct fallback is 0px).

2. **Android only**: The first tab/link has a visually larger bottom offset than the others. This is likely caused by the first link's active state (`fill-current` on the Play icon) rendering at a slightly different bounding box on Android Chrome, combined with `flex justify-around items-center` not compensating for item height differences. Adding `flex: 1` (equal share of horizontal space) and a fixed minimum height to each nav item will enforce consistent layout across all tabs.

## Done looks like

- On iOS: nav bar is flush with the physical bottom of the screen with no visible gap below the icons or below the nav background
- On Android: nav bar is flush with the bottom, all five tabs have identical visual spacing and no extra offset on any single tab
- Mini player sits correctly above the nav bar with no extra gap on Android (where `env(safe-area-inset-bottom)` is 0)
- Desktop sidebar layout is unaffected

## Out of scope

- Changing the nav items themselves (icons, labels, routes)
- Any Swift/native iOS changes
- Onboarding or other page layouts

## Tasks

1. **Fix nav bar bottom coverage** — Remove the redundant `width: 100%` inline style from the nav element (already covered by `left: 0, right: 0`). Add an explicit `minHeight` that guarantees the bar's background covers from the content to the physical screen bottom including safe area. Ensure the bar background reaches the physical bottom on all devices.

2. **Fix equal tab layout on Android** — Change the inner flex container from `justify-around` with no per-item flex to one where each link takes `flex: 1` with `justify-center` content alignment, so every tab occupies exactly the same horizontal area regardless of icon active state or badge presence. Add consistent `min-height` / `height` to each link item so vertical centering is identical across all tabs.

3. **Fix mini-player bottom offset fallback** — In `index.css`, change `.mini-player-position`'s `env(safe-area-inset-bottom, 20px)` to `env(safe-area-inset-bottom, 0px)` so devices without a system gesture bar (most Androids) don't get an unneeded 20px gap between the mini player and the nav bar.

## Relevant files

- `client/src/components/Navigation.tsx:151-258`
- `client/src/index.css:358-361`
- `client/src/App.tsx:206-254`