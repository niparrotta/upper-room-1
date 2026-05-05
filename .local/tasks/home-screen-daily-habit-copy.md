# Home Screen Daily Habit Copy

## What & Why
Add two small copy lines to the Today's Reading home screen to instantly communicate that this is a daily habit. A first-time user should immediately understand: "I listen today, and I come back tomorrow." No redesign — only two new text additions with proper i18n support in English, Spanish, and Italian.

## Done looks like
- A subtle subtitle appears directly under the "Today's Reading" title: "Listen to today's chapters and come back tomorrow" (EN) / "Escucha los capítulos de hoy y vuelve mañana" (ES) / "Ascolta i capitoli di oggi e torna domani" (IT)
- A small secondary line appears under the chapter count: "Part of your daily plan" (EN) / "Parte de tu plan diario" (ES) / "Parte del tuo piano quotidiano" (IT)
- Both lines are visibly smaller and lower-opacity than surrounding text — purely supporting, not competing with existing hierarchy
- Audio playback, the CTA button (Start/Continue Listening), progress tracking, navigation, and all other tabs are completely unchanged
- Text wraps correctly and does not overflow on small mobile screens in all three languages
- No console errors

## Out of scope
- Any redesign of the card, layout, colors, or spacing system
- Changes to the CTA button label or functionality
- Changes to any screen other than the Today's Reading home page
- Changes to backend logic, progress tracking, or audio

## Steps
1. **Add i18n keys** — In `i18n.ts`, add two new translation keys to the `home` namespace for all three locales (EN, ES, IT): `home.dailyHabitSubtitle` and `home.dailyPlanContext`.
2. **Insert subtitle under title** — In `Home.tsx`, inside the "Below-image hierarchy" block (before playback starts), add a `<p>` tag beneath the `<h2>` title using `home.dailyHabitSubtitle`. Style it smaller than the title (≈13px) and at reduced opacity (≈0.5) with a small top margin.
3. **Insert context under chapter count** — In the same block, add a `<span>` or `<p>` after the chapter count line using `home.dailyPlanContext`. Style it similarly small and muted. Only show this line when viewing today's reading (i.e. `isViewingToday` is true) and before playback has started.

## Relevant files
- `client/src/pages/Home.tsx:1415-1460`
- `client/src/lib/i18n.ts`
