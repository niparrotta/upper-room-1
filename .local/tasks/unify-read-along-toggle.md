# Unify Read-Along Toggle UI

## What & Why
The read-along toggle looks different in the Audio Bible player (Library page) and the Today's Reading player (Home page). The Audio Bible uses a labeled Switch component ("Read Along" text + toggle switch). Today's Reading uses a small icon-only button with a BookOpen icon. The user prefers the Audio Bible's style and wants both areas to look the same.

## Done looks like
- The read-along toggle in Today's Reading (Home page) uses the same Switch component with a text label as the Audio Bible player
- Both toggles appear visually identical — same label style, same Switch component, same layout (label + switch inline)
- Functionality is unchanged: toggling either switch still enables/disables the read-along text display

## Out of scope
- Changes to the read-along text display itself
- Any other player UI changes

## Tasks
1. **Replace the icon button in Home.tsx** — Remove the BookOpen icon button used as the follow-along toggle and replace it with the same Switch component + "Read Along" label pattern used in the Library Audio Bible player. Match the label text, sizing, and inline layout exactly.

## Relevant files
- `client/src/pages/Home.tsx:2146-2172`
- `client/src/pages/Library.tsx:849-861`
