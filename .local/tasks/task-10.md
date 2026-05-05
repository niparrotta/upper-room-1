---
title: Expand Bible completion milestone thresholds
---
# Expand Bible Completion Milestones

## What & Why
The full Bible completion milestone thresholds need to be expanded from the current short list `[3, 5, 10, 33]` to a full structured tier with mid, long-term, and infinite-scaling levels. The +500 scaling after 1000 completions must continue indefinitely, matching the same pattern already used for consistency days and time hours.

## Done looks like
- Completion milestones fire at: 1 (first), 3, 10, 33, 66, 100, 150, 222, 333, 500, 777, 1000, then 1500, 2000, 2500, … every +500 after 1000
- 5 completions is still tracked and permanently marked as seen, but produces no popup
- If a user crosses multiple thresholds at once, only the highest triggers
- No other milestone systems (consistency, time, streak) are affected
- Existing users with high completion counts map correctly into the new thresholds without data loss

## Out of scope
- Book-level milestones (First Book, 10 Books, 33 Books) — separate task
- Any changes to consistency, time, or streak logic
- UI changes to the overlay design

## Tasks
1. **Add `getCompletionThresholds(upTo)` helper** — mirrors `getConsistencyThresholds` and `getTimeThresholds`; returns the fixed tier list plus +500 increments above 1000 up to the user's current completion count.

2. **Update `COMPLETION_THRESHOLDS`** — replace the static `[3, 5, 10, 33]` array with the full fixed tier `[3, 5, 10, 33, 66, 100, 150, 222, 333, 500, 777, 1000]`. Keep `COMPLETION_NO_TRIGGER = new Set([5])` unchanged.

3. **Wire into `notifyBibleCompleted`** — replace the static array passed to `getHighestReachedMilestone` with a call to `getCompletionThresholds(completionCount)` so infinite scaling is applied automatically.

4. **Add code comments** explaining the tier structure, why 5 does not trigger, how +500 scaling works after 1000, and that this must not affect other milestone systems.

## Relevant files
- `client/src/contexts/MilestoneContext.tsx:19-26,163-220`