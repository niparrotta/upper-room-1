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
- **Auto-advance**: Next chapter pre-fetched and registered via `setAutoAdvanceTrack()` in both Home.tsx and Library.tsx. Advance is handled inside `GlobalAudioContext.handleEnded` and works even when the user navigates away from the page. Home.tsx also syncs `currentChapterIndex` from `globalAudio.currentTrack` changes so the UI stays in sync after a context-driven advance.
- **PWA Support**: Offline capabilities and caching via a service worker.
- **Internationalization (i18n)**: Support for English, Spanish, and Italian.
- **Authentication**: Optional sign-in via Replit's OpenID Connect, enabling progress tracking and profile features. Main app pages are publicly accessible.
- **Progress Tracking**: Dual system for "Daily Journey" (streaks, days completed) and "Bible Run" (chapters, books, Bible completions). Chapter completion tracked automatically when listening passes 90%.
- **Journey Score Progression**: 11-level system based on a hidden Journey Score (not raw chapters). Levels: Seeker (0), Listener (50), Rooted (150), Disciple (350), Steward (700), Servant (1200), Builder (1900), Shepherd (2800), Watchman (4000), Ambassador (5500), Faithful Servant (7500+). Faithful Servant also requires: 2+ Bible cycles, 120+ hours, 90+ active days, 30+ day streak ever. Score awarded from: time in Word (1pt/5min, 180min/day cap), chapter completions (3pts each), book completions (20pts each), Bible cycles (150pts), and consistency (1pt/active day + streak milestone bonuses). Score backfilled from historical data at startup.
- **Profile Page**: Level card showing Journey Score and progress to next level. 3x3 stats grid: Time with God, Active Days, Days on Journey, Current Streak, Best Streak, Bible Cycles, Chapters Completed (lifetime), Books Completed (lifetime), Current Cycle progress. Share button uses Web Share API.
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
- **Listening Time Tracking (single path)**: All listening time flows exclusively through `GlobalAudioContext` — 60-second heartbeats while playing, plus a flush on pause/stop for the remaining chunk (minimum 5s sent from client). Server-side threshold is 10 seconds minimum and 3600 seconds maximum per call. Home.tsx text-reading tracker was removed to eliminate double-counting. Startup `deduplicateProgressAllUsers` purges historical sub-10s noise rows and same-minute large-chunk duplicates from the old double-tracking bug.
- **Canonical Lifetime Time Calculation**: `SUM(LEAST(duration_seconds, 3600))` is used everywhere time is displayed or evaluated — Profile, Friend Profile, Leaderboard, and badge/achievement unlock checks in `server/achievements.ts`. This cap ensures legacy large-chunk rows cannot inflate any total. The startup chain is ordered: dedup first, then chapter backfill → journey backfill → score backfill → achievements backfill, so all backfill operations see clean data. Milestone achievementValue for the Time category shows the badge threshold (e.g., "66h") rather than the live count to keep the milestone card self-consistent.
- **Dynamic Daily Goal**: `autoIncrementJourneyIfReady` uses per-user `dailyGoalChapters` from settings (default 5). Journey day increments when user hits their custom goal.
- **Streak Auto-reset**: `getOrCreateJourney` automatically resets the current streak to 0 if last activity was more than 1 day ago (no manual intervention needed).
- **Leaderboard with Journey Score**: `getLeaderboard` returns both `chaptersCompleted` and `journeyScore` per user. Level badges on leaderboard use Journey Score.
- **Geolocation**: Auto-detection of user location for global listener stats.
- **Event Translation**: Server-side AI translation for event titles and descriptions.
- **Reading Plan Type + Personal Daily Pace**: Two separate concepts: (1) `planType` ('community' | 'personal') stored in `userSettings` determines which reading mode the user follows on Home. (2) `dailyGoalChapters` (1,3,5,10,15,20,25) is the chapter count and applies to Personal Plan only. Community Plan always follows the shared global 5-chapter community reading. Personal Plan uses `personalPlanCurrentBook/Chapter` (or `personalPlanStartBook/Chapter`) as the user's reading position; `findCurrentPlanDay(pace, book, chapter)` maps that to a day number; `getPlanDayChapters(pace, dayNum)` returns the exact chapters. When a personal plan day is completed, `personalPlanCurrentBook/Chapter` advances to the next day's first chapter via a PATCH to `/api/settings`. Settings page has a plan type toggle card (Community/Personal) and a "Personal Plan Setup" card (pace + start-from-book selector) that resets progress to the chosen starting point. Home.tsx auto-switches to 'personal' viewMode when `planType === 'personal'` after settings load.
- **Listen Together (Group Listening Sessions)**: Real-time synchronized listening. Host starts a session from the Home page (Listen Together button), gets a shareable 6-character code. Participants join via `/join/:code` or entering code manually. SSE-based sync keeps playback position, play/pause, and track changes in sync. Participant controls are locked (host drives). Mini player shows a session banner with participant count and leave option. Sessions expire after 4 hours. DB tables: `listeningSessions` + `sessionParticipants`. Context: `ListeningSessionContext`. Routes: `POST/GET /api/sessions`, `POST /api/sessions/:code/join`, `POST /api/sessions/:code/state`, `GET /api/sessions/:code/stream` (SSE), `DELETE /api/sessions/:code`, `POST /api/sessions/:code/leave`, `GET /api/sessions/my`.
- **Social Accountability (Friends)**: DB tables: `friends`, `encouragements`, `notifications`. Privacy columns on `userSettings`: `allowFindByEmail`, `allowFindByUsername`, `showProgressToFriends`, `allowEncouragement`, `muteEncouragements`, `socialFeaturesEnabled`. API routes under `/api/social/*`. Friends page at `/friends` with 3 tabs (Friends, Notifications, Privacy). Encouragement messages are preset (5 options), rate-limited to 3/friend/day and 10 total/day. Notification badge on Friends nav item updates every 60 seconds. User search uses leaderboard `displayName` or email prefix.
- **Push Notifications (iOS)**: `@capacitor/push-notifications` for device token registration. `apn` npm package for APNs server-side sending. `deviceTokens` DB table stores tokens per user+platform. Settings: master toggle + Daily Reminder, Friend Activity, and Milestone sub-toggles (stored in `userSettings`). Three notification types: daily reminder (sent from daily reading logic), social (friend requests, encouragements - fires alongside in-app notifications), milestone (new badge or title unlock via achievements system). Deep link navigation on tap via `pushNotificationActionPerformed` listener + wouter navigate. Gracefully no-ops if `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_PRIVATE_KEY` env vars are missing. Token auto-deduplication and invalid token cleanup. Admin endpoints: POST `/api/push/send`, GET `/api/push/status`.
- **Friend Profile Page**: Dedicated public profile at `/user/:userId`. Shows large avatar, display name, @username, level badge, bio, and 6-stat grid (streak, score, bible cycles, active days, best streak, level). Context-aware action buttons: Encourage (if friends), Add Friend (if none), Request Sent (if pending), Respond in Friends (if pending received). Remove friend flow with confirmation. Respects privacy settings. Friend cards in Friends list are now tappable (avatar, name, and chevron all navigate to profile).
- **Save Verse Feature**: Long-press (500ms) any verse in Home or Library read-along to pause audio and open a bottom sheet. Two actions: (1) Save to Folder stores the verse in one of two collections ("Questions for the Holy Spirit" / "His Messages to Me") visible in Profile > My Verses; (2) Send to a Friend shares the verse to a friend's Messages tab in Friends. DB tables: `verseCollections`, `savedVerses`, `verseMessages`. API: `/api/verse-collections`, `/api/saved-verses/:collectionId`, `/api/verse-messages`, `/api/verse-messages/received`, `/api/verse-messages/:id/read`, `/api/verse-messages/:id` (DELETE). Friends page has a third "Messages" tab with unread badge. Profile shows My Verses card with expandable collections.

