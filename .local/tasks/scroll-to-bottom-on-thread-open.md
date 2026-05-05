# Scroll to bottom when opening a conversation

## What & Why
When a user opens a verse message thread (from the inbox, a notification, or a friend's shared verse), the chat feed should land at the most recent message at the bottom. The scroll logic already exists but fires too early — before the browser finishes laying out the verse content — so the view ends up mid-thread instead of at the bottom.

## Done looks like
- Opening any conversation thread lands the user at the most recent message at the bottom of the feed, every time
- No visible scroll jump or flash — just arrives at the bottom as expected
- Existing smooth-scroll behavior for new incoming messages is unchanged

## Out of scope
- Changing the push notification deep-link (separate task #128)
- Any other chat UI changes

## Steps
1. **Defer scroll to after paint** — In the `useEffect` that calls `messagesEndRef.current.scrollIntoView`, wrap the `instant` scroll (triggered on conversation change) in a `requestAnimationFrame` call so it fires after the browser has fully rendered and laid out all the message cards.
2. **Guard against stale ref** — Ensure the `requestAnimationFrame` callback checks that `messagesEndRef.current` still exists before calling `scrollIntoView`, to avoid errors if the thread view unmounts quickly.

## Relevant files
- `client/src/pages/Friends.tsx:565-579`
