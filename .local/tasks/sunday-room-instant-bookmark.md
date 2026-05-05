# Sunday Room Instant Bookmark

## What & Why
When a user taps the bookmark icon on a verse in the Sunday Room read-along, the UI waits for the server to respond before showing the bookmarked state. This lag makes the interaction feel slow. Adding optimistic updates to both the save and delete mutations will make the bookmark toggle feel immediate.

## Done looks like
- Tapping the bookmark icon instantly toggles the filled/unfilled state with no visible delay
- If the server call fails, the bookmark reverts and an error toast appears
- Unbookmarking a verse is equally instant

## Out of scope
- Changes to the note-adding flow
- Changes to the SaveVerseSheet or long-press interactions

## Steps
1. **Optimistic save** — Add `onMutate` to `saveVerseMutation` that immediately inserts a placeholder verse into the cached `savedVerses` list, and an `onError` rollback that restores the previous cache state.
2. **Optimistic delete** — Add `onMutate` to `deleteVerseMutation` that immediately removes the verse from the cached list, and an `onError` rollback that restores the previous cache state.
3. **Reconcile on settle** — Keep the existing `onSuccess` `invalidateQueries` calls so the cache is eventually synced with the real server-assigned IDs after the request completes.

## Relevant files
- `client/src/pages/SundayRoom.tsx:1153-1179`
