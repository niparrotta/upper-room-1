# Remove Church Gatherings from Start Page

## What & Why
The Gatherings feature has been removed from the app, but the start/landing page still references it in two places: a "Sunday Mode" feature card and a "Stay present in church" pillar. These need to be removed so the start page only reflects current features.

## Done looks like
- The start page has no mention of church, gatherings, or Sunday Mode
- The unused `Church` icon is removed from the import
- The remaining feature cards and pillar items still look balanced and complete
- No broken layout or missing content gaps

## Out of scope
- Removing gatherings references from other pages
- Redesigning the start page structure

## Steps
1. Remove the "Sunday Mode" feature card (icon: Church, feature3Title/Desc) from the features list.
2. Remove the "Stay present in church" pillar item (pillar2Title/Body) from the pillars section.
3. Clean up the unused `Church` icon from the lucide-react import line.

## Relevant files
- `client/src/pages/StartPage.tsx:8,344-348,676-680`
