# Remove "33 Minutes" from Hero Copy

## What & Why
The start page hero currently leads with "33 MINUTES" as the anchor message. This creates friction for first-time visitors who feel committed to a time before they've even tried the app. The goal is to swap the hero to action-first, low-commitment language — making it easier for new users to press play.

## Done looks like
- Hero headline reads: "STOP FALLING OFF." on the first line, "Build a daily habit with God." directly below it
- "33 MINUTES", "Start My 33 Minutes", and "33 minutes with God. Every day." no longer appear anywhere in the hero section
- Supporting line reads: "Just press play. Come back tomorrow."
- Primary CTA button reads "Start Listening" (Apple icon, styling, link destination unchanged)
- "Continue to Web App" and "Free · No setup · Start in seconds" remain untouched
- Layout and spacing still look balanced and premium — no large empty gaps left by removed text
- Nothing below the fold is changed (feature cards, phone section, etc.)
- Only the English i18n keys for the `start` namespace are updated; no Spanish or Italian strings are touched

## Out of scope
- Any layout, color, font, or visual redesign
- Spanish or Italian translations (covered separately by Task #126)
- Routing, authentication, analytics, download links, or any other functionality
- Any sections below the initial hero (feature cards, phone mockup, sticky bar, etc.)

## Steps
1. **Update i18n English strings** — In `client/src/lib/i18n.ts`, update the `start` namespace keys: replace `headlineAccent` ("33 MINUTES") and `headlinePost` ("WITH GOD. EVERY DAY.") so the combined headline reads "STOP FALLING OFF. / Build a daily habit with God."; update `ctaHabit` from "Start My 33 Minutes" to "Start Listening"; update the supporting line to "Just press play. Come back tomorrow." Leave all Spanish and Italian values unchanged.

2. **Update hero JSX in StartPage.tsx** — Adjust the headline render logic to display the two-line copy without the gold-accent "33 MINUTES" span. Update the CTA button label to "Start Listening". Remove or hide any standalone "33 minutes" display text. Check spacing so the hero still looks visually balanced after the changes.

3. **Verify nothing else changed** — Confirm all CTA button links point to the same destinations, "Continue to Web App" and "Free · No setup · Start in seconds" are still present and unchanged, no below-the-fold sections were touched, and the page renders correctly on mobile.

## Relevant files
- `client/src/pages/StartPage.tsx:509-621`
- `client/src/lib/i18n.ts:966-989`
