---
title: Personal home view mode
---
# Personal vs. Community Home View Mode

## What & Why
When a signed-in user has chosen a personal reading pace other than 5 chapters, the home page should transform to make their personal reading schedule the primary experience. Users following the community plan (5 chapters) or guests see the page exactly as it is today. Users on a personal pace see their own chapters front-and-center, with a "Follow along with the community" option tucked below.

## Done looks like
- Unauthenticated users: home page is identical to today — no change.
- Authenticated users with pace = 5: home page is identical to today — no change.
- Authenticated users with pace != 5:
  - On load (once settings finish fetching), the page switches to "personal" view. The hero title, day badge, chapter navigation, player, read-along, and encouraging verse sections all reflect their personal chapters (N chapters starting from their saved playback position).
  - The existing "Your Daily Reading" secondary card below the community reader is removed; the personal reading is now the primary content.
  - A compact "Community Reading" card sits at the bottom of the page, showing today's community reading reference (e.g. "Day 93 · Job 26-30") and a button labeled "Follow along with the community (5 chapters)" that switches the view back to community mode for that session (does not change their saved pace setting).
  - Clicking "Follow along with the community" restores the full original community reading experience, including the day navigator and hero player.
- Switching happens automatically when settings load; the user never sees a flicker of community content before switching (an initial loading state covers it until settings are known).

## Out of scope
- Permanently changing the user's pace setting from the home page button (it is a session-only view switch, not a settings save).
- Changing any page other than Home.tsx.
- Changing the Friends, Profile, Library, or Settings pages.

## Tasks
1. **Add `viewMode` state and auto-switch effect** — Add a `viewMode: 'personal' | 'community'` state initialized to `'community'`. Add a `useEffect` that flips it to `'personal'` once `userSettings` loads and `pace !== 5` and `isAuthenticated`; use a ref to ensure it only auto-flips once (so a manual toggle to community is not overridden on re-render).

2. **Personal view hero and player** — When `viewMode === 'personal'`, replace the community title/date header and the inline chapter player with equivalents driven by `personalChapters` (the user's N chapters from `savedPlaybackState`). Reuse the existing `handlePlayPersonalReading` callback and `personalPlayLoading` state. The personal view should show the chapter range as the title, a "Play All" button, the chapter badge list, and the read-along text panel (wired to the same `currentChapterIndex` / `currentInlineChapter` pattern already in place for the community player).

3. **Community card with follow-along button** — When `viewMode === 'personal'`, render a compact secondary card at the bottom of the page (above the encouraging verse section) showing today's community reading reference (day number + book/chapter range) and a single "Follow along with the community (5 chapters)" button. Clicking it calls `setViewMode('community')`. When `viewMode === 'community'`, this card does not appear.

4. **Remove the old "Your Daily Reading" secondary card** — Delete the `{isAuthenticated && !isListeningMode && (...)}` block that currently renders the "Your Daily Reading" card beneath the community player (lines ~1198-1253). Its role is fully replaced by the personal view mode.

## Relevant files
- `client/src/pages/Home.tsx:620-1389`
- `client/src/pages/Home.tsx:659-702`
- `client/src/pages/Home.tsx:996-1066`
- `client/src/pages/Home.tsx:1198-1253`