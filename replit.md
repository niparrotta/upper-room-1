# The Upper Room

## Overview
"The Upper Room" is a spiritual devotional application providing daily Bible scripture readings and community features. It aims to offer a modern, engaging platform for spiritual growth and fostering user engagement through community and progress tracking.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Core Technologies
- **Frontend**: React 18 with TypeScript, Wouter for routing, TanStack React Query for state management, Tailwind CSS with shadcn/ui components, Vite for building.
- **Backend**: Express.js with TypeScript, Drizzle ORM with PostgreSQL, Replit Auth for authentication (Passport.js), connect-pg-simple for session storage.
- **Data Models**: Users, Profiles, Daily Readings, Generated Meditations, Community Messages, Courses, Conversations, Meditation Progress, Scripture Progress, Admin Meditations, Videos, Admin Messages, Email Subscribers, Leaderboard Settings, Global Listener Stats, Chapter Completions, Playback State.
- **Admin Panel**: Unified "Community" tab merges signed-in users and landing page subscribers into one view. "Events" tab for walk event management. "AI Agent" tab for AI-assisted message composition and broadcast.

### Frontend Features
- Component-based architecture with public routes (no sign-in required for main pages).
- Admin routes remain protected (require authentication + admin role).
- Responsive navigation (sidebar for desktop, bottom nav for mobile) with Sign In link for unauthenticated users.
- Dark theme (navy blue and gold).
- Global audio player for persistent playback across pages with responsive positioning.
- PWA support with service worker for offline capabilities and caching.
- Internationalization (i18n) for English, Spanish, and Italian.

### Backend Features
- RESTful API design.
- Storage interface pattern for database operations.
- Modular integration system.
- SSE support for streaming AI responses and live stats updates.
- Real-time global listener stats via `/api/stats/stream` SSE endpoint; broadcasts updated stats to all connected clients whenever scripture progress is logged.

### Admin Panel
- Comprehensive admin interface at `/admin` for `isAdmin` users.
- Features include user management, video management, user messaging, and email subscriber management.

### Key Features
- **Progress Tracking / Profile Page**: "Journey Dashboard" profile. Three sections: (1) Hero summary with 3 stats (Chapters Completed X/1189, Books Completed X/66, Time with God) + share button; (2) "Continue where you left off" card with resume button linking to Audio Bible at saved book/chapter; (3) "Your Bible Progress" single progress bar with motivational message. No daily/weekly metric cards or period toggles.
- **Chapter Completion Tracking**: Authenticated users get automatic chapter completion tracking. Chapters are marked complete when audio ends naturally or user has listened past 90% and pauses. Stored in `chapter_completions` table (userId, bookName, chapter). Book progress computed from completions. Displayed on Profile page as a Bible Progress section with per-book progress bars.
- **Playback State Persistence**: Authenticated users' playback position (bookName, chapter, timeSeconds) is saved to `playback_state` table every 5 seconds and on pause. When returning to a chapter, audio resumes from saved position.
- **Audio Bible Progress Indicators**: Book cards show progress state: not started (outline only), in progress (gold progress bar + chapter count), completed (gold border + checkmark + "Completed" label). Chapter tiles show completion state with checkmarks for completed chapters.
- **Authentication**: Optional sign-in via Replit's OpenID Connect, with session persistence in PostgreSQL. All main app pages are publicly accessible without sign-in. Sign-in enables progress tracking, profile, and admin features.
- **Settings Page**: Simplified settings with Language and Bible Version selection only. Notifications and offline storage settings removed.
- **Community Reading Plan**: A 240-day Bible reading plan with auto-play of 5 chapters daily.
- **Bible Access**: Two modes for scripture access: Audio Bible (browse all books/chapters with audio) and Digital Bible (text-only, accessible from within Audio Bible page).
- **Website/Home Page**: About page with app mission, features, and community info at `/website`.
  - Audio Bible includes 15-second rewind/fast-forward controls
  - Auto-resumes to currently playing chapter when user returns to the page
