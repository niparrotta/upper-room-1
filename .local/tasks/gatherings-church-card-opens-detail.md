# Fix Church gathering cards opening detail

## What & Why
When a user taps a Church gathering card in the archive list, the app opens the live note-taking mode (GatheringModeSheet) instead of the read/edit detail view (GatheringDetailSheet). This happens because Church gatherings created via "Start Gathering" have `status: 'draft'`, and the archive's tap handler routes drafts into live mode. The result is an essentially blank live-mode screen — the user perceives their gathering detail as having "disappeared."

## Done looks like
- Tapping any gathering card in the archive list (Church, Bible Study, Personal Reflection, etc.) always opens the detail sheet, regardless of its draft/saved status.
- The "Resume" banner that appears at the top of the list continues to open the live note-taking mode as expected.
- The detail sheet correctly displays (and allows editing of) the gathering's content even when its status is `draft`.

## Out of scope
- Changing how the "Resume" banner works.
- Any changes to the live gathering mode itself.
- Backend changes.

## Steps
1. In the archive's `onOpen` handler inside the `Gatherings` component, remove the `if (session.status === 'draft') openDraft(session)` branch so all archive card taps call `setSelectedSession(session)` and open the detail sheet.

## Relevant files
- `client/src/pages/Gatherings.tsx:2053-2059`
