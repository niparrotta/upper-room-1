# Inner Room Button Polish

## What & Why
Refine the "ENTER YOUR INNER ROOM" button on the Profile page so it feels like a sacred entry point — premium, intentional, and quietly alive — without altering the app's overall design language.

## Done looks like
- Button is ~10–15% shorter (less banner-like, more tappable)
- Main text reads "Enter the Inner Room" (sentence case, slightly wider letter-spacing than before)
- Subtitle reads "Be still. And know."
- Background has a subtle deep-black-to-warm-gold gradient shift that reads as warmth, not flash
- A soft inner glow sits behind the text, making it feel lit from within
- On hover: button scales up to 1.02, the glow intensifies slightly; transition is smooth and slow (~300ms)
- An optional very slow light-sweep shimmer runs across the button on hover
- On tap/active: slight scale-down (existing 0.97 behavior preserved)
- Contrast remains high and text is fully readable
- Nothing else in the app is changed

## Out of scope
- Changes to any other button, card, or component
- Changes to the Inner Room page itself
- Any color palette or font changes outside this button

## Steps
1. **Reduce button height** — Lower `py-8` to approximately `py-5` on the button container so it reads as a tappable button rather than a banner.
2. **Update copy** — Change the main label to "Enter the Inner Room" and the subtitle to "Be still. And know."
3. **Deepen the background gradient** — Shift the radial gradient so the center warms slightly toward gold (e.g. `rgba(30,18,4,0.70)`) while the edges stay near-black, giving a feeling of warmth without brightness.
4. **Add inner text glow layer** — Insert a soft radial glow div directly behind the text block (centered, gold, low opacity ~0.14–0.18, blurred) so the label appears softly lit from beneath.
5. **Increase title letter-spacing** — Bump the main title's `letterSpacing` from `0.22em` to `~0.28em` and keep the gold text-shadow as-is.
6. **Add hover interaction via CSS class** — Add a `.inner-room-btn:hover` rule that applies `transform: scale(1.02)` and a slightly stronger `box-shadow` glow; add a slow (2–3s) CSS sweep animation that runs only on hover to give a soft shimmer effect. Keep transitions at ~300ms ease.

## Relevant files
- `client/src/pages/Profile.tsx:93-121,276-338`
