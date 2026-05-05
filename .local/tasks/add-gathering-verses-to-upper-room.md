# Add Gathering Verses to Upper Room

## What & Why
When a user views an ended gathering in their Gatherings archive, they should be able to take any verse that was saved during that gathering and send it to either tab of their Inner Room (Upper Room) — RECEIVED or ASK. This lets users carry the scripture from a church service or Bible study into their personal devotional space.

## Done looks like
- Each verse in an ended gathering's verse list has an action (e.g., a small button or long-press menu) to "Add to Upper Room"
- Tapping that action opens a bottom sheet or modal letting the user choose which tab: RECEIVED or ASK
- Choosing RECEIVED saves the verse to the `saved_verses` table (same as saving a verse from the audio Bible)
- Choosing ASK creates a new "seeking" entry in the `scripture_questions` table pre-filled with the verse reference and text
- A success toast confirms the verse was added
- Already-added verses can still be added again (no blocking, just confirmation toast)

## Out of scope
- Bulk-adding all verses from a gathering at once
- Editing the verse note during the transfer (the user can edit once it's in the Inner Room)
- Changing how the Inner Room itself displays the added verse

## Steps
1. **Backend endpoints** — Add a POST route (or reuse existing) that accepts a verse payload and a target tab (`received` | `ask`) and writes to the appropriate table (`saved_verses` for RECEIVED, `scripture_questions` for ASK). Extend `IStorage` and `storage.ts` if the needed methods don't already exist.

2. **"Add to Upper Room" UI in the Gatherings verse list** — In the ended gathering verse list, add a per-verse action button (e.g., a small icon or contextual menu item). This should fit the existing visual style of the verse card without cluttering the layout.

3. **Tab picker sheet** — When the action is tapped, show a small bottom sheet or popover with two options: "RECEIVED" and "ASK", mirroring the Inner Room's tab labels. Reuse existing sheet/dialog patterns from the codebase (e.g., the `SaveVerseSheet` component pattern) so the experience feels consistent.

4. **Wire up mutations and toast feedback** — On selecting a tab, call the appropriate endpoint, invalidate the Inner Room query cache, and show a success toast. Handle errors gracefully with an error toast.

## Relevant files
- `client/src/pages/Gatherings.tsx`
- `client/src/pages/InnerRoom.tsx`
- `client/src/components/SaveVerseSheet.tsx`
- `shared/schema.ts`
- `server/storage.ts`
- `server/routes.ts`
