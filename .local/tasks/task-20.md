---
title: Fix iOS safe area color strips — top and bottom
---
---
title: Fix iOS safe area color strips — top and bottom
---
## Exact two changes only

### 1. client/src/components/Navigation.tsx — line 152
Change the mobile bottom nav className from `bg-sidebar` to `bg-transparent`.

The bottom nav currently uses bg-sidebar = hsl(220, 35%, 10%) which is a solid opaque navy.
The page background is a star image + semi-transparent gradient (fixed inset-0 in App.tsx).
These are two different visual treatments — the solid nav blocks the stars so it looks like a different shade.
Making it transparent lets the fixed star/gradient layers show through seamlessly.

### 2. client/src/index.css — html rule
Change `background: #081225` to `background: hsl(220deg 35% 6%)`.

#081225 has a blue channel (37) significantly higher than the gradient top color hsl(220 35% 6%)
which computes to blue channel ~21. In the status bar safe area, the html background is what shows
and it is visibly bluer than the gradient-covered content. Matching it to the gradient top color
makes the status bar area and page content seamless.

## Files changed
- client/src/components/Navigation.tsx
- client/src/index.css