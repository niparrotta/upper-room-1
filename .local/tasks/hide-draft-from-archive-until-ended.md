# Hide In-Progress Draft from Archive List

## What & Why
When a user starts a Gathering but doesn't end it, the draft appears twice on the Gatherings page — once in the "IN PROGRESS" banner and again in the "ARCHIVE" list. The archive should only show sessions that have been completed (ended).

## Done looks like
- An active/unended draft only appears in the "IN PROGRESS" section with the Resume button
- The same draft does NOT appear in the ARCHIVE list below it
- Once a session is ended (status changes to 'saved'), it appears in the archive as normal
- All other filtering (category, group, sort order) continues to work correctly

## Out of scope
- Changing how the draft is displayed in the IN PROGRESS banner
- Any changes to how sessions are ended or saved

## Steps
1. On line ~2972 in `Gatherings.tsx`, change `archivedSessions` to exclude the `mostRecentDraft` by filtering out any session whose `id` matches `mostRecentDraft.id`. This ensures the in-progress draft is only shown in the IN PROGRESS banner and not duplicated in the archive list below.

## Relevant files
- `client/src/pages/Gatherings.tsx:2969-2972`
