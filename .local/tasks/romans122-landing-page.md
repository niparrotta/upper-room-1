# Romans 12:2 App Landing Page

## What & Why
Build a standalone, publicly accessible landing page at `/romans122` for a separate app called "Romans 12:2" — a Christian meditation app. This page is completely independent from the Upper Room app and its users. It is intended for ad traffic to drive App Store downloads. No Upper Room UI or functionality should be touched.

## Done looks like
- Visiting `/romans122` shows a beautiful, fully self-contained dark landing page with gold accents
- The page has no Upper Room navigation, auth, or app chrome — it stands completely alone
- All 7 sections are present and scroll smoothly: Hero, Struggle, Solution, How It Works, App Screenshots, Pricing, Closing
- The open book icon from the attached assets is used as the app logo
- The 4 app screenshots (Library, About, Profile screens from attached assets) are displayed in the screenshots section
- A gold "Get it on the App Store" CTA button appears in the Hero, Pricing, and Closing sections — currently linking to `#` as a placeholder until the App Store URL is provided
- The page is fully responsive and looks great on mobile
- Fade-in scroll animations are present
- Meta title is: "Romans 12:2 — Renew Your Mind Daily in Your Own Voice"
- Upper Room users are completely unaffected — no existing routes, components, or functionality is changed

## Out of scope
- Any changes to the Upper Room app UI or functionality
- Backend endpoints or database changes
- Email capture / waitlist form
- Actual App Store link (placeholder `#` until provided later)
- Multiple languages / i18n

## Steps
1. **Create the page component** — Build `client/src/pages/Romans122Landing.tsx` as a fully self-contained React component with its own styles. Dark background `#0A1428`, gold accents `#D4AF37`, soft white text. No shared Upper Room layout or nav. Use the attached book icon as the logo and the 3 app screenshots for the screenshot section.

2. **Add the route** — Register `/romans122` in `client/src/App.tsx` as a public route (no auth required, no AppLayout wrapper), identical in pattern to how `/start` is registered.

3. **Build the 7 sections** — Implement all sections per the design prompt in order: Hero (full viewport, headline, subheadline, gold CTA), Struggle (3 cards), Solution (centered big text), How It Works (3 steps with gold numbered circles), App Screenshots (horizontal scroll grid with the 4 attached screenshots), Pricing (premium card with $6.99/month), Closing (emotional quote + final CTA).

4. **Animations and polish** — Add smooth scroll behavior and subtle fade-in animations on scroll using Intersection Observer or CSS. Ensure mobile-first responsive layout. Use Inter/system font for body and a serif for headings. Add the meta title tag.

## Relevant files
- `client/src/App.tsx:256-268`
- `client/src/pages/StartPage.tsx`
- `attached_assets/8FE6AFCF-0712-40FC-87B4-D697889F66CF_1777300976022.PNG`
- `attached_assets/IMG_9643_1777300976022.PNG`
- `attached_assets/IMG_9644_1777300976022.PNG`
- `attached_assets/IMG_9645_1777300976022.PNG`
