# Messages Feed Interactive Improvements

## What & Why
Make the message thread more interactive and useful. When opening a conversation, it should jump straight to the latest messages. The "Share a verse" button at the bottom is redundant — the hint below it is enough. Both sent and received messages should have save-to-Inner-Room and forward-to-friends actions, not just received ones.

## Done looks like
- Opening a conversation from the messages list auto-scrolls to the most recent message at the bottom
- The "Share a verse" gold button at the bottom of the chat thread is gone
- The hint text "Hold any verse while reading to share it" remains visible at the bottom
- Sent messages (the gold-tinted ones on the right) now show the same save and forward action buttons that received messages already have
- The save and forward buttons on sent messages work identically to those on received messages

## Out of scope
- Changing the design or layout of message bubbles
- Adding real-time messaging or typing indicators
- Changing the forward/save flow itself (only extending it to sent messages)

## Steps
1. **Auto-scroll to bottom on thread open** — Add a `useRef` on the messages container div and a `useEffect` that scrolls to the bottom whenever `threadFriendId` changes or `threadMessages` finishes loading. Use `scrollIntoView` or `scrollTop = scrollHeight`.

2. **Remove the "Share a verse" button** — Delete the gold "Share a verse" `<button>` element at the bottom of the thread view (the one with `data-testid="button-thread-share-verse"`). Keep the `<p>` hint text that says "Hold any verse while reading to share it" directly below it.

3. **Enable save and forward on sent messages** — The save (bookmark) and forward (share) icon buttons currently only render when `!isMe`. Change the condition so both sent (`isMe`) and received (`!isMe`) messages show these two action buttons. Reaction emoji buttons should remain received-only since reacting to your own message doesn't make sense.

## Relevant files
- `client/src/pages/Friends.tsx:1413-1622`
