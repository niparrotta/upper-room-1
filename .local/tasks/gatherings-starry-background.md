# Remove Navy Background from Gatherings Tab

## What & Why
The Gatherings tab has a hardcoded navy/dark background (`#080c18`) applied as inline styles on the outermost container and a fixed full-screen gradient overlay. This blocks the global starry background (`bible-stars.jpg`) that the rest of the app uses, making Gatherings look visually inconsistent.

## Done looks like
- The Gatherings tab shows the same starry background as the rest of the app
- Both the authenticated and unauthenticated states of the page show the starry background
- Any inner panels or overlays (verse viewer, chapter fades) that need a dark tint use a semi-transparent color rather than the opaque navy, so the stars remain faintly visible

## Out of scope
- Changing any other page's background
- Modifying the native iOS/Android background color fallback

## Steps
1. **Remove the opaque background from the page root** — Strip `background: '#080c18'` from the outermost `div` in both the authenticated and unauthenticated return blocks in `Gatherings.tsx`.
2. **Remove or make the fixed gradient overlay transparent** — The `fixed inset-0` gradient div (`linear-gradient(180deg, #0a0f1e 0%, #080c18 100%)`) is what fully covers the starry background. Remove it entirely (the global `html::before` already handles the starry background), or replace it with a very subtle transparent overlay if any ambient tint is still desired.
3. **Remove the `Ambient` component usage** — The `Ambient` radial gradient component adds an additional opaque-ish layer. Since the starry background already provides visual texture, remove the `<Ambient />` call from both return blocks (or simplify it to be truly transparent if any warm glow is still desired).
4. **Update inner-panel dark tints** — Any internal elements that use the same solid navy color for readability (e.g., the verse viewer overlay at `z-index 80`, the chapter fade gradient) should be updated to use `rgba(8, 12, 24, 0.92)` or similar semi-transparent equivalents so the starry background shows through faintly.

## Relevant files
- `client/src/pages/Gatherings.tsx:86-96,2133-2140,2553-2557,2908-2935`
- `client/src/index.css:288-300`
