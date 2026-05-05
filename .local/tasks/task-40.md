---
title: Verse conversation threads
---
# Verse Conversation Threads

## What & Why
Right now the Messages tab in Friends only shows verses received from others as a flat list. When two friends share verses back and forth there is no sense of a continuing conversation. This feature adds a per-friend thread view so the full exchange between two people is visible in one place.

## Done looks like
- The Messages tab shows one row per friend you have exchanged verses with, with the most recent verse snippet, a relative timestamp, and an unread count badge
- Tapping a friend's row opens a conversation thread showing every verse shared between the two users in chronological order
- Sent verses appear right-aligned with a gold accent; received verses appear left-aligned with a blue/lavender accent
- Opening a thread automatically clears the unread count for that friend
- A "Share a verse" button at the bottom of the thread opens the existing verse sharing flow with the friend pre-selected
- Back button returns to the conversation list

## Out of scope
- Encouragements are not included in the thread (they remain separate)
- Text-only messages (not verse-based) are not added
- Push notifications for verse replies (future work)

## Tasks
1. **Backend thread endpoint** — Add a storage method and route `GET /api/verse-messages/thread/:friendId` that returns all verse messages between the authenticated user and the specified friend (both directions) ordered by `sentAt ASC`. The endpoint should also bulk-mark all received messages from that friend as read.

2. **Conversation inbox UI** — Redesign the Messages tab to group verse messages by conversation partner, showing one preview row per friend with their avatar, last verse reference, timestamp, and unread count. Use the existing `GET /api/verse-messages/received` data combined with `GET /api/verse-messages` (sent) to build the inbox list.

3. **Thread view UI** — Build an inline conversation thread component inside Friends.tsx that fetches from the new thread endpoint and renders sent verses right-aligned (gold left-border) and received verses left-aligned (lavender left-border). Include a back button and a "Share a verse" shortcut button.

## Relevant files
- `shared/schema.ts:527-537`
- `server/storage.ts`
- `server/routes.ts:2854-2913`
- `client/src/pages/Friends.tsx:473-503,639,812-819`
- `client/src/components/SaveVerseSheet.tsx`