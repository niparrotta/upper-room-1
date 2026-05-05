# Sunday Room Tab

## What & Why
Add a new main tab called "Sunday Room" — a live sermon companion for church use. Users can follow the Bible live during a sermon, save verses to a specific Sunday session, add short notes, and later review a clean record of what was preached, including an AI-generated recap. This feature should feel sacred and calm, visually consistent with the rest of the app (dark navy background, gold accents, premium feel).

## Done looks like
- A new "Sunday Room" tab appears in both the desktop sidebar and mobile bottom nav, positioned between Friends and Profile
- Tapping the tab shows: the active session if one is running, a "Start today's service" button, and a list of past Sundays below
- Users can start a service by entering church name, date (defaults to today), optional message title and optional pastor name
- Inside an active session, there is a prominent "Go to verse" input — typing a reference like "John 3:16" or "Romans 12" jumps directly to that passage using the existing Bible API
- Bible text displays in large, readable type with clear verse numbers; tapping a verse saves it to the current session with one tap; long-pressing opens an optional note input
- A "Saved this service" panel shows all saved verses in real time with reference and note preview
- A "What stood out today?" text area captures quick freeform notes
- Users can end the service, which transitions to a summary screen showing church name, date, saved verse count, and a "Create today's recap" button
- The AI recap generates a short sermon summary from saved verses and notes, with sections: What was preached, Key themes, Carry this into the week, and Prayer
- Past Sundays are listed in reverse chronological order with date, church name, verse count, and recap indicator
- Tapping a past Sunday opens a full detail view showing all saved verses, notes, and the recap
- All data is persisted per user in the database

## Out of scope
- Multi-language support for Sunday Room strings (English only for now)
- Push notifications or Monday reminders
- Search across all sermon verses
- Leader notes or shared sessions
- Wednesday Bible study / small group / retreat session types (data model should be forward-compatible, but only Sunday sessions are implemented)

## Steps
1. **Data model** — Add two new tables to `shared/schema.ts`: `sundaySessions` (id, userId, churchName, date, messageTitle?, pastorName?, notes?, summary?, themes?, weeklyAction?, prayer?, createdAt, updatedAt) and `sundaySavedVerses` (id, sessionId, reference, book, chapter, verseStart, verseEnd?, text, note?, tag?, savedAt). Include insert schemas and inferred types.

2. **Database migration** — Push the new schema to the database using `db:push` so the tables are created.

3. **Storage layer** — Add CRUD methods to `server/storage.ts` and its interface for: creating/getting/listing/ending sessions per user, adding/updating/deleting saved verses per session.

4. **Backend API routes** — Add `/api/sunday-room/sessions` (GET list, POST create), `/api/sunday-room/sessions/:id` (GET, PATCH for notes/end, DELETE), `/api/sunday-room/sessions/:id/verses` (GET, POST), `/api/sunday-room/sessions/:id/verses/:verseId` (PATCH note, DELETE), and `/api/sunday-room/sessions/:id/recap` (POST — calls OpenAI to generate the recap from saved verses and notes). Validate all inputs with Zod.

5. **Bible verse lookup** — Reuse the existing Bible API infrastructure (`server/bible-api.ts` / `server/bolls-bible-api.ts`) to resolve typed verse references from the "Go to verse" input into chapter content. Add a lightweight backend endpoint `/api/sunday-room/lookup?ref=John+3:16` that returns the parsed verses.

6. **Sunday Room page — Home screen** — Create `client/src/pages/SundayRoom.tsx`. Show the centered "SUNDAY ROOM" title with helper text, "Start today's service" primary button, reverent empty state when no sessions exist, and a list of past Sunday cards below (date, church name, verse count, recap badge).

7. **Start service flow** — Build the service setup modal or screen with church name input, date picker (defaulting to today), optional message title and pastor name, and a "Begin service" button that creates the session and transitions to live mode.

8. **Live Bible interface** — Build the core live sermon screen: session header (church name, date, message title), prominent "Go to verse" search input that calls the lookup endpoint and renders the passage, large readable Bible text with verse numbers, one-tap save per verse (with a subtle gold bookmark animation), long-press to attach a quick note.

9. **Saved verses panel & quick note** — Within the active session screen, show a "Saved this service" scrollable list updating in real time, and a "What stood out today?" freeform text area that auto-saves on blur.

10. **End of service & recap flow** — Add an "End service" action that shows the session summary screen. The "Create today's recap" button posts to the recap endpoint and streams/displays the AI-generated content in the four sections (What was preached, Key themes, Carry this into the week, Prayer). Show a loading state while generating.

11. **Sunday detail view** — Build the past Sunday detail screen showing the full record: header info, all saved verses in order, notes, and the recap (if generated). Style it as a spiritual record — clean, spacious, reverent.

12. **Navigation** — Add the Sunday Room tab to both the desktop sidebar (`Navigation`) and the mobile bottom nav (`MobileBottomNav`) with a `Church` or `BookOpen` icon from lucide-react, pointing to `/sunday-room`. Register the route in `client/src/App.tsx`.

## Relevant files
- `shared/schema.ts`
- `server/storage.ts`
- `server/routes.ts`
- `server/bible-api.ts`
- `server/bolls-bible-api.ts`
- `client/src/components/Navigation.tsx`
- `client/src/pages/InnerRoom.tsx`
- `client/src/pages/App.tsx`
- `client/src/lib/queryClient.ts`
