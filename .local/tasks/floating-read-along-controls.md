# Floating Read-Along Playback Controls

## What & Why
When read-along mode is active in the Audio Bible (Library page), the playback controls (play/pause, rewind, forward, seek bar) sit at the top of the page. As the user scrolls down through the verse text, the controls disappear off-screen. The user must scroll all the way back up to play, pause, or seek — breaking the reading experience.

A compact floating controls bar should appear at the bottom of the screen once the user scrolls past the top player card, so they can control playback without leaving the text.

## Done looks like
- When read-along is ON and the user scrolls past the hero/player card, a compact floating bar appears near the bottom of the screen (above the mini player / nav bar)
- The floating bar includes: rewind 15s, play/pause, forward 15s, and a seek slider
- The floating bar is dismissible or auto-hides when the user scrolls back up to where the player card is visible
- The existing floating "return to live verse" and "scroll to top" buttons still work and do not visually conflict with the new bar
- The bar accounts for iOS safe-area insets and the mini player height so nothing is obscured
- Works in both the Audio Bible (Library) and Today's Reading read-along views if both share this pattern (check Home.tsx too)

## Out of scope
- Redesigning the hero player card itself
- Adding new playback features (speed control, etc.)
- Changing behavior when read-along is OFF

## Tasks
1. **Detect scroll past hero card** — Use an IntersectionObserver (or scroll event) on `playerControlsRef` to track when the hero card is scrolled out of view. Expose a boolean state flag (e.g. `playerOutOfView`) that drives the floating bar visibility.

2. **Build floating controls bar** — When `readAlongEnabled && playerOutOfView`, render a fixed-position compact bar at the bottom of the screen. It should contain rewind 15s, play/pause, forward 15s, and a seek slider. Use `position: fixed`, account for `var(--mobile-nav-height)` and `env(safe-area-inset-bottom)` so it sits above the mini player and nav. Style it consistently with the existing floating buttons (backdrop blur, card background, border).

3. **Adjust existing floating pill positions** — Shift the existing "return to live verse" and "scroll to top" buttons upward when the floating bar is visible so they don't overlap it.

4. **Apply same fix to Home.tsx read-along if applicable** — Check whether the Today's Reading page (Home.tsx) has the same read-along layout and apply the same floating controls treatment if so.

## Relevant files
- `client/src/pages/Library.tsx`
- `client/src/pages/Home.tsx`
