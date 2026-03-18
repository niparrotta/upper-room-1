# The Upper Room

## Overview
"The Upper Room" is a spiritual devotional application designed to provide daily Bible scripture readings and foster community engagement. Its primary purpose is to offer a modern, interactive platform for spiritual growth, featuring community interaction, progress tracking, and AI-assisted devotional content. The project aims to enhance user engagement through a streamlined, personalized experience and build a strong spiritual community.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Core Technologies
- **Frontend**: React 18 with TypeScript, Wouter for routing, TanStack React Query for state management, Tailwind CSS with shadcn/ui components, and Vite for building.
- **Backend**: Express.js with TypeScript, Drizzle ORM with PostgreSQL, Replit Auth (Passport.js) for authentication, and connect-pg-simple for session storage.
- **Data Models**: Comprehensive models for users, profiles, daily readings, meditations, community features, courses, conversations, and detailed progress tracking (scripture, meditation, chapter completions, playback state).
- **Admin Panel**: Features for user, video, and email subscriber management, event management, and an AI agent for message composition.

### Frontend Features
- **UI/UX**: Component-based architecture with a dark theme (navy blue and gold), responsive navigation (sidebar for desktop, bottom nav for mobile), and subtle starfield background with translucent, gold-tinted UI elements for a cohesive visual style.
- **Global Audio Player**: Persistent audio playback across pages with responsive positioning, playback speed controls, sleep timer, and ambient background sounds (Rain, Nature, Focus) with volume control.
- **Auto-advance**: Next chapter pre-fetched and registered for instant gapless playback when a chapter ends. Library UI syncs chapter when context auto-advances.
- **PWA Support**: Offline capabilities and caching via a service worker.
- **Internationalization (i18n)**: Support for English, Spanish, and Italian.
- **Authentication**: Optional sign-in via Replit's OpenID Connect, enabling progress tracking and profile features. Main app pages are publicly accessible.
- **Progress Tracking**: Dual system for "Daily Journey" (streaks, days completed) and "Bible Run" (chapters, books, Bible completions). Chapter completion tracked automatically when listening passes 90%.
- **Spiritual Levels**: 6-level progression system based on chapters completed - New Christian (0-9), Disciple (10-49), Follower (50-149), Servant (150-299), Teacher (300-499), Pastor (500+). Shown on Profile and Leaderboard.
- **Profile Page**: Displays 6 stats (time, days, streak, chapters, books, Bible completions) plus level card with progress bar. Share button uses Web Share API with formatted message including level and streak.
- **Playback Persistence**: User playback position (book, chapter, time) saved and restored across sessions and after authentication.
- **Audio Bible**: Browse all books and chapters with audio, 15-second rewind/fast-forward, and auto-resume. Read Along shows old text while new chapter loads.
- **Digital Bible**: Text-only access to scripture, integrated within the Audio Bible page.
- **Community Reading Plan**: A 234-day plan covering Genesis to Revelation.
- **Listening Mode**: Collapses the UI to focus on the player during audio playback, hiding extraneous elements.
- **Landing and Start Pages**: Dedicated entry points for social media and user onboarding. Start page offers "Start Listening" and "Sign In" buttons.
- **Leaderboard**: Public page displaying top listeners with level badge next to each entry. World map showing listener locations.
- **Settings**: Language, Bible Version, and Daily Goal selection (1, 3, 5, 10, or 15 chapters per day).

### Backend Features
- **API**: RESTful API design with modular integration system.
- **Real-time Updates**: Server-Sent Events (SSE) for streaming AI responses and live global listener statistics.
- **Progress Recalculation**: Idempotent backfill and recalculation endpoints for journey progress and overall listening statistics. Chapter completions are automatically backfilled from scripture_progress history on startup.
- **Dynamic Daily Goal**: `autoIncrementJourneyIfReady` uses per-user `dailyGoalChapters` from settings (default 5). Journey day increments when user hits their custom goal.
- **Streak Auto-reset**: `getOrCreateJourney` automatically resets the current streak to 0 if last activity was more than 1 day ago (no manual intervention needed).
- **Leaderboard with Chapters**: `getLeaderboard` now returns `chaptersCompleted` per user for level display.
- **Geolocation**: Auto-detection of user location for global listener stats.
- **Event Translation**: Server-side AI translation for event titles and descriptions.

## External Dependencies

### Storage
- **PostgreSQL**: Primary relational database.

### Authentication
- **Replit Auth**: OpenID Connect provider for user authentication.

### API Services
- **IQ Bible API**: Provides English and Spanish Bible text and audio content.
- **Bolls.life API**: Provides Italian Bible text content.
- **ip-api.com**: Used for IP geolocation to detect user country, city, and coordinates.

### Frontend Libraries
- **Radix UI**: Headless UI components for accessible and customizable UI.
- **Lucide React**: Icon library for vector icons.
- **date-fns**: Utility library for date manipulation.
- **Framer Motion**: Animation library for fluid UI transitions.
- **Embla Carousel**: Lightweight carousel library for touch-friendly carousels.