---
title: Remove broken ambient sounds feature
---
# Remove Ambient Background Sounds

## What & Why
The Rain, Nature, and Focus ambient sound buttons in the audio player rely on
Pixabay CDN URLs that return 403 Forbidden — the feature has never worked in
production. Remove it entirely until proper CC0-licensed audio can be sourced
and self-hosted.

## Done looks like
- The Rain, Nature, and Focus buttons no longer appear in the expanded audio
  player
- The ambient volume slider no longer appears
- No broken audio requests are made to Pixabay CDN
- The rest of the player (speed, sleep timer, share) is unaffected

## Out of scope
- Replacing the sounds with working alternatives (future task)

## Tasks
1. **Remove ambient sound state, refs, and effects** — Delete the
   `AMBIENT_OPTIONS` array, `selectedAmbient` and `ambientVolume` state,
   `ambientRef` ref, and the two `useEffect` hooks that drove playback and
   volume control.

2. **Remove ambient sound UI** — Delete the Ambient button row and the
   conditional volume slider from the expanded player section. Remove `Wind`
   from the lucide-react import since it is only used there.

## Relevant files
- `client/src/components/GlobalMiniPlayer.tsx:12-17,51-81,270-308`