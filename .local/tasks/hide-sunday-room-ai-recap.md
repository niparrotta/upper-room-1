# Hide AI Recap in Sunday Room

## What & Why
Temporarily hide the AI recap button and recap display sections from the Sunday Room UI to avoid incurring OpenAI API costs while the feature is not fully working. All backend code, database columns, and the API endpoint stay intact so the feature can be re-enabled later with minimal effort.

## Done looks like
- The "Create today's recap" button is no longer visible in the Sunday Room
- The recap output sections (WHAT WAS PREACHED, KEY THEMES, CARRY THIS INTO THE WEEK, PRAYER) are no longer shown to the user
- No backend or database changes are made — the endpoint and schema remain untouched
- The rest of the Sunday Room (verse saving, notes, session flow) continues to work normally

## Out of scope
- Deleting or disabling the backend recap endpoint
- Removing recap fields from the database schema
- Any changes to other pages or features

## Steps
1. **Hide recap trigger** — Remove or comment-out the "Create today's recap" button in the Sunday Room UI so users can no longer trigger a recap generation call.
2. **Hide recap display** — Remove or comment-out the recap result sections that display the AI-generated summary, themes, weekly action, and prayer fields.

## Relevant files
- `client/src/pages/SundayRoom.tsx:680-910`
