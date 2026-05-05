# Read-Along Fully Immersive Experience

## What & Why
When the read-along toggle is turned on in either the Audio Bible (Library) or Today's Reading (Home), the experience must become truly immersive: the text fills the entire screen, all surrounding app chrome disappears, the view reliably follows the audio, and the visual style is consistent and polished. Currently the overlay has several issues that break the immersive feel — the mobile nav shows through, auto-scroll breaks on any accidental touch making the view feel "stuck," the background changes jarringly, and floating buttons clutter the text.

## Done looks like
- Toggling read-along ON in Audio Bible (Library) shows only the verse text — all other UI (book art, player controls, chapter nav, headers) is hidden behind a full-screen overlay with proper z-index above mobile nav and mini player
- Toggling read-along ON in Today's Reading (Home) does the same — the daily reading card, header, and all surrounding UI are fully covered
- The active verse reliably scrolls to center screen as the audio plays — auto-follow does not break on accidental touch; instead, it resumes automatically after a few seconds of no user scroll input
- The background is visually consistent with the rest of the app (matches the star/gradient background rather than switching to a jarring flat color)
- Two small floating buttons (Center on current verse, Back to top) auto-hide when not needed and auto-show when appropriate, keeping text clean
- The GlobalMiniPlayer is visible during read-along on both pages, sitting at the correct z-level above the overlay
- The mobile bottom navigation is fully hidden behind the overlay (not bleeding through)
- Toggling read-along OFF returns both pages to their exact normal layout with no visual artifacts

## Out of scope
- Changing how verse timing sync or highlighting logic works
- Changing the mini player's visual design
- Any changes to playback controls or audio logic

## Tasks
1. **Fix full-screen overlay z-index and nav suppression** — Ensure the overlay's z-index is definitively above the mobile bottom nav and GlobalMiniPlayer in both Library and Home. Hide the bottom nav while read-along is active (restore it on toggle off). Fix any z-index or stacking context issues that allow page chrome to bleed through.

2. **Fix auto-follow "stuck" behavior** — Replace the current "any scroll = kill autoFollow permanently" logic with a smarter debounce: when the user scrolls manually, pause auto-follow, then automatically resume it after 3–4 seconds of scroll inactivity. The floating "Center on current verse" button should always be available regardless of autoFollow state. Remove the condition that hides it when autoFollow is already on.

3. **Fix background visual consistency** — The read-along overlay currently uses a flat `hsl(var(--background))` background that clashes with the star/gradient background of the rest of the app. Update the overlay to use the same background treatment (matching `--background` as defined for the current theme, or passing through the fixed background rather than covering it with an opaque flat color).

4. **Fix bottom padding dead zone** — The excessive bottom padding in the verse container (currently ~196px+) cuts off the last few verses. Recalculate it so the final verse can scroll to center without leaving a large empty void.

5. **Show mini player during read-along on Home** — The GlobalMiniPlayer currently hides itself on the Home (`/`) route. Add a read-along active signal so the mini player renders on Home when read-along is on, positioned above the overlay.

6. **Floating buttons polish** — Auto-hide the floating action buttons after a few seconds of inactivity (fade out), and fade them back in on any touch or scroll. This keeps the text clean while keeping the controls accessible.

## Relevant files
- `client/src/pages/Library.tsx`
- `client/src/pages/Home.tsx`
- `client/src/components/GlobalMiniPlayer.tsx`
- `client/src/contexts/GlobalAudioContext.tsx`
- `client/src/lib/verseTimingEngine.ts`
