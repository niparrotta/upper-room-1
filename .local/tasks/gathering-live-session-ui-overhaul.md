# Live Gathering Session UI & Copy Overhaul

## What & Why
Improve the live Gathering session page so first-time users immediately understand what to do — search a verse, save it, take notes, and end the Gathering. The page needs clearer copy, better section labels, improved visual hierarchy, and contextual helper text throughout, without changing any existing functionality, routes, state, or backend logic. All new text must be added in all three supported languages (English, Spanish, Italian) using the existing i18n structure.

## Done looks like
- A helper line appears beneath the session date reading "Follow along, save verses, and take notes during the message" (and translations) — subtle but visible
- The Details button has a small supporting line explaining what it does
- The Follow Along section label, search placeholder, and empty-state helper text are updated and translated
- When a verse is tapped and saved, a brief inline confirmation "Saved to this Gathering" (and translations) appears near the verse or the Saved Verses section, then fades out — no new backend logic
- The Notes section title reads "Notes", the placeholder reads "Notes from the message...", and a subtle helper line "Write down key points as you listen" appears above/below the textarea (all translated)
- The Saved Verses section title reads "Saved in this Gathering", and the empty state reads "Saved verses will appear here when you tap them above" (all translated)
- The Details modal field labels and placeholders are updated to Group Name / Location / Teacher Name with appropriate examples (all translated)
- Page sections are ordered: top bar → title/date → helper line → Details button → Follow Along → Notes → Saved in this Gathering, with clear spacing between sections
- All 13 new translation keys are present in the English, Spanish, and Italian sections of i18n.ts
- All existing functionality (back, end session, details save, verse search, verse save, notes save, nav) is confirmed working
- No other pages or tabs are affected

## Out of scope
- Changes to Inner Room
- Changes to the landing page, onboarding, or any non-Gathering screen
- New backend routes or storage changes
- Changing the visual design language (colors, card styles, button treatments)
- Changing how verse selection/saving logic works

## Steps
1. **Add all new translation keys to i18n.ts** — In the `sundayRoom` block for each of the three languages (en ~line 1104, es ~line 2537, it ~line 3965), add keys for: `liveSessionHelper`, `detailsHelper`, `searchPlaceholderNew`, `searchHelper`, `savedToGathering`, `notesTitle`, `notesPlaceholderNew`, `notesHelper`, `savedInGatheringTitle`, `savedInGatheringEmpty`, `groupNameLabel`, `locationLabel`, `teacherNameLabel`, and their matching placeholders. Use exact strings from the spec.

2. **Update the session header in LiveSessionView** — Beneath the date line and above the main content area, add the `liveSessionHelper` translated string as a subtle muted text element. Keep the existing title and date rendering intact.

3. **Update the Details button area** — Directly below the existing Details button (around line 1686 of SundayRoom.tsx), add a small muted supporting line using the `detailsHelper` translation key. Do not alter the button or the modal trigger logic.

4. **Refine the Follow Along section** — Update the section label to use the existing `sundayRoom.followAlong` key (already mapped), update the search field placeholder to the new `searchPlaceholderNew` key, and add the `searchHelper` text below the search input when the field is empty and no results are shown. Keep all expand/collapse, search, and result rendering behavior unchanged.

5. **Add verse-saved inline confirmation** — After a verse is successfully saved (in the `saveVerseMutation` onSuccess callback around line 1460), show a brief toast or inline indicator using the `savedToGathering` translation key. Use the existing toast system or a simple timed state flag — do not introduce new backend calls.

6. **Refine the Notes section** — Update the section heading to `notesTitle`, the textarea placeholder to `notesPlaceholderNew`, and add a muted helper line (`notesHelper`) above or below the textarea. Preserve the existing `handleNotesBlur` save-on-blur behavior completely.

7. **Refine the Saved Verses section** — Update the section title to `savedInGatheringTitle` and the empty-state text to `savedInGatheringEmpty`. Keep existing verse rendering logic intact.

8. **Update the Details modal field labels and placeholders** — In the `ServiceDetailsSheet` component (lines 274–488 of SundayRoom.tsx), replace the Church / Pastor / Message Title labels and placeholders with Group Name / Location / Teacher Name using the new translation keys. Preserve the save-on-blur behavior and all persistence logic.

9. **Improve page hierarchy and spacing** — Without altering functionality, review the section ordering in `LiveSessionView` to match: top bar → title/date → helper line → Details → Follow Along → Notes → Saved in this Gathering. Add consistent spacing between sections using existing spacing utilities.

10. **Verify and validate** — Confirm back button, end session, details save, search, verse tap-to-save, notes save, and saved verses display all work correctly. Confirm no other pages were modified. Check for mobile overflow, text wrapping, or touch target issues in all three languages.

## Relevant files
- `client/src/pages/SundayRoom.tsx:274-488`
- `client/src/pages/SundayRoom.tsx:1362-1900`
- `client/src/lib/i18n.ts:1104-1200`
- `client/src/lib/i18n.ts:2537-2640`
- `client/src/lib/i18n.ts:3965-4070`
