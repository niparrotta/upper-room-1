---
title: Make the App Store button the dominant visual on the Start page
---
---
title: Make the App Store button the dominant visual on the Start page
---
# Make the App Store button the dominant visual on the Start page

## What & Why
The App Store CTA should be the single most prominent element on the page.
Everything else should step back so the download action is impossible to miss.

## Done looks like
- The App Store button is visually larger (wider, taller, bigger text, bigger Apple icon)
- A stronger gold glow behind the button makes it lift off the dark background
- The headline remains but at reduced size and lower opacity so it reads as context
- The subheadline opacity is reduced further so it clearly recedes
- "Continue to Web App" stays visible but very subtle (tiny, low opacity)
- The supporting pill ("Free to start • Daily reading • Audio Scripture") is dimmer
- The sticky mobile bottom bar CTA is also enlarged to match
- No copy, routing, logic, or auth flow is changed

## Relevant files
- `client/src/pages/StartPage.tsx` — hero section and sticky bar

## Implementation notes
- Only change visual styling (padding, font-size, opacity, shadow, icon size)
- Apple SVG in `AppleLogo()` should grow from w-5 to w-7 h-7
- Button: py-5 or py-6, text-lg font-bold, stronger boxShadow (0 8px 40px hsl(44 65% 55% / 0.6))
- Headline: drop from text-[2.1rem] to ~text-2xl, increase opacity reduction
- Subheadline: text-xs, foreground/40 opacity
- Pill text: foreground/22 opacity
- "Continue to Web App": text-[11px], foreground/30