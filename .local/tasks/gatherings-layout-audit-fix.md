# Fix Gatherings Tab Layout & Scroll

## What & Why
The Gatherings page has critical tab-wide layout breakage: rubber-band overscroll, broken background rendering, miscentered content, and overlay conflicts when sheets open. These are caused by layered conflicts between the `GatheringsLayout` wrapper in `App.tsx` and the Gatherings page's own self-contained layout logic. No features should change — this is a pure UI structure fix.

## Done looks like
- No rubber-band or bounce overscroll on the Gatherings tab (the content stays locked in place)
- Background gradient and ambient glow render correctly with no visible seams or flicker
- Content is correctly centered on both mobile and desktop (not offset by the sidebar on desktop)
- Opening/closing the detail or live-mode sheet does not cause the mobile nav to disappear or shift
- The page background stays behind the status bar on iOS without double safe-area padding pushing content too far down
- All existing features (filters, cards, sheets, live mode) still work as before

## Out of scope
- Any changes to features, data, or existing functionality
- Changing visual styles, colors, or spacing of content elements
- Any other page or layout

## Steps

1. **Remove double `min-h-dvh`** — The `GatheringsLayout` shell and the Gatherings page root div both independently set `min-height: 100dvh`. Remove the redundant one so there is only one scroll root. The Gatherings page should not need to establish its own `min-h-dvh` since the layout shell already does this.

2. **Consolidate background rendering** — The layout shell sets `background: '#080c18'`, then Gatherings puts a `fixed inset-0` gradient div on top with a negative-top offset. Remove the competing background from the layout shell and make the Gatherings page solely responsible for the background (fixed gradient + Ambient), or vice versa. Either way there must be exactly one source of truth for the background with no fighting layers.

3. **Fix double safe-area padding** — `GatheringsLayout` applies `pt-env-safe` to the content wrapper, which adds `env(safe-area-inset-top)` top padding. The Gatherings page also offsets its fixed background by `-env(safe-area-inset-top)` to undercut it. These cancel each other out incorrectly. Align them so the safe-area inset is applied once and consistently.

4. **Fix `body.overflow = 'hidden'` conflict in sheets** — `GatheringDetailSheet` and `GatheringModeSheet` set `document.body.style.overflow = 'hidden'` when open, which on iOS causes position:fixed elements (the mobile bottom nav) to disappear. Replace this with a more targeted approach — apply `overflow: hidden` or `overscroll-behavior: none` to the correct scroll container (the shell or page div), not the body.

5. **Fix desktop centering** — On `md:` and above, `app-content` applies `pl-64` to offset the sidebar. The Gatherings page then does `max-w-xl mx-auto` inside this shifted container, centering relative to the remaining space (not the full screen). Adjust the centering so content is visually centered within the content area (after the sidebar offset), which is the same behavior all other pages use via `AppLayout`.

## Relevant files
- `client/src/App.tsx:170-184`
- `client/src/pages/Gatherings.tsx:2850-2855`
- `client/src/pages/Gatherings.tsx:2829-2832`
- `client/src/pages/Gatherings.tsx:608-636`
- `client/src/pages/Gatherings.tsx:470-474`
- `client/src/index.css:320-386`
