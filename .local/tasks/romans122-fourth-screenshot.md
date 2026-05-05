# Add Fourth Screenshot to Romans 12:2 Carousel

## What & Why
The Romans 12:2 landing page carousel currently shows 3 unique screenshots (with screenshot 1 repeated as a placeholder). A fourth real screenshot — showing the Meditation Library screen — has been provided and should replace the repeated placeholder.

## Done looks like
- The carousel shows 4 distinct screenshots in order: the 3 existing ones plus the new Meditation Library screenshot
- No screenshot is repeated
- The new image (IMG_9611_1777301891663.PNG) is the fourth slide in the horizontal scroll carousel

## Out of scope
- Any changes to the Upper Room page or other pages
- Changing the order of the first 3 screenshots

## Steps
1. Import the new image (`@assets/IMG_9611_1777301891663.PNG`) at the top of the landing page file alongside the existing screenshot imports.
2. Add the new screenshot as the fourth item in the carousel array, replacing the current repeated screenshot1 placeholder.

## Relevant files
- `client/src/pages/Romans122Landing.tsx`
