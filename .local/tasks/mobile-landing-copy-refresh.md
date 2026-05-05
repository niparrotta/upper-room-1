# Mobile Landing Page Copy Refresh

## What & Why
Update the hero section copy and readability of the mobile landing page (StartPage) to be more emotionally compelling and conversion-focused. The current copy is too dim in contrast and too gentle in its hook. The new version leads with the real problem ("Stop falling off"), names the solution directly ("33 minutes"), and removes salesy fluff in favor of a calm, spiritually direct rhythm.

## Done looks like
- Headline reads "Stop falling off. / Build a daily habit with God in 33 minutes." with "33 minutes" in gold, and the headline is the strongest visual element on the page (larger, brighter text)
- Subheadline reads "Press play, follow along, and stay consistent in Scripture even if you have struggled before." at noticeably higher contrast than before
- Community line reads "Join people across multiple countries building a real daily rhythm in the Word." at readable contrast
- Primary CTA button reads "Start Today" (gold button, same large sizing)
- Secondary link "Continue to Web App" is legible (not nearly invisible)
- Bullet items: ✓ Stay consistent without overthinking / ✓ Listen and read at the same time / ✓ Build a real daily connection with God — at higher contrast
- Emotional line below bullets reads "You do not need more motivation. You need a rhythm." (replaces the current urgency line; no gold accent, plain text)
- Bottom pill line reads "Free to start • Daily reading • Audio Scripture" at readable contrast
- There is slightly more vertical breathing room between the headline, subheadline, CTA block, and bullets
- The page still looks premium, dark, and gold — no layout or structure changes
- English fallback strings in i18n.ts updated to match new copy for the `start` namespace keys

## Out of scope
- Redesigning layout, structure, feature cards, phone mockup section, or sticky footer
- Changes to Spanish or Italian translations (covered by Task #126)
- App Store URL or navigation logic changes
- Dark/light mode toggle

## Steps
1. **Update hero headline** — Replace the headline copy and structure so the two lines ("Stop falling off." / "Build a daily habit with God in 33 minutes.") are clearly separate. Increase font size and contrast so it reads as the dominant element on the page. Keep "33 minutes" highlighted gold. Update the matching i18n.ts keys.

2. **Update subheadline and community line** — Replace text content and raise contrast opacity values for both elements so they are clearly legible on the dark background (subheadline was `/35`, community line was `/22` — both need significant increases). Update matching i18n.ts keys.

3. **Update CTA button and secondary link** — Change primary button text to "Start Today". Raise the contrast on the secondary "Continue to Web App" link (was nearly invisible at `/15`). Update matching i18n.ts keys.

4. **Update bullets and emotional line** — Change bullet 2 from "Listen + read" to "Listen and read". Raise bullet text contrast. Replace the urgency line ("Start today. Your next 33 minutes matters.") with the new emotional line ("You do not need more motivation. You need a rhythm.") as plain text with no gold accent. Update the bottom pill line contrast. Update matching i18n.ts keys.

5. **Tune spacing** — Add a small amount of extra vertical margin between the headline/subheadline block, the CTA button group, and the bullets section so the hero breathes better on small screens.

## Relevant files
- `client/src/pages/StartPage.tsx:552-633`
- `client/src/lib/i18n.ts:966-981`
