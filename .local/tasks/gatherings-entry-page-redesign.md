# Gatherings Entry Page Redesign

## What & Why
Redesign the Gatherings entry/landing screen so first-time users immediately understand the feature: follow along during church or Bible study, save verses, and take notes. Replace vague empty-state copy and duplicated CTAs with a clear onboarding layout. Update the subtitle and all supporting text to reflect a practical, action-oriented tone (not Inner Room language). All new copy must be translated into English, Spanish, and Italian.

## Done looks like
- The page subtitle reads "Capture what you hear and follow along" (and its translations) instead of the old "Remember what God has shown you"
- The empty state no longer shows the old vague message ("Your gatherings will appear here") or a second, duplicate Start Gathering button
- A hero block is centered on the empty state with a clear title ("Start a Gathering") and a one-sentence description of the feature
- A non-interactive sample preview card sits below the hero, clearly labelled "Example", showing: title "Sunday Service", subtitle "James 2", meta "Family Church" (each translated correctly)
- One prominent "Start Gathering" CTA button appears below the card and triggers the exact same `startGatheringMutation` handler as before — no route or logic changes
- A compact "How it works" section with 3 numbered/icon steps sits below the button
- When the user already has saved gatherings, the improved header (updated subtitle) and existing sessions list remain intact; the onboarding block does not appear
- All new strings render correctly in English, Spanish, and Italian
- No console errors, no broken navigation, no removed functionality

## Out of scope
- Changes to the live Gathering session (GatheringModeSheet)
- Changes to GatheringDetailSheet or GatheringCard rendering for existing sessions
- Backend or API changes
- Any other page or tab
- Inner Room screens

## Steps
1. **Add new translation keys** — In `client/src/lib/i18n.ts`, update the `gatherings.subtitle` value and add keys for: `heroTitle`, `heroDescription`, `exampleLabel`, `exampleCardTitle`, `exampleCardSubtitle`, `exampleCardMeta`, `howItWorks`, `step1`, `step2`, `step3` in all three language blocks (English ~line 1214, Spanish ~line 2647, Italian ~line 4075). Use the exact copy from the spec.

2. **Rebuild the empty state block** — In `client/src/pages/Gatherings.tsx`, replace the empty-state JSX (the `sessions.length === 0` branch, roughly lines 2392–2421) with the new onboarding layout: hero section (title + description), static example preview card, a single "Start Gathering" button (reusing `startGatheringMutation.mutate()`), and the "How it works" 3-step section. Remove the duplicate button that was in the old empty state.

3. **Update the page header subtitle** — Change the subtitle line in the authenticated header (line ~2318) to use the updated `gatherings.subtitle` key so it reads the new copy for all users, not just those with no sessions.

4. **Style the example card** — Use the same visual language as existing gathering cards (dark background, gold border/tint, rounded corners). Add a clearly visible "Example" label above it. Mark it non-interactive (no `onClick`, pointer-events-none or similar). Ensure it looks right on small iPhone screens.

5. **Style the How it works section** — Keep it compact: small section heading, 3 steps with icons from `lucide-react` that already exist in the app (e.g. BookOpen, Bookmark, PenLine). Use subdued styling consistent with the rest of the page.

6. **Verify and polish** — Confirm the populated-sessions state still renders correctly with the new subtitle, that the existing filter pills and sort/Start Gathering control row are untouched, and that no other screens were affected. Ensure proper mobile layout and text wrapping in all three languages.

## Relevant files
- `client/src/pages/Gatherings.tsx:2280-2421`
- `client/src/lib/i18n.ts:1214-1250,2647-2680,4075-4110`
