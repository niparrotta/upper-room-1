---
title: Listen Together (group listening sessions)
---
# Listen Together (Group Listening Sessions)

## What & Why
Let users invite others to listen to today's reading or any Bible chapter in real-time, synced playback — like Spotify Jam. The host controls play, pause, and seeking; all participants follow automatically. This deepens the community aspect of the app and makes scripture listening a shared, social experience.

## Done looks like
- An authenticated user can tap "Listen Together" on the Home page or Audio Bible page to start a session.
- A modal appears with a 6-character join code and a shareable link (`/join/CODE`).
- Anyone (authenticated or guest) can open the link or enter the code on a `/join` page and join the session.
- Participants see a banner at the top of the mini player and on Home showing "Listening with [Host Name]" and a participant count.
- When the host plays, pauses, seeks, or changes chapter, all participants' audio snaps to the same state within about 1-2 seconds.
- The host can end the session; participants are notified and the sync banner dismisses.
- Sessions expire automatically after 4 hours of inactivity.
- Host controls on a participant's device are visible but locked ("Following [Name]").

## Out of scope
- Voice/chat within the session (audio-only sync, no mic).
- Participants being able to control playback.
- More than one active session per user at a time.
- Push notifications for session invites (future work).

## Tasks

1. **Database schema** — Add `listening_sessions` table (id, host_user_id, code, current_track jsonb, is_playing, position_seconds, updated_at, expires_at) and `session_participants` table (session_id, user_id or guest_token, joined_at, last_seen_at). Run db:push to apply.

2. **Backend API and SSE stream** — Add storage methods and routes:
   - `POST /api/sessions` — create a session, return 6-char code.
   - `GET /api/sessions/:code` — fetch current session state.
   - `POST /api/sessions/:code/state` — host pushes updated play state (track, position, isPlaying). Broadcasts via SSE to all session clients.
   - `GET /api/sessions/:code/stream` — SSE endpoint; participants subscribe here.
   - `POST /api/sessions/:code/join` — register a participant.
   - `DELETE /api/sessions/:code` — host ends session, SSE broadcasts "ended" event.
   - `POST /api/sessions/:code/leave` — participant leaves.

3. **Host UI** — Add a "Listen Together" icon/button in the player area on Home and the Audio Bible page. When tapped: create a session via the API, then show a modal with the join code (large, copyable), a "Copy Link" button, and an active participant count that live-updates. Include a "End Session" button.

4. **Join flow** — Add a `/join` page (with optional `/:code` param) showing a code-entry field and "Join" button. When the code is valid, fetch session state, snap audio to the current track and position, then subscribe to the SSE stream. Add the `/join/:code` route to App.tsx.

5. **Participant sync and banner** — On the client, a `useListeningSession` hook manages session state (role: host or listener, session code, participant count). When the user is a participant (listener), SSE events trigger `play()`, `pause()`, `seek()`, or `stop()` on GlobalAudioContext. A persistent sync banner shows above the mini player or in the Home player area: "Listening with [Host]" with a leave button. The host's Home player shows participant count on the "Listen Together" button while a session is live.

## Relevant files
- `shared/schema.ts`
- `server/storage.ts`
- `server/routes.ts`
- `client/src/App.tsx`
- `client/src/pages/Home.tsx`
- `client/src/components/GlobalMiniPlayer.tsx`
- `client/src/contexts/GlobalAudioContext.tsx`