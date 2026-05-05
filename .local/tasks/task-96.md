---
title: Remove WhatsApp banner
---
# Remove WhatsApp Banner

## What & Why
Remove the WhatsApp community banner that appears on the home page for signed-in users. The user no longer wants this prompt.

## Done looks like
- The WhatsApp banner no longer appears anywhere in the app for any user
- Dismissing or joining WhatsApp is no longer possible through the app
- No broken UI or console errors from the removal

## Out of scope
- Dropping the `whatsapp_banner_dismissed` database column (leave it in place to avoid a migration)
- The `wantsWhatsApp` field on email subscribers in Admin (admin-only, not user-facing)

## Tasks
1. **Remove banner UI and logic from App.tsx** — Delete the WhatsApp banner JSX block, the `WHATSAPP_NUMBER` constant, the `whatsappDismissed` / `whatsappDismissedLocal` state, `dismissWhatsapp`, `handleWhatsAppJoin`, and the `whatsappBannerDismissed` API patch call.

## Relevant files
- `client/src/App.tsx:83-244`