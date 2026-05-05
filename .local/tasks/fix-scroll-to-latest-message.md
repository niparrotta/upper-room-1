# Auto-scroll to Latest Message on Open

## What & Why
When a user opens a conversation with a friend, they are not brought to the most recent message — they land at the top and have to scroll down manually. The scroll logic exists but fires too early, before the message list has fully rendered in the DOM, so the scroll lands in the wrong place.

## Done looks like
- Opening any conversation immediately shows the most recent message at the bottom, with no manual scrolling needed.
- This works both when tapping a conversation from the inbox and when arriving via a notification deep-link.
- New messages that arrive while the thread is open also scroll into view smoothly.

## Out of scope
- Any redesign of the message thread UI.
- Notification routing changes.

## Steps
1. **Fix the scroll timing in the conversation thread.** Replace the single `requestAnimationFrame` scroll call with a double-nested `requestAnimationFrame` (or a `requestAnimationFrame` + `setTimeout` fallback) so the scroll fires only after the browser has fully laid out the rendered message list. Also scroll the container's `scrollTop` directly as a fallback in case `scrollIntoView` is unreliable in the scroll context.

2. **Guard against the loading race condition.** Ensure that when `threadLoading` transitions from `true` to `false`, the scroll always fires regardless of whether `threadFriendId` changed in the same render cycle. The current early-return guard can cause the `conversationChanged` check to be skipped when loading and data arrival happen in the same effect tick.

3. **Verify on both iOS and Android viewports** that the thread opens at the bottom message every time, including on long threads.

## Relevant files
- `client/src/pages/Friends.tsx:534-587`
- `client/src/pages/Friends.tsx:1628`
