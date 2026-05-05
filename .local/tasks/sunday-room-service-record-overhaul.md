# Sunday Room & Service Record Overhaul

## What & Why
A comprehensive redesign of the Sunday Room feature to make saved church sessions feel more meaningful, spiritually warm, and easier to understand and edit. This covers: schema additions for new fields and user preferences, improved list screen UX, a fully redesigned service record detail page, a warm post-service reflection experience, and "Save as default" support for church and pastor names.

## Done looks like
- The Sunday Room list screen shows clearer metadata on past session cards (church primary, pastor secondary, sermon tertiary) with warm verse count wording ("4 verses that spoke to you") and clear tap affordances
- The active service card shows helpful copy when church or pastor is missing ("Add your church and pastor")
- The service record detail page has an editable header with visible pencil/edit affordances for church name, pastor name, sermon title, and theme — users never have to guess these are editable
- Tapping an edit icon opens a clean inline editor or bottom sheet that saves smoothly
- Each editable field shows a meaningful placeholder when empty
- A "Save as default" option appears when editing church name or pastor name
- New Sunday sessions auto-fill church and pastor from the user's saved defaults, with a subtle "Using your saved church" label
- A "Theme" field appears on the service record for user-entered or auto-suggested theme
- A featured "Key Verse" card sits above the rest of the saved verses — users can mark any saved verse as the key verse, defaulting to the first
- The notes section is relabeled "What spoke to you" and moved above the full verse list
- A soft completion moment appears at the bottom of the service record page
- A one-time first-use tooltip explains the defaults feature
- A helper caption "Your church and pastor can be edited anytime" appears on the service record
- All wording throughout uses warm, spiritually meaningful language
- The premium dark navy and gold design language is preserved

## Out of scope
- AI recap changes (summary, themes, weeklyAction, prayer sections are unchanged)
- Changes to the verse lookup / search flow (those are covered in other tasks)
- Any changes to other pages outside the Sunday Room feature

## Steps
1. **Schema additions** — Add `theme` (text) and `keyVerseId` (integer, nullable) columns to `sunday_sessions`. Create a new `sunday_user_preferences` table with `userId`, `defaultChurchName`, and `defaultPastorName`. Add insert schema, insert type, and select type for the new preferences table. Run migrations.

2. **Storage & API layer** — Add storage methods for getting/setting `SundayUserPreferences`. Add a `PATCH /api/sunday-room/sessions/:id` endpoint for updating `churchName`, `pastorName`, `messageTitle`, `theme`, `notes`, and `keyVerseId` on an existing session. Add `GET /api/sunday-room/preferences` and `PUT /api/sunday-room/preferences` endpoints for default church/pastor preferences. Update `POST /api/sunday-room/sessions` to auto-fill `churchName` and `pastorName` from saved defaults when not provided.

3. **Sunday Room list screen improvements** — On the active service card, detect when `churchName` or `pastorName` is missing and show "Add your church and pastor" / "Continue setting up this service" helper copy. On past session cards, restructure the metadata to show church name as the primary line, pastor as secondary, sermon title as tertiary. Change verse count pill text to "X verses that spoke to you". Add subtle hover/press feedback to past session cards.

4. **Service record header & editable fields** — Redesign the top of the service record detail view as a header card showing date, church name, pastor name, sermon title, theme, and saved verse count. Show a pencil icon or "Edit" button beside each editable field (church, pastor, sermon title, theme). Add the helper caption "Your church and pastor can be edited anytime" directly beneath the header card. Empty fields show meaningful placeholders.

5. **Edit interaction & Save as default** — Implement the edit flow: tapping a pencil/edit button opens an inline editor or a mobile-friendly bottom sheet with a text input, a "Save" button, and (for church and pastor) a "Save as default" checkbox or secondary button. Saving without "Save as default" only updates that session. "Save as default" also calls the preferences endpoint. On load, if defaults were used to pre-fill, show a subtle "Using your saved church" / "Using your saved pastor" label.

6. **Theme & Key Verse sections** — Add a "Theme" input section near the top of the service record. Add a "Key Verse" feature: users can tap a star or "Mark as key verse" on any saved verse card; the chosen verse renders in a larger, more prominent card above the rest. Default to the first saved verse if none is selected.

7. **Reflection layout & warm wording** — Reorder the service record layout: header card → helper caption → theme → key verse → "What spoke to you" (notes, formerly "Personal Notes") → full "Saved Verses" list → soft completion card at the bottom. Replace all cold mechanical wording with warm labels throughout ("4 verses that spoke to you", "What spoke to you", etc.).

8. **First-use onboarding tooltip** — Track whether the user has seen the Sunday Room defaults tooltip (via localStorage or the preferences table). On first visit, show a one-time subtle tooltip or banner: "Set your church and pastor once, and we'll remember them for future Sundays." Dismiss on tap and never show again.

## Relevant files
- `shared/schema.ts:549-600`
- `client/src/pages/SundayRoom.tsx`
- `server/routes.ts:3024-3312`
- `server/storage.ts`
