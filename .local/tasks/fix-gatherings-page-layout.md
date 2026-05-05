# Fix Gatherings Page Layout & Design

## What & Why
When the user navigates to `/gatherings`, the page loses its dark gradient design and looks visually broken. The root cause is that the `AppLayout` wrapper applies `px-4` horizontal padding (plus a sidebar offset) around all page content. The Gatherings page has its own full-bleed dark background and internal padding, but it's trapped inside that wrapper — causing side margins to show the wrong background color and the layout to look misaligned.

The Inner Room page at `/inner-room` is rendered **outside** `AppLayout` for this exact reason, giving it full control over its own background and layout. Gatherings should follow the same approach.

## Done looks like
- Navigating to `/gatherings` shows the correct dark gradient background edge-to-edge, matching how it was designed.
- The sidebar navigation on desktop and the bottom nav on mobile continue to appear correctly on the Gatherings page.
- The page content (header, filter pills, session cards) has its own internal spacing — no double-padding from the layout wrapper.
- No visual regression on other pages.

## Out of scope
- Changing the Gatherings page's internal design, components, or features.
- Any refactoring of `AppLayout` that would affect other pages.

## Steps
1. **Render Gatherings outside AppLayout** — Update the `/gatherings` route in `App.tsx` to render the `Gatherings` component without wrapping it in `AppLayout`, matching the pattern used for the `/inner-room` route. Keep the `Navigation` sidebar and `MobileBottomNav` visible by adding them directly around or within the route (following the same pattern InnerRoom uses, or mirroring what AppLayout does without the padding wrapper).
2. **Verify spacing inside Gatherings** — Confirm the Gatherings page's own internal `max-w-xl mx-auto px-4` container provides correct horizontal spacing on all screen sizes, and that the desktop sidebar offset (`md:pl-64`) is applied so content doesn't hide behind the sidebar.
3. **Check mobile bottom nav clearance** — Ensure the bottom of the page has enough padding to clear the mobile bottom nav bar, similar to how other full-bleed pages handle it.

## Relevant files
- `client/src/App.tsx:157-217`
- `client/src/pages/Gatherings.tsx:1959-2196`
