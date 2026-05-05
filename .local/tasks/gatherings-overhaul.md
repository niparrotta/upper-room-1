# Sunday → Gatherings Feature Overhaul

## What & Why
Rename the "Sunday" tab to "Gatherings" across the entire app and replace the current Sunday Room page with a polished spiritual archive. Users should be able to save and organize entries from church services, Bible studies, small groups, prayer sessions, and personal reflections — all in a calm, elegant UI that matches the app's existing dark starry aesthetic with gold accents.

## Done looks like
- The bottom nav tab (mobile and desktop) shows "Gatherings" with no remaining "Sunday" label anywhere in the UI
- The route changes to `/gatherings`; old `/sunday-room` redirects gracefully
- The Gatherings page has a header ("Gatherings" / "Remember what God has shown you"), a control row with category filter pills, date sort toggle, and a "New Entry" button
- Six starter categories are available: Church, Bible Study, Small Group, Prayer, Personal Reflection, Other
- Entries appear as beautiful cards showing title, category, date, optional church/group name, and a short notes preview
- Entries can be created via a form with fields: title, category, date (auto-defaults today), church/group name (optional), pastor/speaker (optional), notes, and saved verses (optional)
- Entries are sortable by Newest / Oldest and filterable by category; filter state persists while on the page
- If no entries exist, a warm empty state is shown: "Your gatherings will appear here" with helper text and a "Create your first entry" CTA button
- The visual design preserves the dark starry aesthetic, premium card styling, gold accents, and refined spacing already used elsewhere in the app
- No existing saved session data is lost; the database migration maps existing `sunday_sessions` data forward cleanly
- Tasks #183, #184, #185, #190, #191, #192 (Sunday Room enhancements) are superseded by this task and should be cancelled

## Out of scope
- AI sermon summaries (architecture should be ready, but not built)
- Tags, church location lookup, or speaker history views
- Search across entries (field is noted as "if it can be added cleanly" — skip for now unless trivial)
- Any changes to Inner Room, Community, or other tabs

## Steps

1. **Schema migration** — Add a `category` column to `sunday_sessions` (text, nullable for backward compat) and a `group_name` column. These extend the existing table rather than replacing it. Write and register a new migration. Rename any internal references in `shared/schema.ts` insert/select types to `gathering_sessions` (or keep the table name and just alias types) so future code reads clearly. Keep existing data intact.

2. **Backend storage & routes** — Update `IStorage` and `server/storage.ts` to expose CRUD operations for the new fields (category, group_name). Add/update API routes in `server/routes.ts` to support listing gatherings with category and sort filters. Keep existing session endpoints functional.

3. **Rename nav and routing** — In `client/src/components/Navigation.tsx`, change the label from "Sunday" to "Gatherings" in both desktop `navLinks` and `MobileBottomNav`. In `client/src/App.tsx`, update the lazy import and route path to `/gatherings`; add a redirect from `/sunday-room` to `/gatherings` so old links don't 404.

4. **Gatherings page — header and controls** — Create (or replace) `client/src/pages/Gatherings.tsx`. Build the top section: page title "Gatherings", subtitle "Remember what God has shown you", and a control row containing category filter pills (All + 6 categories), a Newest/Oldest sort toggle, and a "New Entry" button. Wire filter and sort state locally with `useState`; persist within the page session.

5. **Entry cards and list** — Build a scrollable list of entry cards below the controls. Each card displays: title, category badge, date, optional church/group name, and a short notes preview. Cards should use the premium dark card styling consistent with the rest of the app. Group cards by month if the list is long enough to warrant it. Wire the list to the API with TanStack Query, passing the active category and sort params.

6. **New entry form** — Build a bottom sheet or modal form triggered by the "New Entry" button. Fields: title (required), category (required, dropdown or pill select), date (date picker, defaults to today), church or group name (optional), pastor/speaker (optional), notes (textarea). On submit, POST to the API and invalidate the gatherings query cache. Keep the form visually calm — generous spacing, soft borders, no harsh dividers.

7. **Empty state** — When the query returns zero entries, show the warm empty state: title "Your gatherings will appear here", helper text "Save church messages, Bible studies, and moments from your walk.", and a "Create your first entry" button that opens the new entry form.

8. **Sweep remaining "Sunday" wording** — Search the codebase for any remaining visible "Sunday Room" or "Sunday" UI strings (page titles, toast messages, aria-labels, translation files, meta tags) and update them to "Gatherings" or remove them. Do not rename database table columns beyond what step 1 covers.

## Relevant files
- `client/src/components/Navigation.tsx`
- `client/src/App.tsx`
- `client/src/pages/SundayRoom.tsx`
- `shared/schema.ts`
- `server/storage.ts`
- `server/routes.ts`
