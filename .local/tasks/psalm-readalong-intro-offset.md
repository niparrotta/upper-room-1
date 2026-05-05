# Psalm Read-Along 10s Intro Offset

## What & Why
Psalm audio recordings have a ~10 second musical/spoken intro before the actual scripture reading begins. The read-along timing engine doesn't account for this, so verse highlighting starts too early — before the narrator has reached verse 1. Adding a Psalms-specific offset to the pre-verse calculation will keep highlighting in sync with the audio.

## Done looks like
- When reading along with any Psalm chapter, verse 1 does not highlight until ~10 seconds into the audio (after the intro has passed).
- All other books are unaffected.
- The existing syllable-weighted estimation for the chapter announcement still applies on top of the Psalm intro offset.

## Out of scope
- Per-psalm fine-tuning beyond a flat 10-second constant (can revisit if specific psalms differ significantly).
- Auto-seeking past the intro on playback start (user did not request this).

## Tasks
1. In `estimatePreVerseOffset`, detect when `bookName` is Psalms and add a flat 10-second intro offset to the calculated pre-verse duration before returning.

## Relevant files
- `client/src/lib/verseTimingEngine.ts`
