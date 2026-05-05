# Fix Gathering Detail Modal Layout & Scroll

## What & Why
The Gatherings entry detail modal has centering, hierarchy, and scroll issues on mobile. Content starts misaligned, the last verse is cut off by the bottom navigation, and the information order doesn't follow the expected hierarchy. This is a pure layout/spacing/scroll fix — no data, logic, translations, or API calls are changed.

## Done looks like
- Modal opens visually centered on screen (horizontally and vertically balanced)
- Content displays in the exact order: Date → Event Name → Location → Teacher Name → Notes → Saved Verses
- Users can scroll all the way to the last verse card without it being hidden behind the bottom navigation bar
- Bottom padding respects the iOS safe area inset so nothing is cut off on smaller iPhones
- Background page does not interfere with modal scroll
- Smooth scrolling on iOS (no stuck or locked states)
- Edit mode, delete confirmation, multilingual labels (English / Spanish / Italian), and verse tap interactions remain fully intact

## Out of scope
- Any changes to API calls, data fields, or database schema
- Adding new fields or concepts
- Swipe-to-close behaviour (separate task #257)
- Any feature changes to the edit form

## Steps
1. **Fix vertical centering and top spacing** — Adjust the outer wrapper so the modal sits properly centred on screen without feeling pushed down. Ensure balanced top and bottom margins relative to safe area insets.

2. **Fix `maxHeight` and bottom padding for scroll** — Update the modal container's `maxHeight` to correctly account for the bottom navigation height and iOS safe area inset bottom, so the last verse card is never clipped. Add sufficient `pb` (bottom padding) inside the scrollable content area.

3. **Reorder read-only view sections** — Rearrange the read-only content blocks inside `GatheringDetailSheet` to match the required order: Date → Event Name (messageTitle) → Location (groupName/churchName) → Teacher Name (pastorName) → Notes → Saved Verses. Each non-empty field is shown; empty fields are hidden cleanly with no orphan labels.

4. **Improve spacing and visual hierarchy** — Tighten or loosen spacing between sections so the layout feels balanced and scannable. Ensure equal left/right padding throughout.

5. **Verify scroll independence** — Confirm `overscroll-contain`, `touchAction: 'pan-y'`, and `-webkit-overflow-scrolling: touch` are all correctly applied so the modal body scrolls independently without the background page scrolling along with it.

## Relevant files
- `client/src/pages/Gatherings.tsx:446-944`
