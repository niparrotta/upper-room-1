# Landing Page Copy & Hierarchy Overhaul

## What & Why
The web landing page (StartPage.tsx) needs its hero copy sharpened and its element order restructured so visitors instantly understand the value in under 3 seconds. The core idea to communicate: "This app helps you stay consistent with God every day in 33 minutes." The design (dark navy, gold, premium feel) stays exactly as-is — only copy and element ordering changes.

## Done looks like
- Hero headline reads: "STOP FALLING OFF." on line 1, "33 MINUTES WITH GOD. EVERY DAY." on line 2, with "33 MINUTES" highlighted in gold (more prominently than current)
- The long subheadline paragraph ("Press play, follow along...") is gone
- New subheadline directly under headline: "You don't need more motivation. You need a rhythm."
- New supporting line under subheadline: "Just press play. We guide the rest."
- CTA button still reads "Start Today" with the gold style
- Micro text directly under CTA reads: "Free. No setup. Start in seconds."
- Social proof line reads: "Join others building a daily rhythm with God."
- Bullet points read: "No thinking. Just press play", "Listen and read together", "Stay consistent every day"
- Hero section element order from top to bottom: Logo → Headline → Subheadline → Supporting line → CTA button → Micro text → Social proof line → Bullets
- No extra paragraphs above the fold (urgency line at bottom of hero is removed — its text is now the subheadline, moved up)
- Below the fold (after feature cards or phone section), a new "Stop starting over" block appears with: title "Stop starting over", body "Most people don't struggle with faith. They struggle with consistency. This gives you a simple daily rhythm you can actually keep."
- Spacing between headline and subheadline is increased for visual breathing room
- All i18n keys in `client/src/lib/i18n.ts` under the `start` namespace are updated for English to match the new copy (Spanish and Italian translations are a separate task)

## Out of scope
- Any layout, color, font, or visual style changes beyond what's specified (spacing between headline/subheadline, gold on "33 MINUTES")
- Spanish and Italian translations (covered by Task #126)
- Feature cards, phone mockup section, or sticky bottom bar changes

## Steps
1. **Update i18n English strings** — In `client/src/lib/i18n.ts`, update all `start` namespace keys to reflect the new copy: new `headlinePre`, `headlinePost`, `headlineAccent`, remove or repurpose the old long `subheadline`, add a new supporting-line key, change the `trustLine`, update all three `bullet*Body` keys, update `pillText` (micro text under CTA), and remove the standalone `urgencyLinePost` from its current position (its content becomes the new subheadline).

2. **Restructure hero element order in StartPage.tsx** — Reorder the JSX inside the hero `<section>` to match: Logo → Headline → Subheadline (short, "You don't need more motivation...") → Supporting line ("Just press play. We guide the rest.") → CTA button → Micro text ("Free. No setup. Start in seconds.") → Social proof line → Bullets. Remove the urgency line from its current position at the bottom of the hero. Increase spacing (margin) between headline and subheadline.

3. **Style "33 MINUTES" more prominently in gold** — In the headline, ensure the "33 MINUTES" span (currently `headlineAccent`) is visually dominant gold and clearly distinct from the surrounding white text. It should read "33 MINUTES WITH GOD. EVERY DAY." with "33 MINUTES" highlighted.

4. **Add "Stop starting over" below-fold section** — After the phone preview section and before the bottom CTA section, insert a new centered text block with the title "Stop starting over" and the three-sentence body copy. Style it consistently with the existing dark navy aesthetic (small section, clean typography, no new colors).

## Relevant files
- `client/src/pages/StartPage.tsx:551-635`
- `client/src/lib/i18n.ts:966-989`
