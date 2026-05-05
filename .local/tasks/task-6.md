---
title: Fix React hooks crash on Home page
---
# Fix React Hooks Crash on Home Page

## What & Why
The Home page crashes with "Rendered more hooks than during the previous render" (React error #310) because `useQuery` for global stats and `useLiveStats()` are called between two groups of `useEffect` hooks. This breaks React Fast Refresh's hook-order tracking, causing a crash on every hot reload. The crash re-triggers on reconnect, creating an infinite crash loop in the preview.

The hooks currently run in this order in the main `Home` function:
1. useQuery group (lines 363-383)
2. useEffect GROUP 1 (lines 496-568)
3. **useQuery + useLiveStats** (lines 590-595) ← sandwiched between effects
4. useEffect GROUP 2 (lines 622-705)
5. useCallback x2 (lines 726-759)
6. useEffect GROUP 3 (line 928)

## Done looks like
- App loads cleanly in the preview with no React hooks error in the browser console
- Today's reading (Day 96, Psalms 1-5) shows correctly on the home page
- Hot reloads (HMR) no longer trigger a hooks crash
- No "Rendered more hooks than during the previous render" error on any load

## Out of scope
- Changes to the reading plan data or server routes
- Any UI changes

## Tasks
1. **Move globalStats query and useLiveStats up** - Relocate the `useQuery` for `globalStats` and the `useLiveStats()` call from lines 590-595 to immediately after the `savedPlaybackState` query block (after line 383), so all query-style hooks are grouped together before any `useEffect` calls. The moved code references `userTz` which is already imported.

2. **Restart workflow and verify** - Restart the application workflow, check browser console for a clean load with no hooks errors, and confirm today's reading displays correctly.

## Relevant files
- `client/src/pages/Home.tsx:363-384,496-568,590-596`