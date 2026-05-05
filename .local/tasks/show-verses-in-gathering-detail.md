# Show Saved Verses in Past Gathering View

## What & Why
When a user opens a past gathering from the archive, it opens `GatheringDetailSheet`. This component shows notes, title, pastor, etc. — but it never fetches or displays the `sunday_saved_verses` saved during that gathering. The user can only see their saved verses inside the live/active gathering mode (`GatheringModeSheet`). Once a gathering is saved and reopened later, the verses appear to be gone.

## Done looks like
- Opening any saved gathering from the archive shows a "Verses" section below the notes/details
- The verses saved during that gathering are listed there (reference + text preview)
- If no verses were saved, a subtle empty state is shown (like "No verses recorded for this entry")
- Verses appear in both read-only view and while in edit mode (or at least in read-only)

## Out of scope
- Editing or deleting verses from the detail view (that can come later)
- Saving verses to Inner Room from the detail view (can come later)
- Any changes to the live GatheringModeSheet

## Steps
1. **Fetch verses in GatheringDetailSheet** — Add a `useQuery` call inside `GatheringDetailSheet` using the session's id to fetch `GET /api/sunday-room/sessions/:id/verses`, the same endpoint already used by `GatheringModeSheet`.

2. **Render a Verses section in read-only mode** — Below the existing notes/details block in the read-only view, add a "Verses" section that maps over the fetched verses and displays each one (reference + truncated text). Match the visual style of the rest of the detail sheet. Show an empty-state message when there are no verses.

## Relevant files
- `client/src/pages/Gatherings.tsx:208-675`
- `client/src/pages/Gatherings.tsx:1344-1351`
- `client/src/pages/Gatherings.tsx:2004-2043`
