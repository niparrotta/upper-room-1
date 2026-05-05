# Live Service UX Clarity & Onboarding Refinement

## What & Why
Polish the LIVE SERVICE experience in Sunday Room so first-time users immediately understand what to do, how to save verses, and that their church and pastor can be remembered for future Sundays. This is a UX clarity and onboarding pass — not a redesign. The dark navy and gold premium visual language is preserved throughout.

## Done looks like
- The header shows a contextual helper line "Set your church once. We'll remember it every Sunday." when church/pastor are empty
- The details button reads "Set Church" when fields are empty and "Edit Church" when either is filled
- When defaults are auto-filled, a single combined label reads "Using your saved church and pastor" near the header
- The Service Details modal removes "optional" from all labels, uses warmer placeholder text, and includes a "Save church and pastor for future Sundays" toggle
- The modal's main button reads "Save Details" when the toggle is off and "Save & Use Every Sunday" when on
- Saving church/pastor does NOT overwrite user defaults unless the toggle is on
- A first-time-only hint appears when entering LIVE SERVICE: "Tap or hold any verse to save it." — fades out automatically
- A first-time helper near the details button when no church is set: "Add your church and pastor so Sunday sessions feel personal."
- Saving a verse triggers a brief gold glow/pulse on the verse card and a 1-second "Saved" label before reverting to the bookmark icon
- Unsaving a verse has a subtle visual response; counts update immediately (already optimistic)
- The Follow Along instruction bar reads: "{BOOK} {CH} · {TRANSLATION} · TAP OR HOLD A VERSE TO SAVE"
- The "Verses From Today" empty placeholder reads: "Verses you save during service will appear here."
- The saved count badge animates in when it goes from 0 to 1
- The reflection textarea is visually more prominent (slightly brighter border, taller default, bolder label)
- "End Service" button is relabeled "Finish & Save This Sunday"
- Tapping "Finish & Save This Sunday" shows a brief "Saved for this Sunday" confirmation state before navigating to the recap
- All new strings are wired to i18n keys and the existing English translation file is updated

## Out of scope
- Redesigning the overall page layout or visual style
- Adding flashy animations or confetti effects
- Translations into Spanish/Italian (those are separate tasks)
- Changing the verse lookup or search flow
- Adding new backend API endpoints (use the existing `PUT /api/sunday-room/preferences` for saving defaults)

## Steps
1. **Header helper text and button label logic** — Add the conditional "Set your church once..." helper line under the "You are here with HIM" line. Change the details button label from "Details" to "Set Church" (no church/pastor) or "Edit Church" (either filled). Consolidate the two separate defaults-used labels into one: "Using your saved church and pastor".

2. **Service Details modal — warmer copy and save-as-default toggle** — Remove "optional" from all field labels. Update placeholder text to "Grace Community Church", "Pastor David", "The Prodigal Son". Add a checkbox/toggle "Save church and pastor for future Sundays". Change the main button text to "Save Details" (toggle off) or "Save & Use Every Sunday" (toggle on). On save, only call `PUT /api/sunday-room/preferences` when the toggle is on; otherwise update just the session via the existing PATCH.

3. **First-time user hints** — Add a first-time-only toast/overlay "Tap or hold any verse to save it." when entering LIVE SERVICE for the first time (use a new localStorage key, auto-fade after ~3 seconds). Add a first-time helper label near the details button when no church is set: "Add your church and pastor so Sunday sessions feel personal." — only shown once per device.

4. **Verse save/unsave visual feedback** — Add a brief gold glow/pulse CSS animation on the verse card when it transitions from unsaved to saved. Show a temporary "Saved" label on the bookmark button for ~1 second before settling into the saved BookmarkCheck state. Mirror a subtle fade-out feedback for unsave.

5. **Follow Along instruction bar** — Update the static "FOLLOW ALONG" label to a dynamic instruction bar that renders: "{BOOK} {CH} · {TRANSLATION} · TAP OR HOLD A VERSE TO SAVE" when a chapter is loaded, and a simpler guidance string when at the book-grid step.

6. **Verses From Today section** — Update empty placeholder text to "Verses you save during service will appear here." Animate the saved count badge with a subtle scale-in when the count goes from 0 to greater than 0.

7. **Reflection textarea prominence** — Slightly brighten the border, increase default rows, and make the section label bolder so the reflection area feels important rather than secondary.

8. **End Service → Finish & Save This Sunday** — Rename the button. On tap, show a brief "Saved for this Sunday" confirmation state (button text changes, check icon appears) for ~1 second before calling `onEnd` to navigate to the recap.

9. **i18n wiring** — Add all new/changed strings as keys in the English translation file. Ensure no hardcoded English strings remain for the changed copy.

## Relevant files
- `client/src/pages/SundayRoom.tsx:274-380`
- `client/src/pages/SundayRoom.tsx:384-436`
- `client/src/pages/SundayRoom.tsx:1182-1642`
- `client/src/pages/SundayRoom.tsx:835-948`
