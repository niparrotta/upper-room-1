# The Upper Room

## Overview

A spiritual devotional application called "The Upper Room" that provides daily Bible scripture readings, AI-generated meditations, and community features. The application follows a modern full-stack architecture with a React frontend and Express backend, using PostgreSQL for data persistence. It integrates with OpenAI for generating personalized meditation content and uses Replit Auth for user authentication.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight React router)
- **State Management**: TanStack React Query for server state
- **Styling**: Tailwind CSS with shadcn/ui components (New York style)
- **Build Tool**: Vite with HMR support
- **Path Aliases**: `@/` maps to `client/src/`, `@shared/` maps to `shared/`

The frontend uses a component-based architecture with:
- Protected routes that require authentication
- Custom hooks for data fetching (`use-auth`, `use-readings`, `use-meditations`, `use-community`)
- Responsive navigation with sidebar (desktop) and bottom nav (mobile)
- Dark theme with navy blue and gold color palette

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **Database ORM**: Drizzle ORM with PostgreSQL
- **Authentication**: Replit Auth (OpenID Connect) with Passport.js
- **Session Storage**: PostgreSQL via connect-pg-simple
- **API Design**: RESTful endpoints defined in `shared/routes.ts`

Key backend patterns:
- Storage interface pattern (`IStorage`) for database operations
- Modular integration system under `server/replit_integrations/`
- Shared schema and route definitions between client and server
- SSE (Server-Sent Events) support for streaming AI responses

### Data Models
- **Users & Sessions**: Managed by Replit Auth integration (with isAdmin flag and phoneNumber)
- **Profiles**: Extended user data (subscription status, voice preferences)
- **Daily Readings**: Bible content with audio/video URLs and chapter lists
- **Generated Meditations**: AI-created content with optional audio
- **Community Messages**: Simple chat/discussion system
- **Courses**: Spiritual courses
- **Conversations/Messages**: Chat history for AI conversations
- **Meditation Progress**: Tracks time spent on meditations per user
- **Scripture Progress**: Tracks time spent on scripture reading per user
- **Admin Meditations**: Admin-uploaded meditation scripts for the library
- **Videos**: Admin-managed video content (YouTube or hosted)
- **Admin Messages**: Messages from admin to users

### Admin Features
The app includes a full admin panel accessible at `/admin` for users with `isAdmin = true`:
- **User Management**: View all users, their contact info, toggle admin status, send messages
- **Voice Management**: View voice status per user (Active/Processing/Failed/Pending/No Voice), delete voice profiles, reset clone attempts
- **Meditation Management**: Create, edit, publish/unpublish, delete meditation scripts
- **Video Management**: Add YouTube or hosted videos, manage publishing status
- **User Messaging**: Send direct messages to users from the admin panel

### Admin Voice Management API
- `GET /api/admin/voice-profiles` - List all user voice profiles
- `DELETE /api/admin/voice-profiles/:userId` - Delete user's voice (removes from ElevenLabs + local files + DB)
- `POST /api/admin/voice-profiles/:userId/reset-attempts` - Reset clone attempts to 0 (only updates existing profiles)

### Progress Tracking
Users can track their spiritual journey with:
- **Time Dedicated to God**: Shows total, weekly, and daily time spent in meditation and scripture
- **Progress Bars**: Visual progress toward weekly goals
- **Automatic Logging**: Time is logged when playing meditations or scripture chapters

### Authentication Flow
Authentication is handled through Replit's OpenID Connect provider:
1. User initiates login via `/api/login`
2. Replit handles OAuth flow
3. Session stored in PostgreSQL `sessions` table
4. User data upserted to `users` table on each login

## External Dependencies

### AI Services
- **OpenAI API**: Used via Replit AI Integrations for:
  - Text generation (meditation scripts)
  - Image generation (gpt-image-1 model)
  - Speech-to-text and text-to-speech (voice features)
- Environment variables: `AI_INTEGRATIONS_OPENAI_API_KEY`, `AI_INTEGRATIONS_OPENAI_BASE_URL`

### Database
- **PostgreSQL**: Primary database accessed via `DATABASE_URL` environment variable
- **Drizzle Kit**: Schema migrations via `npm run db:push`

### Authentication
- **Replit Auth**: OpenID Connect provider at `ISSUER_URL`
- Requires `SESSION_SECRET` and `REPL_ID` environment variables

