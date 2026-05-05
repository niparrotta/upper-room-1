# Fix Gatherings nav icon losing its cross detail

## What & Why
The Church icon in the mobile bottom nav uses `fill-current` when the Gatherings tab is active. Unlike simple icons (Play, Library), the Church icon is complex — its internal details (the cross, windows) are transparent cutouts in the SVG. Applying `fill-current` floods the entire shape with solid color and hides those cutouts, making it look like a plain house with no cross. Remove `fill-current` from the Church icon so it stays as a crisp outline, colored by `text-primary` to show it's active — exactly how the Globe/Community icon is handled.

## Done looks like
- The Gatherings tab icon always shows the church building with the cross visible, whether active or inactive
- Active state is shown by the yellow/primary color only, not a filled shape
- No other nav icons are affected

## Out of scope
- Changing any other nav icons or active-state styling
- Desktop sidebar navigation

## Steps
1. Remove the `fill-current` conditional class from the `<Church>` icon in `MobileBottomNav` so it renders as an outline regardless of active state.

## Relevant files
- `client/src/components/Navigation.tsx:191-194`
