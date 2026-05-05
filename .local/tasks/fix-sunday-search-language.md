# Fix Sunday Room search language

## What & Why
The keyword search in Sunday Room never sends the user's language to the backend, so it always searches the English Bible even when the app is in Spanish or Italian. The backend already supports a `language` query parameter but the frontend omits it.

## Done looks like
- Searching in the Sunday Room while the app is in Spanish returns results from the Spanish Bible (RV1960)
- Searching while in Italian returns results from the Italian Bible (NR06)
- English behavior is unchanged

## Out of scope
- Book-name alias matching for non-English book names (e.g., "Juan" jumping straight to John)
- Any other Sunday Room search improvements

## Steps
1. In the keyword-search component, destructure `i18n` from `useTranslation()` and append `&language=<lang>` to the `/api/bible/search` fetch URL so the correct Bible translation is searched.

## Relevant files
- `client/src/pages/SundayRoom.tsx:1016-1033`
