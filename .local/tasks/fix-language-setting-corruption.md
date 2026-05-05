# Fix language setting corruption from verse search

## What & Why
A heuristic in App.tsx silently overwrites a user's stored account language when it thinks the DB value of 'en' is just an old system default rather than an explicit user choice. It decides this by comparing the account language to whatever is currently in `localStorage['i18nextLng']`. The problem is that `localStorage['i18nextLng']` can be changed by anything that touches i18next — verse searching, Sunday Room translation selection, or the browser language detector firing. This causes two symptoms reported by users:
1. An English account gets silently overwritten to Spanish or Italian after any event that temporarily puts 'es' or 'it' in localStorage.
2. Once corrupted, the account language sync effect locks i18n back to the wrong language on every page load, making it appear that searching in another language "doesn't work."

## Done looks like
- A user who explicitly set their account to English stays on English, regardless of what language they type a verse search in.
- A user whose account is set to Spanish or Italian is not affected — their language still loads correctly on sign-in.
- New account creation still auto-detects language correctly (handled server-side via Accept-Language header — unaffected by this fix).
- The Sunday Room verse search language selector (if it sets a local search language) does not bleed into the account language or the global i18next state.

## Out of scope
- Adding new UI language options beyond en/es/it.
- Migrating any historically corrupted account data.

## Steps
1. **Remove the "correct old default" heuristic** — Delete the block in `App.tsx` (lines ~112–129) that patches the DB when `savedLang === 'en'` and `localStorageLang` differs. The account's stored language should always be treated as the source of truth. New accounts already receive the correct language at creation time via server-side Accept-Language detection.
2. **Harden the language sync effect** — After removing the heuristic, confirm the remaining effect (which calls `i18n.changeLanguage(savedLang)` when there's a mismatch) still correctly enforces the account language on load for all supported languages.
3. **Isolate Sunday Room search language** — Audit `SundayRoom.tsx` (including the in-progress Task #189 changes once merged) to ensure any per-search or per-translation language selection uses its own local React state and passes the language directly to the API call. It must not call `i18n.changeLanguage()` or write to `localStorage['i18nextLng']` when switching the search language.
4. **Audit Library search** — Confirm `Library.tsx` verse search also only reads `i18n.language` without writing it back, so searching in different languages does not mutate the global language state.

## Relevant files
- `client/src/App.tsx:102-137`
- `client/src/pages/SundayRoom.tsx`
- `client/src/pages/Library.tsx:81,1129-1131`
- `client/src/lib/i18n.ts:3570-3584`
