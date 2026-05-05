# Simplify live Gathering Details panel to 3 fields: Title, Location, Instructor

## Problem
The DetailsPanel (shown when tapping "Details" during an active Gathering session) currently shows 8 fields: Title, Category, Church/Group Name, Pastor/Speaker, Key Verse/Theme, Location, Tags, and Notes. This is too many and causes a long scrolling list that cuts off on mobile.

## Goal
Show exactly 3 fields only:
1. **Title** (saves to `messageTitle`)
2. **Location** (saves to `location`)
3. **Instructor** (saves to `pastorName` — just relabel it)

## Changes needed

### client/src/pages/Gatherings.tsx — DetailsPanel component (lines ~1223–1330)

Remove these fields entirely from the JSX:
- Category (CategorySuggestionInput block, lines ~1237–1249)
- Church / Group Name (lines ~1251–1262)
- Key Verse / Theme (lines ~1277–1288)
- Tags (lines ~1303–1314)
- Notes (lines ~1316–1329) — the inline notes card in GatheringModeSheet already handles notes

Keep and reorder the remaining 3:
1. Title input (keep unchanged)
2. Instructor input — rename label from 'Pastor / Speaker' to 'Instructor', keep `onBlur={() => saveField('pastorName', localPastor)}`
3. Location input (keep unchanged)

The `space-y-4` container and auto-save hint at the bottom stay as-is.

### client/src/lib/i18n.ts

Update the `gatherings.fieldPastor` key in all 3 locales:
- EN: 'Instructor'
- ES: 'Instructor'
- IT: 'Istruttore'

Update the placeholder for that field too (`gatherings.fieldPastorPlaceholder`):
- EN: 'e.g. Pastor John, Dr. Smith'
- ES: 'ej. Pastor Juan, Dr. García'
- IT: 'es. Pastore Giovanni, Dr. Rossi'

## No backend changes needed
`pastorName` column already exists. All other removed fields' data remains in the DB — they're just no longer shown in the live Details panel.

## Expected result
The Details panel opens to a short, clean panel with 3 labeled inputs. No scrolling required on any normal phone. The cutoff issue is resolved.
