# ASK Tab Copy Clarity Overhaul

## What & Why
The Inner Room ASK tab needs clearer copy so first-time users immediately understand there are two ways to create an entry: typing a question manually, or holding down a verse anywhere in the app to save it as a question. It should also be clear that a second held verse can later be attached as an answer. This is a copy and minor UI clarity update only — no backend, logic, or RECEIVED tab changes.

## Done looks like
- The subtitle under the ASK tab reads "What you are bringing before God" (and equivalents in Spanish/Italian)
- The instruction line below the tabs explains both entry paths: typed question and held verse
- The empty state title reads "No questions yet" (replacing "Nothing brought before God yet")
- The empty state body explains both ways to begin, with the "What is my purpose?" example
- The primary button reads "Write a question" (not "Ask a question")
- A subtle helper line below the button teaches the hold-verse interaction in all three languages
- All copy renders correctly in English, Spanish, and Italian with no overflow or layout issues on mobile
- RECEIVED tab is completely untouched
- All existing functionality (button behavior, question creation, verse linking, tab switching) works exactly as before
- No console errors

## Out of scope
- RECEIVED tab — must not be touched
- Backend logic, verse linking, question creation flow, data persistence
- Any new components, modals, or layout restructuring beyond what's needed for text hierarchy
- Unrelated pages or tabs

## Steps
1. **Update translation keys in i18n.ts** — Update the English values for `innerRoom.tabAskSub`, `innerRoom.helperAsk`, `innerRoom.emptyAskTitle`, `innerRoom.emptyAskDesc`, and `innerRoom.emptyAskButton` to match the new copy spec. Add a new key (e.g. `innerRoom.helperHoldVerse`) for the below-button helper text. Add accurate Spanish and Italian translations for all updated/new keys in their respective sections. Note: this supersedes the translation work scoped in Task #233 for these specific keys.
2. **Update InnerRoom.tsx ASK tab UI** — Wire all updated keys to the correct places in the ASK tab: tab subtitle, instruction line, empty state title, empty state body, and primary button label. Add the new helper text line below the button using the new translation key, styled with low opacity/secondary visual emphasis to match the existing design system. Do not touch the RECEIVED tab, any modal logic, or any interactive behavior.

## Relevant files
- `client/src/pages/InnerRoom.tsx:439-483,1356-1400`
- `client/src/lib/i18n.ts`
