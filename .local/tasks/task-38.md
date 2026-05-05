---
title: Answer a Holy Spirit question with a held scripture verse
---
# Answer a Holy Spirit Question with Scripture

## What & Why
When a user holds down a verse and the action sheet appears, they currently can:
- Save it as "God showed me something"
- Ask a question about it
- Send it to a friend

They now also need: "Answer a question with this verse" — which lets them pick one
of their open (waiting) questions and record the held verse as the Holy Spirit's
scripture answer to it.

## Done looks like
- A fourth option appears in the SaveVerseSheet main view: "Answer a question with this verse"
- Tapping it shows a list of the user's "waiting" questions (fetched from /api/scripture-questions)
- Tapping a question sends PATCH /api/scripture-questions/:id with:
    answerText: "<verseReference>\n\n<verseText>"
    status: "answered"
- A success confirmation shows and the sheet closes after ~1.3 s
- If the user has no waiting questions, a friendly empty state is shown
- New i18n keys added in EN, ES, and IT

## No backend changes needed
The existing PATCH /api/scripture-questions/:id route already accepts answerText
and status. The GET /api/scripture-questions route already returns all questions
including status.

## Files to change
- client/src/components/SaveVerseSheet.tsx
  - Add 'answer' to View type
  - Add 'answered-question' to DoneState type
  - Add useQuery for /api/scripture-questions (enabled when open && view === 'answer')
  - Add answerWithVerseMutation: PATCH /api/scripture-questions/:id with
    { answerText: `${verseReference}\n\n${verseText}`, status: 'answered' }
    on success: invalidate /api/scripture-questions, set done 'answered-question', close after 1300ms
  - Add fourth button on main view: "Answer a question with this verse"
    icon: Reply (or BookOpen) from lucide-react, blue-tinted to match questions theme
  - Add 'answer' view: scrollable list of waiting questions; tap one to answer it;
    show reference + truncated question text per row
  - Add 'answered-question' done state: checkmark + "Question answered with scripture"
  - Option only shows when user is authenticated (sheet is already auth-gated)

- client/src/lib/i18n.ts
  - EN, ES, IT: answerWithScripture, answerWithScriptureDesc, pickQuestion,
    noWaitingQuestions, questionAnsweredWithVerse