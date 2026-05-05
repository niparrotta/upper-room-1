# Sunday Room Session Edit & Delete

## What & Why
Let users delete a past church session and edit the church name, pastor name, and notes after a service has ended. Right now past sessions are read-only and permanent, which is frustrating when details need correcting or a session needs removing.

## Done looks like
- A delete button (with a confirmation prompt) appears on each past session card or inside the session detail view; tapping it removes the session permanently.
- Inside the detail view of a past (ended) session, the church name, pastor name, and notes fields are editable (tappable inputs) and save back to the server on change.
- Changes are reflected immediately in the sessions list and in the detail view without a full page refresh.

## Out of scope
- Editing the message title (not requested).
- Editing individual saved verses from the detail view.
- Any changes to the live session editing flow (ServiceDetailsSheet).

## Steps
1. **Delete action** — Add a delete button (trash icon) to the `PastSessionCard` or `DetailView`. Show a brief confirmation dialog before calling `DELETE /api/sunday-room/sessions/:id`. After deletion, navigate back to the session list and refresh it.
2. **Editable fields in DetailView** — Replace the read-only church name, pastor name, and notes displays in `DetailView` with editable inputs/textarea. Auto-save (on blur or with a debounce) using `PATCH /api/sunday-room/sessions/:id`. Invalidate the sessions list query after saving.

## Relevant files
- `client/src/pages/SundayRoom.tsx:192-243`
- `client/src/pages/SundayRoom.tsx:1010-1088`
- `server/routes.ts`
