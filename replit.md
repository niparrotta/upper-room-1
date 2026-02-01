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
- **Users & Sessions**: Managed by Replit Auth integration
- **Profiles**: Extended user data (subscription status, voice preferences)
- **Daily Readings**: Bible content with audio/video URLs and chapter lists
- **Generated Meditations**: AI-created content with optional audio
- **Community Messages**: Simple chat/discussion system
- **Courses**: Locked/purchaseable spiritual courses
- **Conversations/Messages**: Chat history for AI conversations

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