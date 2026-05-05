# Remove Navy Background from Gatherings Page

## What & Why
The GatheringsLayout wrapper in App.tsx has a hardcoded `background: '#0a0f1e'` inline style on its outer div. This solid colour sits on top of the app's star background pseudo-element, hiding it entirely on the Gatherings page. Every other page in the app shows the star background; Gatherings should too.

## Done looks like
- The Gatherings page shows the same animated star background as the Home, Library, Community, and other pages
- No solid navy rectangle covers the page behind the content
- All existing layout, navigation, and modal behaviour is unchanged

## Out of scope
- Changing the star background itself
- Any changes to other pages or layouts
- Modifying the sub-component backgrounds (verse picker modals, etc.)

## Steps
1. Remove the `background: '#0a0f1e'` property from the inline style on the outer div inside `GatheringsLayout` in `App.tsx` so the star background pseudo-element is no longer obscured.
2. Verify the Gatherings page visually matches the rest of the app (star background visible, all content readable).

## Relevant files
- `client/src/App.tsx:187-201`
- `client/src/index.css:275-298`
