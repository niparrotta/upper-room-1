# Redesign Gatherings Entry Flow

## What & Why
Replace the current "Follow Along" + "New Entry" buttons with a focused "Start Gathering" flow. The idea is that when a user is at church or a Bible study, they tap one button to enter a live gathering mode where verse search is the primary activity, and session metadata (church, pastor, type) is captured up front with smart defaults.

## Done looks like
- "Follow Along" button is removed from the Gatherings header
- "New Entry" button is renamed "Start Gathering"
- Tapping "Start Gathering" opens a setup step where the user fills in:
  - Church / Group name (pre-filled from their saved default)
  - Pastor / Speaker name (pre-filled from their saved default)
  - Gathering type / category (Church, Bible Study, Small Group, Prayer, Personal Reflection, Other, or custom — pre-filled from saved default)
  - A "Save as my defaults" toggle so future gatherings are pre-filled automatically
- After confirming setup, the user enters live "gathering mode" — a simple full-screen sheet with:
  - A verse search bar (keyword, topic, or reference) using the existing `/api/bible/search` endpoint
  - Search results list where each verse has actions: "Save to Gathering", "Save to Inner Room", "Share" (using the existing share menu)
  - Verses saved to the gathering appear in a running list below the search bar
  - An "End Gathering" button at the top that saves the session and closes the sheet
- Saved defaults persist to `sunday_user_preferences` (church name, pastor name, and category)
- The empty-state "New Entry" button in the list also reflects the new "Start Gathering" label

## Out of scope
- Rich text notes or AI recap (those remain in the existing detail/edit sheet)
- Audio Bible playback inside the gathering mode
- Editing past gatherings (unchanged)

## Steps
1. **Remove Follow Along button and rename New Entry** — Remove the Follow Along button and its `ReadAlongOverlay` trigger from the Gatherings header. Rename both "New Entry" button instances (header and empty state) to "Start Gathering". Update translation keys accordingly.

2. **Extend user preferences schema** — Add a `defaultCategory` column to `sunday_user_preferences` in `shared/schema.ts` so the gathering type is also remembered. Update the storage interface and preferences API endpoint to read/write this field.

3. **Setup step UI** — Build the first step of the new flow: a modal/sheet with church name, pastor name, and category fields pre-filled from the user's saved preferences. Include a "Save as my defaults" checkbox. On confirm, save preferences (if checked) and move to gathering mode, creating a new session record.

4. **Live gathering mode — verse search** — Build the gathering mode screen: a search input that calls `/api/bible/search`, displays results as a scrollable list, and lets the user tap to save a verse to the current gathering (`sunday_saved_verses`), to Inner Room, or to share it via the existing share menu component.

5. **Running verse list and End Gathering** — Show verses already saved to the gathering in a list below the search area. Add an "End Gathering" button that marks the session as ended (`endedAt`) and closes the sheet, returning the user to the Gatherings list.

## Relevant files
- `client/src/pages/Gatherings.tsx`
- `client/src/components/ReadAlongOverlay.tsx`
- `shared/schema.ts:552-608`
- `server/storage.ts`
- `server/routes.ts`
