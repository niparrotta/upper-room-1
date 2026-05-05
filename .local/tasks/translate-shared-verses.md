# Translate Shared Verses to Receiver's Language

## What & Why
When User A sends a verse to User B, the verse text is currently delivered exactly as the sender has it — in the sender's language. If User B uses a different language (e.g., Spanish or Italian), they should receive the verse already translated into their language, making the shared scripture immediately meaningful to them.

## Done looks like
- When a verse is sent and the receiver's language differs from the sender's, the verse text (and book name) arrives translated into the receiver's preferred language.
- If both users share the same language, no translation occurs and the original text is stored as-is.
- The translation is invisible to the sender — they see no UI change.
- The receiver sees the verse in their own language in their inbox thread.

## Out of scope
- Translating encouragement messages or community chat.
- Letting users manually toggle the language of a received verse.
- Translating the verse reference/chapter number formatting.

## Tasks
1. **Look up receiver language on verse send** — In the `POST /api/verse-messages` handler, after validating the request, fetch the receiver's `language` from `user_settings` before saving the message.

2. **Translate verse text via OpenAI** — If the receiver's language differs from the sender's language, call OpenAI to translate the `verseText` (and `bookName`) into the receiver's language. Use a tightly scoped system prompt that preserves scripture accuracy and tone. Cache nothing — this is a one-time write path.

3. **Store translated text** — Pass the translated (or original, if same language) `verseText` and `bookName` into `storage.sendVerseMessage` so the translated text is what gets persisted.

4. **Graceful fallback** — If the OpenAI translation call fails for any reason, fall back to storing the original untranslated text so the verse still gets delivered.

## Relevant files
- `server/routes.ts`
- `server/storage.ts`
- `shared/schema.ts`
