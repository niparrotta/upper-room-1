# Full Spanish & Italian Translation Audit

## What & Why
Do a thorough audit and fix of every Spanish and Italian translation gap across the entire app. Two categories of problems exist: (1) UI strings hardcoded in English inside component files that never go through the translation system at all, and (2) keys that exist in the English translation file but are missing, incomplete, or stale in the Spanish (`es`) and Italian (`it`) sections.

## Done looks like
- Switching the app to Spanish or Italian and navigating through every section shows fully translated text — no English words leaking through anywhere
- Sunday Room: all labels, placeholders, search UI, status badges, testament labels, and empty states appear in Spanish/Italian
- Inner Room: page title, tab labels (ASK / RECEIVED), sub-labels, empty states, helper text, and error toasts all appear in Spanish/Italian
- All date and time grouping labels ("Today", "This Week", "Earlier") shown in the correct language
- No hardcoded `"en-US"` locale strings breaking date formatting for non-English users
- The `holdToSave` string in Spanish is updated to include the full phrasing (currently missing "or ask")

## Out of scope
- Translating audio content or Bible text itself
- Landing page copy (covered by Task #126)
- Adding new languages beyond Spanish and Italian

## Steps
1. **Audit SundayRoom.tsx for hardcoded strings** — Find every string rendered directly in the component that bypasses `t()`. This includes: "Old Testament" / "New Testament" labels (should use `bibleBooks` translations), the search placeholder ("Book, reference, or topic…"), status badges ("Direct Jump", "Keyword Search"), accessibility labels ("Saved", "Save verse"), and empty state messages ("No sessions found.", "Select a book below to begin.", "Type a book or reference above."). Add the missing i18n keys to the `sundayRoom` namespace in all three languages, then replace the hardcoded strings with `t()` calls.

2. **Audit InnerRoom.tsx for hardcoded strings** — Find every hardcoded English string in the Inner Room component. This includes the page title ("INNER ROOM"), tab labels ("ASK", "RECEIVED"), sub-labels ("What I'm bringing before God", "What HE has shown me"), time grouping labels ("Today", "This Week", "Earlier"), helper lines ("Ask. Seek. Return.", "A record of what HE has shown you."), the add-question panel text ("Bring something before God", "Write your question…", "Place it before HIM"), empty state messages ("The Inner Room is empty.", "Ask. Seek. Knock. And the door shall be opened.", "Nothing received yet.", "Return to your questions when HE answers."), and error toasts ("Could not save question", "Could not update", "Could not delete question"). Add keys to a new `innerRoom` namespace in all three languages and wire them up with `t()`.

3. **Fix stale/incomplete keys in i18n.ts** — Review the Spanish and Italian sections for keys that differ from the current English. Specifically: update `sundayRoom.holdToSave` in Spanish to match the English ("Hold a verse to save or ask"), and scan all other sections (profile, treasures, friends, settings, community, home, bible) for any keys that appear in English but are absent or incorrect in the other two languages.

4. **Fix date locale formatting** — Find all places in `SundayRoom.tsx`, `InnerRoom.tsx`, and any shared helpers that pass `'en-US'` hardcoded to `Intl.DateTimeFormat` or similar APIs. Replace with a dynamic locale derived from the current `i18n.language` value (mapping `'es'` → `'es-ES'`, `'it'` → `'it-IT'`, default `'en-US'`).

## Relevant files
- `client/src/lib/i18n.ts`
- `client/src/pages/SundayRoom.tsx`
- `client/src/pages/InnerRoom.tsx`
