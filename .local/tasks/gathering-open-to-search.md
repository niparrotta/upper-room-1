# Open Gathering Directly to Bible Search

## What & Why
Right now, pressing "Start Gathering" opens a notes editor as the primary view, with Bible search hidden behind a separate button at the bottom. The request is to make Bible text search the *main* experience — the very first thing users see and interact with when a gathering begins.

## Done looks like
- Pressing "Start Gathering" opens the session and immediately shows the scripture search interface — the search bar is visible, focused, and ready to type in
- Users can search by keyword or reference right away, without any extra tap
- After adding a verse (or tapping back), they land on the main session view where they can also take notes and see saved verses
- The flow feels like: "Start Gathering → search scripture → add verse → session fills up"

## Out of scope
- Changes to the search results UI, verse action sheet, or note-taking area layout
- Any changes to the archive/draft/recap flow

## Steps
1. **Default search open on entry** — When `GatheringModeSheet` mounts (i.e., when it first opens after "Start Gathering" is tapped), set `showSearch` to `true` by default so the `ScriptureSearchOverlay` is the first thing rendered, with the input auto-focused.
2. **Back button returns to session view** — Ensure the back/close action inside `ScriptureSearchOverlay` (when triggered from this auto-open state) navigates the user to the normal session view (notes + saved verses) so they are never stuck in the search without a way to see their session.
3. **Preserve manual re-open behavior** — The "Search Scripture" sticky button at the bottom of the session view should still work as it does now to re-open search later during the session.

## Relevant files
- `client/src/pages/Gatherings.tsx`