### Frontend Libraries
- **Radix UI**: Headless UI primitives for accessibility
- **Lucide React**: Icon library
- **date-fns**: Date formatting
- **Framer Motion**: Animations (referenced in requirements)
- **Embla Carousel**: Carousel component

### Voice/Audio
- Custom AudioWorklet for streaming PCM16 playback
- MediaRecorder API for voice recording (WebM/Opus format)
- SSE streaming for real-time audio responses

### Global Audio Player
- **Persistent Playback**: Audio continues playing when navigating between pages
- **GlobalAudioContext**: React context at app root manages audio state (`client/src/contexts/GlobalAudioContext.tsx`)
- **GlobalMiniPlayer**: Floating mini player bar shown when audio is playing (`client/src/components/GlobalMiniPlayer.tsx`)
- **Scripture Audio**: Daily reading and Audio Bible use global player for persistent playback
- **Controls**: Play/pause, stop, seek functionality with progress tracking

### Meditations Page (Simplified)
- **Clean Card Layout**: Simple grid of meditation cards with play buttons
- **14 Default Meditations**: Each user sees ~14 meditations filtered by their language and gender preferences
- **Voice Replacement**: If user has uploaded a voice, their personalized audio replaces default audio
- **Fallback to Defaults**: When user deletes their voice profile, meditations revert to default audio
- **No Voice Cloning UI**: The meditation page focuses only on playing meditations - voice cloning is managed in Settings
- **Loop Playlist**: "Play All" plays each meditation 3 times before advancing to next

### Voice Cloning Feature (FREE)
- **ElevenLabs Integration**: Uses ElevenLabs API for voice cloning (`ELEVENLABS_API_KEY` env var)
- **User Voice Profiles**: Users can upload/record voice samples for cloning (managed in Settings)
- **Clone Attempt Limit**: Maximum 2 attempts per user to manage API costs
- **Pre-written Meditation Scripts**: Admin-managed scripts for voice synthesis
- **Voice Meditations**: Generated audio in user's cloned voice
- **Automatic Replacement**: When user has voice profile, meditations automatically use personalized audio
- **Error Handling**: Shows "failed" status with retry option if voice cloning fails
- **All features are free** - No payment required for any app functionality

### Meditation Auto-Generation
- **Quick Add Feature**: Admin enters just title + English script, system auto-creates 6 variants
- **API Endpoint**: POST `/api/admin/meditations/quick-add` with title, script, category, publishAll
- **Parallel Translation**: Spanish and Italian translations run in parallel using OpenAI GPT-4o
- **Languages**: English, Spanish, Italian (literal translations, no adaptation)
- **Gender Variants**: Male and female versions for each language (6 total variants)
- **Variant Grouping**: admin_meditations table uses parentId to link variants to original
- **Smart Filtering**: /api/meditation-scripts filters by user preferences (language + gender)
- **Fallback Logic**: exact match → language + neutral → any language → all published

### Meditation Playlist Feature
- **Play All Button**: Sequential playback of all meditation scripts
- **Auto-Advance**: Automatically plays next track when current one ends
- **Skip Controls**: Next/Previous buttons for manual navigation
- **Progress Indicator**: Shows current/total in playlist
- **Loop Mode**: Can still loop individual meditations

### Internationalization (i18n)
- **Languages Supported**: English, Spanish (Español), Italian (Italiano)
- **Library**: i18next with react-i18next
- **Detection**: Browser language auto-detection with localStorage persistence
- **Translation Coverage**: Navigation, profile, meditations, settings, voice cloning

### Push Notifications
- **Service Worker**: Registered at `/sw.js` for background notifications
- **Daily Reminders**: Separate reminders for scripture and meditation
- **Customizable Times**: Users can set reminder times in settings
- **Permission Handling**: Graceful permission request flow

### User Settings
- Language preference
- Notification settings (enable/disable, scripture time, meditation time)
- Stored in database for persistence across devices

### Progress Tracking (Updated)
- **Time with God**: Scripture listening tracked separately
- **Meditation Tools**: Meditation time tracked as "amplification tools"
- Separate weekly goals for each category (30 min each)

### PWA & Offline Support
- **Service Worker**: Enhanced `/sw.js` with multi-strategy caching
  - Cache-first for media (audio/video) including cross-origin content
  - Network-first for API requests with offline fallback
  - Stale-while-revalidate for static assets
