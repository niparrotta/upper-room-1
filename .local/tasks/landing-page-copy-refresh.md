# Refresh Landing Page Copy — All 3 Languages

## What & Why
Replace the landing page messaging across English, Spanish, and Italian with updated copy focused on one core idea: "Build the habit. Stay consistent with God." The new copy is simpler, more conversion-focused, and less feature-heavy than what is currently shown.

## Done looks like
- The landing page in all three languages shows the new copy exactly as specified
- English: "Stop starting over." / "Build the habit. Stay consistent with God." hero, updated feature card descriptions, updated mid-page paragraph, updated pillar copy
- Spanish: new headline, updated CTAs ("Comenzar a escuchar"), updated "Cuarto Interior" feature name, updated pillar and bullet wording
- Italian: new headline, updated CTAs ("Inizia ad ascoltare"), updated feature descriptions aligned with the new English
- No layout, routing, auth, tracking, install flow, or styling has changed
- All text renders without overflow on mobile
- No other areas of the app (home, about, settings, notifications) show regressions

## Out of scope
- Any visual or structural changes to the landing page
- Changes to buttons, links, routing, or auth logic
- Modifying translation keys used outside the `start` section
- Adding new page sections or removing existing ones

## Steps
1. **Update English `start` keys in i18n.ts** — Change `headlinePre` ("Stop starting over."), `headlineAccent` ("Build the habit. Stay consistent with God."), `trustLine`, `ctaHabit` (keep "Start Listening"), `continueWebApp`, `pillText`, `bullet2Body`, `feature2Desc`, `feature4Desc`, `phoneLabel`, `pillarsLabel`, `pillarsTitle`, `pillar3Body`, and `communityLine` to match the specified English copy exactly.

2. **Update Spanish `start` keys in i18n.ts** — Rewrite `headlinePre`, `headlineAccent`, `headlinePost`, `subheadline`, `supportingLine`, `trustLine`, `ctaHabit`, `continueWebApp`, `pillText`, `bullet2Body`, `stopStartingOverTitle`, `stopStartingOverBody`, all four `feature*Title/Desc` keys, `phoneLabel`, `pillarsLabel`, `pillarsTitle`, all three `pillar*Title/Body` keys, and `communityLine` to match the specified Spanish copy exactly.

3. **Update Italian `start` keys in i18n.ts** — Apply the same pass for Italian: update `headlinePre`, `headlineAccent`, `headlinePost`, `subheadline`, `supportingLine`, `trustLine`, `ctaHabit`, `continueWebApp`, `pillText`, `bullet1Body`, `bullet2Body`, `stopStartingOverTitle`, `stopStartingOverBody`, all four `feature*Title/Desc` keys, `phoneLabel`, `pillarsLabel`, `pillarsTitle`, all three `pillar*Title/Body` keys, and `communityLine` to match the specified Italian copy exactly.

4. **Verify no broken keys or regressions** — Confirm that no keys used outside `StartPage.tsx` were renamed, that all three language sections render without fallback strings, and that the page shows correctly on a narrow (mobile) viewport.

## Relevant files
- `client/src/lib/i18n.ts:983-1025`
- `client/src/lib/i18n.ts:2349-2382`
- `client/src/lib/i18n.ts:3699-3732`
- `client/src/pages/StartPage.tsx`
