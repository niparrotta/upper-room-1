---
title: Visual immersion polish
---
# Visual Immersion Polish

## What & Why
Amplify the emotional and spiritual atmosphere of the app with targeted visual upgrades drawn from the UX brief. The goal is to make listening feel sacred and purposeful — not just functional. Three specific moments get attention: active playback, reading along, and the completion moment.

## Done looks like

- While audio is playing, the golden radial beam on the hero card subtly pulses and a small number of golden particles drift slowly upward from it, creating a "breathing light" effect. The animation is gentle enough not to feel distracting.
- In the Read Along view, the currently spoken paragraph has a soft gold underline that appears beneath it (in addition to or replacing the text color change), reinforcing the cross-modal "seeing + hearing" connection.
- The Read Along toggle moves from its current position (below the progress bar) to a small persistent icon in the player control row (next to the chapter title or playback controls), so users always know it's available without scrolling.
- The DayCompleteModal gains a "light recap" moment: after the checkmark animation, a brief burst of small golden particle dots rises and fades, and the modal also shows the total minutes listened today beneath the streak badge. This creates a meaningful pause before dismissal.

## Out of scope
- The "light reservoir" progress bar replacement (significant layout rework, lower priority)
- Profile Journey Score redesign as a glowing orb (separate large task)
- Animated footprint trail along the mountain silhouette (separate task)
- Haptic feedback patterns (separate task, iOS-specific)
- Chapter list redesign with progress rings (separate task)
- Social proof floating pill (can be folded into a future layout task)

## Tasks
1. **Beam pulse animation** — When `globalAudio.isPlaying` is true, apply a CSS keyframe animation to the existing gold radial gradient element in the Home hero card that subtly scales and dims the glow on a 2-3 second loop. Add 4-6 small absolutely-positioned golden dot elements inside the hero that animate upward and fade out on a staggered loop only when audio is playing.

2. **Read-Along verse underline** — In `FollowAlongText` (Home.tsx) and the Library read-along, replace or supplement the active paragraph's text color change with a CSS animation: a thin gold `border-bottom` or `::after` underline that expands from 0% to 100% width over ~0.4s when that paragraph becomes active, then stays until the next paragraph activates.

3. **Read-Along toggle relocation** — Move the Follow Along switch from below the scrubber row in the Home player section to a small BookOpen icon button in the player control row (next to or within the existing controls). It should be a tappable icon that toggles state, with a subtle gold tint when active. Remove it from its current position.

4. **DayCompleteModal particle burst + minutes stat** — After the checkmark finishes animating in, trigger a short particle burst (8-12 gold dots that rise and fade using framer-motion). Add a stat line beneath the streak badge showing "X min in the Word today" (using `cumulativeListenTime` passed from Home.tsx as a new prop). Keep the modal footprint unchanged in terms of size and buttons.

## Relevant files
- `client/src/pages/Home.tsx:440-470,1060-1070,1813-1940,2055-2080`
- `client/src/components/DayCompleteModal.tsx`
- `client/src/index.css`