# The Upper Room

## Overview
"The Upper Room" is a spiritual devotional application providing daily Bible scripture readings, AI-generated meditations, and community features. It aims to offer a modern, engaging platform for spiritual growth, leveraging AI for personalized content and fostering user engagement through community and progress tracking. The project envisions significant market potential in the faith-based app sector by offering a unique blend of devotional content and cutting-edge technology.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture

### Core Technologies
- **Frontend**: React 18 with TypeScript, Wouter for routing, TanStack React Query for state management, Tailwind CSS with shadcn/ui components, Vite for building.
- **Backend**: Express.js with TypeScript, Drizzle ORM with PostgreSQL, Replit Auth for authentication (Passport.js), connect-pg-simple for session storage.
- **Data Models**: Users, Profiles, Daily Readings, Generated Meditations, Community Messages, Courses, Conversations, Meditation Progress, Scripture Progress, Admin Meditations, Videos, Admin Messages.

### Frontend Features
- Component-based architecture with protected routes.
- Responsive navigation (sidebar for desktop, bottom nav for mobile).
- Dark theme (navy blue and gold).
- Global audio player for persistent playback across pages with responsive positioning.
- PWA support with service worker for offline capabilities and caching.
- Internationalization (i18n) for English, Spanish, and Italian.

### Backend Features
- RESTful API design.
- Storage interface pattern for database operations.
- Modular integration system.
- SSE support for streaming AI responses.

### Admin Panel
- Comprehensive admin interface at `/admin` for `isAdmin` users.
- Features include user management, voice profile management, meditation script creation/editing, video management, and user messaging.

### Key Features
- **Progress Tracking**: Users can track time spent on meditations and scripture, with visual progress bars and weekly goals.
- **Authentication**: Handled via Replit's OpenID Connect, with session persistence in PostgreSQL.
- **Meditation Management**: Admin can create, publish, and manage meditation scripts. Quick add feature for auto-generating translations and gender variants.
- **Voice Cloning**: Integration with ElevenLabs allowing users to generate meditations in their own voice (2 free attempts).
- **Meditation Playlists**: Sequential playback of meditations with auto-advance and loop functionality.
- **Push Notifications**: Customizable daily reminders for scripture and meditation via service worker.
- **Community Reading Plan**: A 240-day Bible reading plan with auto-play of 5 chapters daily.
- **Bible Access**: Three modes for scripture access: Today's Reading (community plan with audio), Audio Bible (browse all books/chapters with audio), and Digital Bible (text-only).
- **Bible API Strategy**: Uses IQ Bible API (English KJV, Spanish RV1909) and Bolls.life API (Italian NR06) for consistent text and audio sourcing.
- **Read-Along Feature**: Collapsible scripture text panel synchronized with video playback.

## External Dependencies

### AI Services
- **OpenAI API**: Used via Replit AI Integrations for text generation (meditations), image generation, and speech-to-text/text-to-speech (voice features).
- **ElevenLabs API**: For user voice cloning functionality.

### Database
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