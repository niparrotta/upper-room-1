# Gathering Opens With Search Centered

## What & Why
When a user starts a new gathering, the screen should look like the reference design: a session header at the top (title, date, Details button), the Bible search front and center as the main body under a "Follow Along" label, and saved verses below. Currently the search opens as a full-screen overlay that hides the header, and users must pass through a multi-field setup form before reaching it at all. Both friction points should be removed.

## Done looks like
- Tapping "Start Gathering" creates the session instantly with defaults (today's date, Church category) and skips the setup form entirely
- The resulting screen shows the session header (gathering type label, date, "Details" button) at the top
- Below the header is a "Follow Along" section containing the search bar, Old/New Testament toggle, and the book grid — all visible without any tap required
- A "Verses from Today" section lives beneath the book grid and fills in as verses are saved
- The session details (title, category, notes) remain editable via the "Details" button in the header
- There is no full-screen search overlay covering the header; the search is always embedded in the page

## Out of scope
- Changing the design of the detailed session notes view
- Removing the detail view for past sessions

## Steps
1. **Inline session creation** — When "Start Gathering" is tapped, create the session immediately using saved preferences or defaults (empty title, Church category, today's date), bypassing the `StartGatheringSetup` form component. Show a brief loading state on the button while the session is being created.
2. **Restructure the gathering session view** — Replace the current layout (notes textarea as the main body + search as a full-screen overlay) with the reference layout: a fixed header row at the top showing the gathering label, date, and Details button; a scrollable body containing a "Follow Along" card with the embedded search bar, Old/New Testament toggle, and book grid; and a "Verses from Today" section at the bottom of the scroll area.
3. **Remove the full-screen search overlay behavior** — The `ScriptureSearchOverlay` should no longer cover the header. Book → chapter → verse navigation happens inside the embedded "Follow Along" card, scrolling within that same screen.
4. **Details sheet** — Tapping "Details" opens an edit sheet for the session's title, category, notes, and other metadata, keeping that editing path accessible without it being the first thing users see.

## Relevant files
- `client/src/pages/Gatherings.tsx`
- `attached_assets/IMG_9259_1776885000517.PNG`
