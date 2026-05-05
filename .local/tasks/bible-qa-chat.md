# Bible Q&A Chat Feature

## What & Why
Add a dedicated "Ask" page where users can type Bible questions and receive
AI-generated answers grounded in scripture. The OpenAI integration and
streaming backend infrastructure already exist — this task wires up a
Bible-focused system prompt, per-user conversation scoping, and a full chat UI.

## Done looks like
- A new "Ask" page is accessible from the navigation on both desktop and mobile
- Users can type any Bible-related question and receive a streaming AI response
- The AI identifies itself as a Bible study guide, references scripture by
  chapter and verse, and stays focused on biblical topics
- Logged-in users see their past conversations and can start new ones or
  continue old ones
- Anonymous users can ask questions but conversations are not persisted
- The rest of the app (player, library, community, friends) is unaffected

## Out of scope
- Voice input (future task)
- Sharing conversation threads publicly
- Multi-language AI responses (English only for now)

## Tasks

1. **Schema: add userId to conversations** — Add a nullable `userId` text
   column to the `conversations` table and run `db:push`. Existing rows get
   null (anonymous). New conversations from authenticated users store the
   user's Replit sub ID.

2. **Backend: Bible system prompt + user scoping** — Add a detailed Bible
   study system prompt to the chat route (identify as a respectful, scholarly
   Bible guide; cite scripture; stay on topic; respect denominational
   diversity). Update chatStorage methods to accept and filter by `userId`
   so each user only sees their own conversations. Update the routes to read
   the authenticated user's ID from `req.user` and pass it through. Anonymous
   requests get a temporary in-session conversation (no history).

3. **Frontend: BibleChat page + navigation** — Create
   `client/src/pages/BibleChat.tsx` with:
   - Left panel (desktop) / drawer (mobile): list of past conversations with
     a "New conversation" button; hidden for anonymous users
   - Main area: chat bubble thread (user messages right-aligned gold,
     AI messages left-aligned card); a bottom input bar with a send button
   - Streaming: open an EventSource to the existing SSE endpoint and append
     AI tokens to the active message bubble as they arrive
   - Empty state: a prompt like "What would you like to study today?" with
     a few suggested starter questions (e.g. "What does John 3:16 mean?",
     "Who wrote the Psalms?", "What is the Sermon on the Mount?")
   - Add route `/ask` to App.tsx and a nav link (BookOpen icon, label "Ask")
     to Navigation.tsx in both the desktop sidebar and mobile bottom bar

## Relevant files
- `shared/models/chat.ts`
- `server/replit_integrations/chat/storage.ts`
- `server/replit_integrations/chat/routes.ts`
- `server/routes.ts`
- `client/src/components/Navigation.tsx`
- `client/src/App.tsx`
