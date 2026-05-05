# Gatherings Live Session Redesign

## What & Why
Completely redesign the Gatherings / Sunday Room feature into a fast, real-time "live session" companion for church, Bible study, and prayer. The current flow is too form-heavy and slow. The new experience follows a single principle: Open → Search → Capture → Continue listening. No blocking forms, no delays — just instant access to note-taking and verse lookup.

## Done looks like
- Tapping "Start Gathering" immediately creates a draft session and navigates to the live screen with the notes editor focused — no form shown first
- The live session screen has a large notes editor (auto-saving), a "Saved Verses" list below it, and a sticky "Search Scripture" button at the bottom
- Tapping "Search Scripture" opens a full-screen overlay with the keyboard already up; typing a reference (e.g. "John 3:22", "Romans 8") returns results instantly using the existing lookup system
- Tapping a verse in search results shows actions: "Add to Gathering" (primary), "Add Note", "Share", "Send to Inner Room" — reusing existing verse action logic
- "Add to Gathering" appends the verse to the session's saved-verses list and dismisses the overlay, returning the user to the session with no page navigation
- Each saved verse in the session shows its reference and a short text preview; tapping expands it and reveals individual verse actions
- A "Details" button opens an optional slide-up panel for Category, Church Name, Pastor Name, Location, and Tags — hidden by default, never blocking
- All changes (notes, title, category, verses) auto-save continuously; no save button required
- On exit, the session is kept as a draft; it only appears in the archive feed if it has at least one saved verse OR meaningful notes — empty untitled sessions never pollute the list
- The archive list (Gatherings page) shows the same category filter pills and sort controls as before, but now reflects the draft/saved distinction

## Out of scope
- AI-generated recap feature (existing functionality preserved, not changed)
- Push notifications related to gatherings
- Sharing an entire gathering session externally

## Steps
1. **Schema & API: add status + title, relax required fields** — Add a `status` column (`draft` | `saved`) and a `title` column to `sunday_sessions`. Make `churchName` nullable so sessions can be created with no required fields. Add a `PATCH` field to toggle status to `saved`. Update the session-list endpoint to filter out sessions where `status = 'draft'` AND `notes` is empty AND the verse count is zero (so empty drafts stay hidden).

2. **"Start Gathering" — instant session creation** — On the Gatherings page, when the user taps "Start Gathering", immediately `POST /api/sunday-room/sessions` with defaults (category = Church, date = now, status = draft) and navigate straight to the live session screen, passing the new session ID. Remove any pre-session form or modal.

3. **Live Session screen layout** — Redesign the `SundayRoom.tsx` live view into three zones: (a) a minimal top bar with a category pill, auto date, optional inline title input, and a "Details" button; (b) a main scrollable body with a large auto-expanding notes textarea (auto-saves on change with debounce) and a "Saved Verses" collapsible list below it; (c) a sticky bottom bar with a single large "Search Scripture" primary button. Use the app's existing dark UI style and large tap targets throughout.

4. **Saved Verses list** — Below the notes editor, render the session's saved verses as a vertical list. Each row shows the reference and a one-line text preview. Tapping a row expands it to show the full verse text and action buttons: Share, Send to Inner Room, Add Note. Pull verses from the existing `/api/sunday-room/sessions/:id/verses` endpoint and invalidate on add.

5. **Scripture Search overlay** — Tapping "Search Scripture" opens a full-screen modal overlay (does not navigate away from the session). The overlay auto-focuses a text input and opens the keyboard. As the user types a reference or keyword, it queries the existing `/api/sunday-room/lookup` endpoint (and keyword search if available). Results render in a scrollable list. Tapping a result shows an action sheet with: "Add to this Gathering" (primary, highlighted), "Add Note", "Share", "Send to Inner Room". Tapping "Add to this Gathering" calls `POST /api/sunday-room/sessions/:id/verses`, closes the overlay, and scrolls the Saved Verses list to the new entry.

6. **Details panel** — Add a bottom-sheet panel (slide-up drawer) triggered by the "Details" button. It contains: Category selector (same pill options as archive), Church Name, Pastor Name, Location, and Tags inputs. Each field auto-saves on blur. Panel can be dismissed at any time without losing data.

7. **Draft lifecycle & archive filter** — On exit from the live session (back navigation), keep the session as a draft. On the Gatherings archive page, apply the empty-draft filter so only sessions with notes or saved verses are shown. Optionally show a "Resume" entry at the top of the archive for an in-progress draft so users can return to it.

## Relevant files
- `client/src/pages/SundayRoom.tsx`
- `client/src/pages/Gatherings.tsx`
- `shared/schema.ts:549-600`
- `server/routes.ts`
