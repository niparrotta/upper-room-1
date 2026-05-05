# Sunday Room Landing Screen Immersion

## What & Why
Redesign the Sunday Room home/landing screen to feel sacred and intentional — more like entering a moment than pressing a button. Keeps the existing dark + gold palette but adds atmosphere, hierarchy, and subtle motion so the entry experience feels elevated.

## Done looks like
- Title "Sunday Room" reads like a destination — larger, more breathing room, clearly the focal point
- Subtitle reads: "Follow the Word. Save what speaks. Carry it with you." and is slightly more legible than before
- The Church icon sits at center as a true focal point: noticeably larger, with a soft multi-layered gold glow radiating behind it
- A very subtle animated ambient shimmer/radial light pulses slowly behind the icon — minimal, elegant, not distracting
- The button reads "Enter Service" and is taller, with smoothly rounded corners, a faint gold gradient or inner glow, and a gentle press (scale-down) animation
- Tapping "Enter Service" triggers a short haptic vibration (on supported devices via `navigator.vibrate`) and a smooth quick fade before the session opens
- Vertical spacing feels balanced and centered — the content group sits comfortably in the viewport without feeling sparse
- No new buttons, inputs, or text blocks added — the screen remains clean and focused

## Out of scope
- The active session banner (when a session is already in progress)
- The "Past Sundays" list section
- Live session view, recap view, or detail view
- Any backend or data changes

## Steps
1. **Enhance the Ambient background component** — Add an animated slow-pulsing radial glow centered on the icon area, using CSS keyframe animation with `@keyframes` via an inline `<style>` tag or a Tailwind `animate-` class. Keep opacity very low (≤ 0.12) so it is atmospheric, not loud.

2. **Rebuild the icon focal point** — Increase the icon container to roughly 88×88px with layered glow rings (two or three concentric `box-shadow` or pseudo-element halos) and make the Church icon itself larger (36–40px). The innermost ring should be slightly gold-tinted; outer rings fade to transparent.

3. **Upgrade title and subtitle** — Increase the "Sunday Room" font size (to ~24px) and letter-spacing so it feels like a destination header. Replace the subtitle text. Raise subtitle opacity slightly (to ~0.50) so it is easier to read, while keeping the italic serif style.

4. **Redesign the Enter Service button** — Change label to "Enter Service". Increase vertical padding (py-5 or equivalent). Apply `border-radius: 20px` or `rounded-[20px]`. Add a subtle gold gradient background (`linear-gradient(135deg, rgba(212,175,55,0.18), rgba(212,175,55,0.10))`). Add a faint `box-shadow` glow on the button. Keep the `active:scale-[0.97]` press animation and add a brief haptic call (`navigator.vibrate?.(12)`) in the `onClick` handler before the mutation fires.

5. **Adjust spacing and centering** — Tighten the overall vertical rhythm of the hero block so it reads as one centered composition. The icon, title, subtitle, and button should feel grouped and intentional, not scattered.

## Relevant files
- `client/src/pages/SundayRoom.tsx:80-100,990-1037`
