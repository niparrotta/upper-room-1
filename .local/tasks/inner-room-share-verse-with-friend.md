# Share Inner Room Verses With Friends

## What & Why
Users can currently share verses with friends from the reader and other screens, but not from the Inner Room's "Received" tab — even though those are the verses with the most personal significance. This closes that gap so users can send any saved verse directly from their Inner Room.

## Done looks like
- Each verse card in the Inner Room "Received" tab has a share icon.
- Tapping the share icon opens a friend picker sheet (reusing the existing friend-selection UI pattern).
- Selecting a friend and confirming sends the verse via the existing `POST /api/verse-messages` endpoint.
- The sender sees a brief "Verse sent" confirmation.
- The recipient receives the verse in their Friends messages tab and a push notification, exactly as they would for any other shared verse.
- No backend changes are needed — the existing endpoint handles everything, including cross-language translation.
- The Ask tab and all other Inner Room UI is not changed.

## Out of scope
- Sharing questions from the Ask tab
- New backend endpoints or schema changes
- Changes to the reader, Gatherings, or any other sharing surface

## Steps
1. **Add a share icon to each VerseCard in the Received tab** — Place a small share/send icon button on each expanded (or always-visible) verse card in `InnerRoom.tsx`. Tapping it captures the card's `verseReference`, `verseText`, and any parseable `bookName`/`chapter` from the reference string.

2. **Build a friend-picker bottom sheet for the Inner Room** — Implement a lightweight sheet component (or reuse the friend-selection logic from `SaveVerseSheet.tsx`) that fetches `/api/social/friends` and lets the user pick one or more recipients.

3. **Wire the send action** — On confirmation, call `POST /api/verse-messages` for each selected friend with the verse data. Show a brief inline "Sent" confirmation on the card after success, mirroring the pattern used elsewhere.

## Relevant files
- `client/src/pages/InnerRoom.tsx`
- `client/src/components/SaveVerseSheet.tsx`
- `server/routes.ts`
- `shared/schema.ts`
