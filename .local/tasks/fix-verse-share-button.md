# Fix Verse Share Button

## What & Why
When a user long-presses a verse and taps "SHARE THIS", it should open the in-app friend picker so they can send the verse to friends — the way it worked before. Currently the button calls the native OS share sheet instead of navigating to the `send` view.

## Done looks like
- Tapping "SHARE THIS" on the verse modal opens the in-app friend picker (the existing `send` view)
- The user can select friends and send the verse to them within the app

## Out of scope
- Native OS share sheet
- Any new UI or features

## Tasks
1. In `SaveVerseSheet`, change the `onShare` handler in `MainActions` from calling `handleNativeShare` to calling `setView('send')`, restoring the in-app friend picker flow.

## Relevant files
- `client/src/components/SaveVerseSheet.tsx:254-261`
