# Landing Page Conversion Copy Update

## What & Why
Update the copy, hierarchy, and CTA clarity on the landing page (`StartPage.tsx`) to maximise conversion. The visual style stays the same — only the messaging, emphasis, and a few structural additions change. The goal is for visitors to instantly feel "This is simple. This is for me. I should start now."

## Done looks like
- Headline reads: "Feel closer to God in just **33 minutes** a day." with "33 minutes" rendered in gold wherever it appears on the page.
- Subhead reads: "A simple daily experience to listen, read, and stay consistent in Scripture — even if you've struggled before."
- A micro trust line appears directly under the subhead: "Join people across multiple countries building a daily habit in the Word."
- The primary App Store CTA button text reads: "Start Your **33-Minute** Habit" (Apple icon kept, gold style kept). All three instances — hero, sticky bar, and bottom section — are updated.
- "Continue to Web App" is still present but visually near-invisible (opacity reduced further or font-size dropped), so it does not compete with the main CTA.
- Three benefit bullets appear between the CTA and the pill text:
  - ✓ Stay consistent without overthinking
  - ✓ Listen + read at the same time
  - ✓ Build a real daily connection with God
- An urgency line appears below the bullets: "Start today. Your next 33 minutes matters."
- The bottom community line in the final section reads: "Used in 8+ countries" (replacing the current generic line).
- Layout stays minimal and uncluttered. No new sections or components added beyond the bullets and lines described above.

## Out of scope
- Any changes to the visual theme, fonts, colors, or background.
- Changes to the feature cards section, phone mockup section, or navigation.
- Internationalization / translation key updates (keep existing `t()` calls updated with new default strings; no new translation infrastructure).
- Any backend or auth changes.

## Steps
1. **Update headline and subhead copy** — Replace the headline text with "Feel closer to God in just 33 minutes a day." wrapping "33 minutes" in the existing gold `<span>` style. Replace the subhead text. Add the micro trust line paragraph directly beneath the subhead, styled similarly to the current pill text (small, low-opacity).
2. **Update all CTA button labels** — Change the text for the App Store button in all three locations (hero, sticky bar, bottom section) to "Start Your 33-Minute Habit", with "33-Minute" wrapped in a gold-coloured inline element matching the headline accent style.
3. **De-emphasise "Continue to Web App"** — Reduce the text opacity further (e.g. `text-foreground/15`) and drop font size one step so it is barely a ghost link. Both instances (hero area and sticky bar) need this treatment.
4. **Add benefit bullets and urgency line** — Between the CTA button group and the current pill text, insert three short checkmark bullets and the urgency line "Start today. Your next 33 minutes matters." Style bullets in small text with a faint gold checkmark character. Keep the urgency line slightly brighter than the subhead to draw the eye.
5. **Update bottom social proof line** — Replace "Join a community growing daily in Scripture." in the bottom section with "Used in 8+ countries".

## Relevant files
- `client/src/pages/StartPage.tsx:555-732`
