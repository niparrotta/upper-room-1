# Point Invite Link to /start

## What & Why
The "Invite someone to join" section on the Friends page currently sends people to the app's root URL. It should instead send them to the `/start` page, which is the dedicated welcome/sign-up page for new users.

## Done looks like
- Copying the invite link gives `upperroomlearning.com/start`
- The displayed URL in the invite row shows `upperroomlearning.com/start`
- The SMS and email invite messages include `upperroomlearning.com/start`

## Out of scope
- Changing the wording of the invite message
- Any other invite or sharing flows

## Steps
1. Update the `inviteLink` variable to append `/start` to the origin, and update the hardcoded display text in the invite link row to match.

## Relevant files
- `client/src/pages/Friends.tsx:685-688,1256`
