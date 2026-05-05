# Add End Gathering Button

## What & Why
Users inside an active Gathering have no way to explicitly end it. The only exit is the back/close chevron, which dismisses the sheet but leaves the session in a perpetual "draft" state. A clear "End Gathering" button is needed so users can intentionally finish a session and have it properly saved/closed.

## Done looks like
- Inside the active Gathering mode sheet, there is a clearly visible "End Gathering" button
- Tapping it transitions the session status from `draft` to `saved`, sets the `endedAt` timestamp, and closes the sheet
- The ended Gathering immediately appears in the archive list
- The button is placed where users would naturally look to finish (e.g. top bar or bottom of sheet)

## Out of scope
- Changing any other part of the Gathering flow
- Confirmation dialogs (unless it makes sense given existing patterns in the app)

## Steps
1. Add an "End Gathering" button to the `GatheringModeSheet` UI — place it in a prominent, discoverable location within the sheet header or bottom action area.
2. Wire the button to a PATCH request that updates the session `status` to `saved` and sets `endedAt` to the current timestamp, then closes the sheet and refreshes the archive list.

## Relevant files
- `client/src/pages/Gatherings.tsx:1143-1414`
- `server/routes.ts`
- `shared/schema.ts`