- **Bible API Strategy**: Uses IQ Bible API (English KJV, Spanish RV1909) and Bolls.life API (Italian NR06) for consistent text and audio sourcing.
- **Presence Explanation Block**: Reusable `PresenceExplanationBlock` component explaining the core method. Appears on Today's Listening, Walks, and About pages. Translated in EN/ES/IT via `presence.line1`-`line4` i18n keys.
- **Read-Along Feature**: Collapsible scripture text panel synchronized with video playback.
- **Landing Page**: Standalone page at `/landing` (no sidebar) for social media sharing. Fixed parallax background image. 5-section structure with photo breaks between sections. Social links (Facebook, Instagram, YouTube, TikTok) with real URLs. Scripture verses and hashtags at bottom.
- **Start Page (Funnel Entry)**: Simple page at `/start` — the single Instagram bio destination. Two paths: "Listen daily" (goes to `/`) and "Join a walk" (goes to `/walks`). No clutter, mobile-first, fast loading.
- **Walks Page (Engine 2)**: Unified walks funnel at `/walks`. Uses global navigation (AppLayout with sidebar/bottom nav). Combines intro (headline, bullet points: Free, Bring headphones, All welcome, Simple and respectful), WhatsApp/Instagram CTAs, quick-info stats row, interactive Leaflet map with walk event markers, event cards, "start a walk in your city" community section, and "start online instead" CTA. `/events` and `/website` redirect to `/walks`. Navigation label: "Walks".
- **About Page**: Full-featured page at `/about` combining about content and landing page content. Standalone (no sidebar) with parallax background, language selector, all landing sections, photo breaks, social links, and CTAs. `/landing` redirects to `/about`.
- **Event Tracking**: Lightweight analytics via `client/src/lib/track.ts`. Console-log based with feature flag. Tracks: start_listen_daily, start_join_walk, walks_get_reminders_whatsapp, walks_get_reminders_instagram, walks_see_next_walk, walks_listen_daily_cta.
- **My Time with Father**: Automatic scripture listening time tracker in the audio player. Logs listening time every 60 seconds and on pause/stop. Displayed on user Profile page.
- **Global Listener Stats**: Two separate stat views: Today's Reading page shows only today's stats (listeners today, countries today). Community page shows all-time cumulative stats (total listeners, total time, countries). Both include signed-in and anonymous users. Uses scripture_progress table with auto-detected country/city/lat/lng via IP geolocation (ip-api.com).
- **Community Leaderboard**: Public page at `/leaderboard` (labeled "Community" in navigation) showing top listeners with dot-grid world map showing real auto-detected listener locations, all-time stats, and location tags. Only registered Replit users with listening time > 0 appear. Signing in with Replit automatically creates user record AND leaderboard settings in one step. Display name priority: first+last name from Replit claims, then email username, then "Walker". Users can choose to show real name or stay anonymous. Settings configurable per user. Startup backfill ensures all existing users have leaderboard settings with best available name.
- **Visual Theme**: All app pages have a subtle starfield background image with dark overlay. Cards use backdrop-blur-sm with translucent backgrounds (bg-card/70) and gold-tinted borders (border-primary/15) for a cohesive visual style.
- **Email Subscribers**: Landing page sign-up form collects name, email, phone, and preferences for email and/or WhatsApp messages. Admin management at `/admin` (Subscribers tab).
- **Walk Time**: Default walk event time is 5:33 PM (previously 6:33 AM).
- **Event Translation**: Events scraped from Facebook are automatically translated to the user's selected language (EN/ES/IT). Server-side AI translation for title and description with in-memory caching. Day-of-week names translated client-side via i18n mappings. API: `GET /api/events?lang=es|it|en`.
- **Reading Plan**: 234-day plan (was 240), Genesis to Revelation, starting Dec 16, 2025, ending Aug 6, 2026.
- **Listening Complete Modal**: After ALL users (both authenticated and logged-out) finish all 5 daily chapters, a calm 2-step modal appears: Step 1 (reflection + "a daily habit begins one day at a time"). Step 2 differs by auth state: authenticated users see green checkmark + "Saved to your progress" with "Continue" and "View progress" CTAs; logged-out users see community signup with "Create free account" CTA. Component: `client/src/components/ListeningCompleteModal.tsx`.
- **Player State Auth Transition**: Before auth redirect, current track and playback time are saved to sessionStorage. After login, playback is restored from saved state automatically. Single audio element via GlobalAudioContext ensures no desync.
- **Progress Recalculation**: `POST /api/progress/recalculate` endpoint rebuilds chaptersCompleted, booksCompleted, and totalMinutesListened from chapter_completions and scripture_progress tables. Auto-triggered on every authenticated page load. Results used to refresh progress cache.
- **Listening Mode**: For ALL users (both signed-in and logged-out), when audio is playing the page collapses to show only the player, chapter buttons, and a subtle context line. Signed-in users see book/chapter progress with percentage; logged-out users see "Part of today's 33 minute reading." All header text, date, day nav, encouragement, and explanation blocks are hidden. Driven by `isListeningMode` state in Home.tsx.
- **Early Signup Pill**: After 3 seconds of cumulative listening (logged-out only), a small floating pill ("Create free account to save progress") appears at bottom-right. Dismissible (persisted to sessionStorage per day). Does not interrupt playback.
- **Mobile Header Sign In**: Mobile top header shows "Sign In" text link for logged-out users and profile avatar for signed-in users.
- **Today's Reading Mobile Layout**: Above the fold shows social proof, date, title, and gold emphasis line ("Quiet the mind. Calm your emotions."). Philosophy section ("Why we do this") is a collapsible toggle on mobile (remembers preference via localStorage); on desktop, PresenceExplanationBlock shows directly.
- **Listening Progress Persistence**: For logged-out users, playback progress (chapter index + timestamp) is saved to localStorage every 5 seconds. On signup/sign-in, progress is restored: correct chapter is set, audio seeks to saved timestamp, and a "welcome. resuming where you left off." toast is shown. Utility: `client/src/lib/listeningProgress.ts`.
- **Mini Player Navigation**: Tapping the track title/subtitle in the bottom mini player navigates back to the page where playback started (sourceRoute stored in AudioTrack).
- **Language-Dependent Instagram Links**: Instagram URLs are stored per language in i18n (`social.instagramUrl`), allowing different accounts per language. AboutUs and WalksPage read the URL from translations.
- **Chapter Completion Tracking**: Authenticated users get automatic chapter completion tracking. Chapters are marked complete when audio ends naturally or user has listened past 90% and pauses. Stored in `chapter_completions` table (userId, bookName, chapter). Book progress computed from completions. Displayed on Profile page as a Bible Progress section with per-book progress bars.
- **Playback State Persistence**: Authenticated users' playback position (bookName, chapter, timeSeconds) is saved to `playback_state` table every 5 seconds and on pause. When returning to a chapter, audio resumes from saved position.
- **Expanded Player**: GlobalMiniPlayer now supports expanding to a full-screen view with large play/pause button, scrub bar, playback speed selector (0.75x, 1x, 1.25x, 1.5x), and sleep timer (off, 5, 10, 15, 30 minutes). Mini player shows 15s rewind/forward controls and expand button.
- **Playback Speed**: Audio playback rate adjustable via expanded player. Options: 0.75x, 1x, 1.25x, 1.5x. Applied directly to HTMLAudioElement.
- **Sleep Timer**: Auto-pause audio after set duration. Countdown displayed in expanded player and mini player subtitle. Timer cleaned up on unmount.

## External Dependencies

### Storage
- **PostgreSQL**: Primary database for all application data.

### Authentication
- **Replit Auth**: OpenID Connect provider for user authentication.

### API Services
- **IQ Bible API**: Source for English and Spanish Bible text and audio.
- **Bolls.life API**: Source for Italian Bible text.

### Frontend Libraries
- **Radix UI**: Headless UI components.
- **Lucide React**: Icon library.
- **date-fns**: Date utility library.
- **Framer Motion**: Animation library.
- **Embla Carousel**: Carousel component.