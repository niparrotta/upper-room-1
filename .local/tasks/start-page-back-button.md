# Add Back Button to Sign-In Page

## What & Why
When a user navigates to the sign-in/sign-up page from within the app and decides they don't want to authenticate, there is no obvious way to go back. A back button should appear at the top of the page so users can return to wherever they came from.

## Done looks like
- A back chevron/arrow button appears in the top-left corner of the StartPage
- Tapping it navigates back to the previous page in history (or to `/` if there is no history)
- The button is only shown when there is a previous page to return to (i.e. the user navigated there from within the app), not when the start page is the first/only page
- The button blends with the existing page style (ghost/transparent, no harsh borders)

## Out of scope
- Changing the "Continue to Today's Reading" button behavior
- Any changes to the auth flow itself

## Tasks
1. Add a back button to the top-left of `StartPage` that uses the browser/router history to go back, visible only when the user has a history entry to return to.

## Relevant files
- `client/src/pages/StartPage.tsx`
