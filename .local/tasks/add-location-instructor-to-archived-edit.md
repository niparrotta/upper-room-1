# Unify Live and Archived Gathering Edit Forms

## What & Why
The "Edit Information" panel shown during a live gathering (DetailsPanel) and the edit form shown for an archived/past gathering (GatheringDetailSheet edit mode) contain different fields, giving users an inconsistent editing experience. The archived edit form is missing Group Name, Location, and Instructor Name — the same fields the live DetailsPanel exposes. Both forms should present identical fields.

## Done looks like
- The archived gathering edit form (GatheringDetailSheet edit mode) includes Group Name, Location, and Instructor Name fields alongside the existing Title, Category, Date, and Notes fields
- Each new field uses the same `FieldSuggestionInput` component, label style, and placeholder hint text already used in the live DetailsPanel (e.g. "e.g. Church name or school" below Location)
- The fields save correctly via the existing PATCH endpoint on the same save action as the rest of the form — no separate auto-save mechanism needed
- The layout and visual style of the fields matches the rest of the archived edit form exactly

## Out of scope
- Changing the live DetailsPanel — it already has these fields
- Changing save logic, API endpoints, or data model
- Translations into Spanish or Italian (Task #399 handles that separately)
- Changing the Category or Date fields

## Steps
1. **Add fields to archived edit form** — Inside the GatheringDetailSheet edit mode section, add Group Name, Location, and Instructor Name inputs below the existing Category field, using `FieldSuggestionInput` with the same label styles and placeholder text already used in `DetailsPanel`.
2. **Wire state and save** — Bind the new fields to the existing `groupName`, `location`, and `pastorName` state values already available on the gathering session object, and include them in the existing `updateMutation` PATCH call so they save when the user taps "Save Entry".

## Relevant files
- `client/src/pages/Gatherings.tsx:718-784`
- `client/src/pages/Gatherings.tsx:1571-1614`
