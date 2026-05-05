---
title: Insight note input + Profile spiritual hierarchy
---
# Insight Note Input + Profile Spiritual Hierarchy

## What & Why
Two connected improvements to the spiritual diary experience:

1. When a user taps "God showed me something" while reading scripture, they should
   be able to type a personal reflection note before saving. Right now it saves
   immediately with no opportunity for input. The `saved_verses` table already
   has a `note` column and the backend already accepts it — the gap is only in
   the SaveVerseSheet UI.

2. The Profile page's Treasures tab needs a clarity and hierarchy pass per the
   design spec. It currently mixes answered and waiting questions together, which
   obscures the spiritual flow: I asked I waited HE answered. The redesign
   separates these states into two distinct tabs and enforces a clear card
   hierarchy so every element feels intentional, not random.

## Done looks like
- Tapping "God showed me something" on a held verse opens a compact note input
  view inside the SaveVerseSheet (not a new page). The user sees a text area with
  a placeholder like "What did FATHER show you in this verse?", then a "Save"
  button. Tapping Save calls the API with the note included, then auto-closes and
  returns to scripture.
- The note input is optional — there is a "Skip" or save-without-note path.
- On the Profile page, the second tab is labeled "HIS WORD" (replacing "Treasures").
- The "Questions for the HOLY SPIRIT" section (in My Walk tab) shows ONLY waiting
  questions — no answered questions appear here at all.
- Answered questions appear in the "HIS WORD" tab as verse cards with this hierarchy:
  Bible reference (small, gold) → verse text (larger, primary) → date (muted, small)
  → optional subtle line "From your question: [question text]".
- No "ANSWERED" status badges appear in the HIS WORD tab — the tab itself signals
  that HE answered.
- Waiting question cards look quiet and restrained; HIS WORD verse cards look
  slightly warmer and more sacred (subtle glow, more breathing room) — same
  design language, just a notch elevated.
- Notes entered via SaveVerseSheet are visible on their saved verse cards in
  the Profile.
- Section titles use exact labels: "Questions for the HOLY SPIRIT" and "HIS WORD".
- Nothing else changes: bottom nav, profile header card, journey tracker, stats,
  dark blue/gold aesthetic remain untouched.

## Out of scope
- Adding notes to existing saved-verse cards from the Profile page (already exists)
- Redesigning the My Walk stats/milestones section
- Any change to the audio player, reading plan, or community features

## Tasks
1. **SaveVerseSheet note input view** — Add a new intermediate view inside the
   sheet that appears when "God showed me something" is tapped. Show a textarea
   for the personal note (optional), a Save button, and a skip/save-without-note
   link. Wire the Save button to the existing insight mutation, now passing the
   note text. Update the backend `/api/saved-verses/insight` route to accept and
   persist the optional `note` field.

2. **Profile page tab rename and waiting-only questions section** — Rename the
   "Treasures" tab to "HIS WORD". Filter the "Questions for the HOLY SPIRIT"
   section to show only questions where status is not answered. Remove answered
   question cards and their inline answer display from this section entirely.

3. **HIS WORD tab answered-questions-as-verse-cards** — In the HIS WORD tab,
   display answered scripture questions as verse cards with the hierarchy:
   reference → verse text → date → subtle "From your question:" footer. Pull the
   answer verse data from existing question records (answerReference / answerText
   fields). Add the saved "His Messages to Me" verses below these answered
   question cards. No ANSWERED badges anywhere in this tab.

4. **Visual distinction between seeking and receiving** — Apply a slightly warmer
   gold-tinted border/glow to HIS WORD verse cards and add a touch more vertical
   padding compared to waiting question cards. Keep it subtle — both should still
   feel part of the same design system.

## Relevant files
- `client/src/components/SaveVerseSheet.tsx`
- `client/src/pages/Profile.tsx:692-1036`
- `server/routes.ts`
- `shared/schema.ts:513-524`