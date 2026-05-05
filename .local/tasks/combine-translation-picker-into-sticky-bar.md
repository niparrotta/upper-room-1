# Combine translation picker into sticky bar + fix back button style

## What & Why
After the sticky back button was added to the SRReadAlongPanel (task #202), two issues remain:
1. The back button pill uses a plain dark translucent style that doesn't match the read-along floating buttons (which use the app's primary color tint with a glowing border and backdrop blur).
2. The translation picker sits in a separate header row below the sticky bar, wasting vertical space and splitting the two controls.

Both should be fixed together: restyle the back button to match the read-along floating button aesthetic, and move the translation picker into the same sticky row as the back button so the panel has a single, unified navigation strip.

## Done looks like
- The sticky back bar button matches the visual style of the read-along floating buttons: primary-color tinted background (`hsl(var(--primary) / 0.15)`), primary-color border (`hsl(var(--primary) / 0.28)`), `backdrop-blur-md`, box shadow, and the icon/text tinted in the primary color — exactly like the recenter button in `FullScreenReadAlongOverlay`.
- The sticky bar contains both the "← Back" pill (left) and the translation picker (right) in a single sticky row.
- The separate header row below the sticky bar that previously held only the translation picker is removed.
- Both controls remain fully functional.

## Out of scope
- Any other UI changes to the Sunday Room page.

## Steps
1. **Restyle the back button** — Update the inline styles on the back button pill in `SRReadAlongPanel` to use `hsl(var(--primary) / 0.15)` background, `hsl(var(--primary) / 0.28)` border, `0 2px 12px hsl(220 50% 5% / 0.35)` box-shadow, `backdrop-blur-md`, and the arrow icon colored `hsl(var(--primary) / 0.80)` — matching the recenter button in `FullScreenReadAlongOverlay`.
2. **Merge translation picker into the sticky bar** — Move the translation picker button from the separate header row into the sticky bar div, aligned to the right, and remove the now-empty separate header row.

## Relevant files
- `client/src/pages/SundayRoom.tsx:830-910`
- `client/src/components/FullScreenReadAlongOverlay.tsx:356-376`
