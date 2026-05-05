# Correct Inner Room Ask vs Received Data Model

## What & Why
The Ask and Received tabs represent two fundamentally different spiritual actions that share no data. Currently the implementation mixes them: answered questions appear in the Received tab alongside spontaneous saved verses, and the Ask tab hides answered questions.

The correct model is:
- **Ask tab** = ALL scripture questions the user has typed and brought before God — both unanswered ("seeking") and answered ("received"). The question and its scripture answer both live here permanently. Status changes within the card, but the item never leaves this tab.
- **Received tab** = ONLY spontaneous moments where scripture spoke directly to the user while reading, listening to the audio bible, or in a gathering — with no question attached. These come exclusively from the `saved_verses` table. No scripture questions belong here at all.

## Done looks like
- Ask tab shows all scripture questions regardless of status (seeking and received)
- An answered question stays in Ask — it just updates to show the scripture that answered it
- Received tab shows only saved verses that are not tied to a question answer
- No scripture questions appear anywhere in the Received tab
- The two tabs share zero data

## Out of scope
- Visual redesign of cards
- Changes to how verses are saved or how questions are answered
- Any changes outside InnerRoom.tsx and its backend query/route

## Steps
1. **Fix Ask tab filter** — Remove any status-based filtering so the Ask tab renders all scripture questions (seeking + received). Answered question cards should display their linked scripture answer inline.
2. **Fix Received tab filter** — Remove scripture questions entirely from the Received tab. The Received tab should only query and display `saved_verses` — no questions, regardless of status.
3. **Fix empty states** — Update the Ask empty state to reflect "nothing brought before God yet" and the Received empty state to reflect "no spontaneous scripture moments yet."

## Relevant files
- `client/src/pages/InnerRoom.tsx`
- `server/routes.ts`
