# Translate verse popup action labels

## What & Why
The "hold on a verse" popup (SaveVerseSheet) shows four action items with labels and subtitles, plus a "Respond" section header. All of these are either hardcoded English strings or use translation keys that are missing from the i18n file. As a result, Spanish and Italian users see English text in this popup regardless of their language setting.

## Done looks like
- The "Respond" section header, the four action labels ("HE SHOWED ME SOMETHING", "I DON'T UNDERSTAND THIS", "THIS IS THE ANSWER", "SHARE THIS"), and their four subtitles ("Save to Words He Gave Me", "Ask the Holy Spirit", "Attach to an open question", "Send this verse") all display in the user's chosen language (English, Spanish, or Italian).

## Out of scope
- Adding new languages beyond the three already in the app (en, es, it).
- Translating any other part of the codebase.

## Tasks
1. **Add missing translation keys to i18n** — In `client/src/lib/i18n.ts`, add `respond`, `heShowedMe`, `heShowedMeSub`, `dontUnderstand`, `dontUnderstandSub`, `thisIsAnswer`, `thisIsAnswerSub`, `shareThis`, and `shareThisSub` to the `treasures` section of all three language blocks (en, es, it) with appropriate translations for each.

2. **Wire the "Respond" header to i18n** — In `SaveVerseSheet.tsx`, replace the hardcoded `"Respond"` string with a `t('treasures.respond', 'Respond')` call so it picks up the translated value.

## Relevant files
- `client/src/lib/i18n.ts:381-412,1504-1535,2623-2654`
- `client/src/components/SaveVerseSheet.tsx:342-386`
