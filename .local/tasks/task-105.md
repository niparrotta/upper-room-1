---
title: Redesign Start page as App Store landing page
---
# Start Page Landing Page Redesign

## What & Why
Redesign the /start route from a sign-in-first page into a mobile-first
marketing landing page whose primary goal is driving App Store downloads.
The auth flow (email sign-in/register, recovery) is preserved and accessible
via a small "Sign In" link — it just moves out of the hero.

App Store URL: https://apps.apple.com/app/upper-room-learning/id6761140386

## Done looks like
- Hero shows headline, subheadline, App Store CTA, and "Continue to Web App" link
- "Free to start • Daily reading • Audio Scripture" pill beneath the hero CTAs
- Three feature cards below the hero: Daily Reading Plan / Listen and Read Along / Build Consistency
- An elegant app preview section (dark phone outline silhouettes with interior
  placeholder content — no external images needed)
- A sticky bottom bar on mobile with "Download on the App Store" button
  (hides on desktop where the hero CTA is always visible)
- Small "Sign In" link in the top-right corner of the page opens the existing
  EmailAuthForm inline; recovery flow preserved behind it
- `?recovery=invalid` handling preserved
- `canGoBack` back-button behavior preserved
- No changes to routing, no new routes added
- Style stays within the existing Upper Room palette
  (navy bg, gold primary, starfield background, serif/display fonts)

## Out of scope
- New pages or routes
- Changes to the web app beyond StartPage.tsx
- New backend endpoints
- i18n keys for the new copy (English only is fine; existing keys reused where applicable)

## Tasks

1. **Rebuild StartPage hero** — Replace the current sign-in-first layout with a
   full-viewport hero: logo, headline ("Build a daily 33 minute habit in the Word"),
   subheadline, App Store button (with Apple logo SVG inline), "Continue to Web App"
   ghost link, and supporting pill text. Sign In link goes top-right.

2. **Feature cards row** — Three horizontally scrollable (mobile) or inline (desktop)
   cards beneath the hero. Each has an icon, a bold title, and a one-line description:
   - Daily Reading Plan: "234 days from Genesis to Revelation"
   - Listen and Read Along: "Audio Scripture at your own pace"
   - Build Consistency: "Streaks, progress, and community"

3. **App preview section** — An elegant section with two overlapping dark phone
   silhouettes (pure CSS/SVG, no images) showing placeholder screen content
   in the Upper Room dark theme. Subtle gold glow behind them.

4. **Sticky mobile CTA bar** — Fixed bottom bar (md:hidden) with the App Store
   download button. Respects safe-area-inset-bottom. Hides after user scrolls
   past the hero CTA so it does not double up on desktop.

5. **Preserve auth flow** — Keep EmailAuthForm and RecoveryForm components intact.
   The "Sign In" link in the corner toggles a slide-up or inline auth panel.
   On native iOS (isNativePlatform()), show the auth form directly as before
   (no App Store button needed on device).

## Relevant files
- `client/src/pages/StartPage.tsx`
- `client/src/lib/logo.ts`
- `attached_assets/bible-stars.jpg` (background — already imported as bgStars)