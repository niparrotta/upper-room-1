# The Upper Room

## Overview
"The Upper Room" is a spiritual devotional application designed to provide daily Bible scripture readings and foster community engagement. Its primary purpose is to offer a modern, interactive platform for spiritual growth, featuring community interaction, progress tracking, and AI-assisted devotional content. The project aims to enhance user engagement through a streamlined, personalized experience and build a strong spiritual community.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Core Technologies
- **Frontend**: React 18 with TypeScript, Wouter, TanStack React Query, Tailwind CSS with shadcn/ui, and Vite.
- **Backend**: Express.js with TypeScript, Drizzle ORM with PostgreSQL, Replit Auth (Passport.js), and connect-pg-simple for session storage.
- **Data Models**: Comprehensive models for users, profiles, daily readings, meditations, community features, courses, conversations, and detailed progress tracking.
- **Admin Panel**: Features for user, video, and email subscriber management, event management, and an AI agent for message composition.

### Frontend Features
- **UI/UX**: Component-based architecture with a dark theme (navy blue and gold), responsive navigation, and subtle starfield background with translucent, gold-tinted UI elements.
- **Global Audio Player**: Persistent audio playback with responsive positioning, playback speed, sleep timer, and ambient background sounds.
- **Auto-advance**: Automatic progression to the next chapter during audio playback.
- **PWA Support**: Offline capabilities and caching.
- **Internationalization (i18n)**: Support for English, Spanish, and Italian.
- **Authentication**: Optional sign-in via Replit's OpenID Connect for progress tracking and profile features.
- **Progress Tracking**: Dual system for "Daily Journey" (streaks, days completed) and "Bible Run" (chapters, books, Bible completions), with automatic chapter completion detection.
- **Journey Score Progression**: An 11-level system based on a hidden Journey Score, calculated from time in Word, chapter/book completions, Bible cycles, and consistency.
- **Profile Page**: Displays user's Journey Score, progress, and key statistics, with sharing capabilities.
- **Playback Persistence**: User's playback position is saved and restored across sessions.
- **Audio Bible**: Browse books and chapters with audio, 15-second rewind/fast-forward, auto-resume, and read-along functionality.
- **Digital Bible**: Text-only access to scripture.
- **Community Reading Plan**: A 234-day plan covering Genesis to Revelation.
- **Listening Mode**: Collapses UI during audio playback for focused experience.
- **Leaderboard**: Displays top listeners with level badges and a world map of listener locations.
- **Settings**: Language, Bible Version, and Daily Goal selection.
- **Listen Together (Group Listening Sessions)**: Real-time synchronized listening sessions with shareable codes, host controls, and SSE-based sync.
- **Social Accountability (Friends)**: Friend management, encouragements, and notifications with privacy settings. Contact sync matches by both email hash and phone number hash (privacy-safe, SHA-256 hashed on device). Users can add a phone number to their profile and control discoverability via the "Allow friends to find me by phone" toggle (stored in `userSettings.allowFindByPhone`). Manual "Sync Contacts" taps clear the local 24-hour cache so a fresh search always runs.
- **Push Notifications (iOS)**: Daily reminders, friend activity, and milestone notifications with deep linking.
- **Friend Profile Page**: Public profile for friends, showing stats and interaction options.
- **Save Verse Feature**: Allows users to save verses to custom collections or share them with friends.
- **Institution Profiles**: Dedicated profiles for churches, schools, and groups with membership management, live rooms, institution-specific listening time tracking, and a Community Board (announcements, scripture sharing, encouragements with Amen reactions). Accessible via "Institutions" nav item (Building2 icon) in both desktop sidebar and mobile bottom nav. Self-serve creation dialog available on the /institutions discovery page.
- **My Inner Room Tab (Profile)**: Sacred-space redesign of the former "HIS WORD" tab. Two reverent sections: "Questions for the Holy Spirit" (journal-style entries with quiet expand/collapse, no item counts, subtle ask prompt) and "Words He Gave Me" (saved verse treasury with soft gold references, 2-line fade preview, spacious layout). Questions stored in `scripture_questions` table; verses auto-route to the "His Messages to Me" saved-verse collection.
- **Sunday Room**: Live sermon companion feature accessible from a dedicated tab in both desktop sidebar and mobile bottom nav (/sunday-room). Users start a service session (church name, date, optional message title/pastor), look up Bible verses live using a reference input (e.g. "John 3:16", "Romans 12") via the Bolls.life KJV API, save individual verses with one tap, add notes via long-press, record freeform "what stood out" notes, and end the service to see a summary screen. An AI-generated recap (via OpenAI) provides four sections: What was preached, Key themes, Carry this into the week, and Prayer. Past sessions are listed in reverse chronological order and viewable in a full detail view. Data persisted in `sunday_sessions` and `sunday_saved_verses` tables per user.

### Backend Features
- **API**: RESTful API design with a modular integration system.
- **Real-time Updates**: Server-Sent Events (SSE) for streaming AI responses and live statistics.
- **Progress Recalculation**: Idempotent backfill and recalculation endpoints for journey progress and listening statistics.
- **Listening Time Tracking**: Server-side tracking of listening time with a canonical lifetime calculation ensuring data integrity.
- **Dynamic Daily Goal**: Per-user daily chapter goals that automatically increment journey days upon completion.
- **Streak Auto-reset**: Automatic reset of streaks if activity lapses.
- **Leaderboard with Journey Score**: API provides both chapters completed and journey score for leaderboard display.
- **Geolocation**: Auto-detection of user location for global listener statistics.
- **Event Translation**: Server-side AI translation for event content.
- **Reading Plan Type + Personal Daily Pace**: Supports both community-wide and personalized reading plans with custom daily chapter goals.
- **Real-time WebSocket System**: `server/ws.ts` attaches a WebSocket server to the HTTP server on `/ws`. Short-lived one-time tokens issued via `GET /api/ws/token`. Events pushed for: friend requests/accepts/declines, encouragements, verse messages, session creation (notifies friends), institution posts + amens. Frontend `RealtimeContext.tsx` opens a WS connection per authenticated user with exponential backoff reconnect (2s base, 60s max), ping/pong keepalive every 25s, and invalidates React Query cache on each event.

### iOS / Native App
- **Capacitor**: Native iOS wrapper using `WKWebView` to load the web application.
- **Stable Native Project**: iOS Xcode project is committed and serves as the source of truth, updated via `npx cap sync ios`.
- **Custom ViewController**: `ViewController.swift` subclass for native background color control, eliminating white bars.
- **Full-screen Safe Area Fix**: CSS and Capacitor configurations ensure full-screen display without UI elements overlapping safe areas.

## External Dependencies

### Storage
- **PostgreSQL**: Primary relational database.

### Authentication
- **Replit Auth**: OpenID Connect provider for user authentication.

### API Services
- **IQ Bible API**: Provides English and Spanish Bible text and audio content.
- **Bolls.life API**: Provides Italian Bible text content.
- **ip-api.com**: Used for IP geolocation.

### Frontend Libraries
- **Radix UI**: Headless UI components.
- **Lucide React**: Icon library.
- **date-fns**: Date manipulation utility.
- **Framer Motion**: Animation library.
- **Embla Carousel**: Carousel library.