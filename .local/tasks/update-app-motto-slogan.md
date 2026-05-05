# Update Sidebar Motto to Slogan

## What & Why
The text beneath the logo in the sidebar currently reads "The Upper Room" — which is redundant since the logo already says that. Replace it with the app's actual slogan: "Jack of All, Master on One".

## Done looks like
- In landscape/mobile sidebar view, the small subtitle text under the logo reads "Jack of All, Master on One" instead of "The Upper Room"

## Out of scope
- Changing any other text, branding, or copy in the app
- Translating the slogan into Spanish or Italian (leave as-is or match English)

## Tasks
1. Update the `appMotto` value in the i18n translations file for all languages (English, Spanish, Italian) from "The Upper Room" to "Jack of All, Master on One".

## Relevant files
- `client/src/lib/i18n.ts`
- `client/src/components/Navigation.tsx`