- **Manifest**: PWA manifest at `/manifest.json` for installable app
- **Offline Hook**: `use-offline.ts` manages service worker communication
  - Tracks online/offline status
  - Provides cacheMedia/deleteMedia functions
  - Reports cache status and storage used
- **Download Features**: 
  - Home page: Download today's chapters for offline use
  - Settings page: View storage used and clear cache
  - Meditations: Download indicator shows cached status
- **Meditation Player**: Full-featured player component (`MeditationPlayer.tsx`)
  - Loop playback for continuous meditation
  - Offline download button
  - Time tracking with progress bar
  - Mute toggle and playback controls

### Community Reading Plan
- **Static Reading Plan**: 240-day Bible reading plan in `client/src/lib/readingPlan.ts`
- **Start Date**: December 16, 2025 (Day 1 = Genesis 1-5)
- **Day Calculation**: `getCurrentReadingDay()` calculates current day based on start date
- **5 Chapters Per Day**: Each day covers approximately 5 chapters
- **Combined Books**: Short books are combined (Obadiah+Jonah, 2 John+3 John+Jude)
- **Schema**: `readingPlan` and `chapterVideos` tables for admin-uploaded video content
- **Auto-Play Queue**: Sequential playback of all chapters with progress tracking
- **Admin Interface**: Reading Plan tab to manage plans and chapter videos

### Bible Curriculum (Book Data)
- **Source File**: `client/src/lib/bibleCurriculum.ts`
- **Purpose**: Provides Bible book metadata (names, total chapters) for the Audio Bible library
- **Data**: Organized by Old Testament and New Testament
- **Usage**: Library.tsx imports BIBLE_CURRICULUM to display books with their total chapter counts

### Three Reading Modes (Navigation Order)
The app provides three distinct ways to access scripture (accessible via navigation):
1. **Today's Reading** - Community reading plan with auto-play for 5 chapters (`/`) using `DailyReadingPlayer` component
2. **Audio Bible** - Browse all Bible books with individual chapters at `/library` using `SingleChapterPlayer` component
3. **Digital Bible** - Text-only scripture reading at `/reading-library` with static book/chapter data
4. **Meditations** - Pre-written meditation scripts from admin panel at `/meditations`

**Key Difference**: Today's Reading groups 5 chapters for sequential auto-play, while Audio Bible shows individual chapters like a real Bible.

### Bible API Strategy (Unified Approach)

The app uses unified APIs per language to ensure consistent text and audio sourcing:

#### IQ Bible API (English & Spanish) - `server/iq-bible-api.ts`
- **Purpose**: Unified text AND audio source for English and Spanish
- **Endpoint**: GET `/api/bible/chapter/:bookName/:chapter?language=XX`
- **Versions by Language**:
  - English (en): KJV (King James Version) - text + audio
  - Spanish (es): RV1909 (Reina-Valera 1909) - text + audio
- **Environment**: `RAPIDAPI_KEY`
- **Note**: Audio loading may take 5-10 seconds due to API latency

#### Bolls.life API (Italian) - `server/bolls-bible-api.ts`
- **Purpose**: Italian scripture text (audio pending Bible Brain API key)
- **Endpoint**: GET `/api/bible/chapter/:bookName/:chapter?language=it`
- **Version**: NR06 (Nuova Riveduta 2006)
- **No API key required** (public CDN)
- **Audio Status**: Returns `audioComingSoon: true` - Italian audio is intentionally null until Bible Brain API key is obtained

#### Audio Players
- `SingleChapterPlayer` in Library.tsx for individual chapters
- `HomeAudioBiblePlayer` in Home.tsx for Today's Reading with auto-advance

#### Audio Coming Soon (Italian)
When Italian is selected, the UI displays translated messages:
- "Audio Coming Soon" / "Audio in Arrivo"
- "Read the scripture text below" / "Leggi il testo delle Scritture qui sotto"

### Read-Along Feature
- **Collapsible Text Panel**: Users can expand/collapse scripture text while video plays
- **Text Content Storage**: `chapterVideos.textContent` field stores optional scripture text
- **Scripture Chapters Table**: `scriptureChapters` table for standalone text-only chapters
- **API Endpoints**: 
  - GET `/api/scripture-chapters/:bookName/:chapterNumber` - Get single chapter text
  - GET `/api/scripture-chapters` - List all chapters
  - POST/PATCH `/api/scripture-chapters` - Admin-only create/update