### iOS / Native App
- **Capacitor**: Native iOS wrapper (`@capacitor/core`, `@capacitor/ios`, `@capacitor/status-bar`, `@capacitor/splash-screen`). Bundle ID: `com.theupperroom.app`. Loads `https://upperroomlearning.com` via WKWebView. `webDir: dist/public`. Status bar: light icons, dark navy background, overlaysWebView: true.
- **Stable native project**: The `ios/` Xcode project is committed to this repo and is the permanent source of truth. NEVER run `npx cap add ios` again. To update after web code changes: `git pull` + `npm run build` + `npx cap sync ios` on your Mac, then build in Xcode. See `NATIVE_WORKFLOW.md` for full details.
- **ViewController.swift**: Local Swift subclass of `CAPBridgeViewController` at `ios/App/App/ViewController.swift`. Sets WKWebView and scrollView background to `#081225` (dark navy) natively in `viewDidLoad` and `viewDidAppear`, eliminating the white bars at top and bottom. Main.storyboard uses this as the root view controller (`customClass="ViewController"`). Already registered in the Xcode project file (`project.pbxproj`) — no manual Xcode step needed.
- **Full-screen safe area fix**: Dark background (`#081225`) applied via inline styles on `<html>`, `<body>`, `#root` in `client/index.html` (before CSS/JS loads) and reinforced in `index.css`. Fixed dark-cap divs in `App.tsx` cover safe-area bands with `max(env(safe-area-inset-top,52px),52px)` and `max(env(safe-area-inset-bottom,16px),16px)`.
- **Resources**: `resources/icon.png` (1024x1024) and `resources/splash.png` (2732x2732 navy with centered icon) for `npx @capacitor/assets generate --ios`.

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