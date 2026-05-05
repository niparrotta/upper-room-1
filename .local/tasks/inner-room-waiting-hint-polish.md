# Inner Room Waiting Hint Polish

## What & Why
The Inner Room already shows a hint on unanswered question cards, but the copy, opacity, and animation need to be refined so the guidance feels like a quiet whisper — helping users discover how to receive an answer without cluttering the UI.

## Done looks like
- Every "Waiting" card (status = waiting, no answer) shows the hint text: **"Hold a verse to answer this"**
- The hint sits directly below the question text, above the date — inside the card
- Styling is small, italic, low-opacity (~65%) — feels like a whisper, not a label
- When the card is expanded, the hint opacity increases to ~80% for added clarity
- On first appearance, the hint fades in softly (CSS opacity/transform transition — no popup or tooltip)
- The hint disappears immediately once an answer is attached (existing `showHint` logic already handles this — no change needed there)

## Out of scope
- Any global instruction text at the top of the page
- Tooltips, popups, or onboarding overlays
- Changes to how `showHint` is computed (the existing `status !== 'answered' && !hasAnyAnswer` condition is correct)

## Tasks
1. **Update hint copy** — Change the hint text from "Hold a verse to receive the answer" to "Hold a verse to answer this".
2. **Refine hint styling** — Increase base opacity to ~65% (`rgba(180,200,255,0.65)`), keep `text-[11px]` italic, and add a short CSS fade-in animation (`@keyframes` or Tailwind `animate-` class) so the hint eases in on first render.
3. **Expanded-state opacity boost** — Pass the card's `isExpanded` state into the hint's inline style so opacity steps up to ~80% (`rgba(180,200,255,0.80)`) when the card is open.

## Relevant files
- `client/src/pages/InnerRoom.tsx:549-652`
