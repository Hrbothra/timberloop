# TIMBERLOOP Architecture

## Overview
TIMBERLOOP is a gamified focus productivity app that helps users build deep work habits through game mechanics, visual progression (forest growth), and achievement systems. The application follows a domain-driven design with event-driven architecture.

## Core Principles
1. **Product-First Approach**: Focus on essential product systems that deliver core value
2. **Bounded Contexts**: Clear separation between different domains (Timer, Forest, Shop, Achievements, etc.)
3. **Event-Driven Communication**: Loose coupling between services through domain events
4. **Server Authority**: Critical game state (points, XP, etc.) is validated and controlled by the server
5. **Progressive Enhancement**: Core functionality works without JavaScript, enhanced with React

## System Boundaries
### In Scope (Essential Product Systems)
- Timer / Focus Sessions (Core mechanic)
- Forest Visualization (Progress representation)
- Achievement System (Motivation and rewards)
- Shop (Cosmetic items only - no pay-to-win)
- AI Coach (Guidance and tips, read-only)
- Goals System (User-defined objectives)
- Two-Device Session Sync (Optional device pairing for Monk Mode)
- Notes & Learning System (Reflection and knowledge capture)
- Ranked Leaderboard (Session-based competition)
- Monk Mode (Distraction prevention)
- Audio/Environment (Focus-enhancing sounds)

### Out of Scope (Non-Essential Complexity)
- Traditional XP/Points submission from client
- Virtual economy with tradable currency
- Complex multiplayer systems
- Extensive social features beyond leaderboards
- Real-time collaborative features
- Advanced RPG mechanics
- Inventory systems with gameplay impact

## Technical Architecture

### Frontend (React 18 + Vite)
- **Framework**: React 18 with hooks
- **Bundler**: Vite for fast development builds
- **Styling**: Tailwind CSS for utility-first styling
- **State Management**: 
  - Zustand for global state (migrating to UI-only use)
  - React Query / SWR for server state (to be implemented)
- **Routing**: React Router v6
- **UI Components**: Lucide React for icons, Framer Motion for animations
- **3D Visualization**: React Three Fiber and Drei for forest visualization
- **Testing**: Vitest with React Testing Library
- **Linting**: ESLint with security plugin

### Backend (Express.js + PostgreSQL)
- **Framework**: Express.js
- **Database**: PostgreSQL (migrated from SQLite)
- **API**: RESTful endpoints with JSON payloads
- **Authentication**: JWT-based authentication (to be implemented)
- **Security**: 
  - Password hashing (bcrypt)
  - CSRF protection
  - Security headers (helmet)
  - Rate limiting
  - Input validation and sanitization
- **Testing**: Vitest
- **Environment**: Node.js

### Domain Services (Event-Driven)
Each core domain has its own service with clear responsibilities:

1. **Timer Service**: Manages focus sessions, tracks time, validates session completion
2. **Forest Service**: Handles tree/plant growth, unlocks, visual state
3. **Achievement Service**: Tracks and awards achievements based on user actions
4. **Shop Service**: Manages cosmetic item catalog and purchases (no gameplay impact)
5. **Goals Service**: Handles user-defined goals and progress tracking
6. **Notes Service**: Manages learning notes and reflections
7. **Leaderboard Service**: Calculates and maintains ranked leaderboards
8. **AI Coach Service**: Provides tips and guidance (read-only, no data modification)
9. **Session Service**: Handles two-device synchronization for Monk Mode
10. **Audio Service**: Manages focus-enhancing sounds and environments

### Event-Driven Communication
- Services communicate through domain events
- Events are published when significant actions occur (session completed, achievement unlocked, etc.)
- Other services subscribe to relevant events to update their state
- This creates loose coupling and allows for easy extension

### Data Flow
1. User interacts with frontend (starts timer, completes session)
2. Frontend sends request to appropriate backend API endpoint
3. Backend validates request (server authority) and processes through domain service
4. Domain service updates its state and publishes relevant domain events
5. Other services listen to events and update their state accordingly
6. Backend sends updated state to frontend
7. Frontend updates UI to reflect new state

### Key Architectural Decisions

#### State Management Migration
- Moving from global Zustand state for all data to:
  - UI-only state in Zustand (UI preferences, form states, etc.)
  - Server state managed through React Query/SWR or similar
  - This reduces complexity and ensures data consistency

#### Points System Replacement
- Replaced traditional XP system with Points system:
  - Points = focus minutes / 10
  - Achievement-based +5 Points rewards
  - Points used only for cosmetic shop purchases
  - No client-side XP/Points submission to prevent cheating

#### Forest System
- Data-driven unlock curves rather than hard-coded levels
- Visual progression represents real focus time investment
- Different tree/plant species unlock based on cumulative focus time

#### Achievement System
- Based on meaningful milestones and behaviors
- Awards Points (cosmetic currency) upon completion
- Designed to encourage positive habits rather than addictive loops

#### Monk Mode Implementation
- Uses Page Visibility API to detect tab/window switching
- Optional device pairing via QR code or similar for enhanced detection
- Focuses on self-awareness rather than punitive measures

#### Security Approach
- Defense in depth with multiple layers:
  - Input validation/sanitization
  - Proper authentication and authorization
  - Security headers and CSP
  - Rate limiting
  - Regular dependency scanning
  - Secure defaults
- Zero trust principle: never trust client input, always validate on server

## Deployment Architecture
- **Development**: Local development with Vite dev server and Express.js
- **Production**: 
  - Frontend: Static files served via CDN (Netlify/Vercel/similar)
  - Backend: Node.js server (Render/AWS/similar)
  - Database: PostgreSQL managed service
- **Environment Variables**: 
  - Separate .env files for different environments
  - Validation of required variables on startup
  - No secrets in client-side code

## Quality Attributes

### Performance
- Fast initial load through code splitting and lazy loading
- Efficient rendering with React 18 concurrent features
- Optimized 3D rendering with requestAnimationFrame
- Caching strategies for API responses

### Scalability
- Stateless backend services enable horizontal scaling
- Database connection pooling
- CDN for static assets
- Event-driven architecture allows independent service scaling

### Maintainability
- Clear separation of concerns
- Well-defined domain boundaries
- Comprehensive documentation
- Consistent code formatting (Prettier)
- Linting with security focus
- Automated testing (unit and integration)

### Security
- Regular dependency audits (npm audit, Dependabot)
- Security linting during development
- OWASP Top 10 considerations
- Secure coding practices
- Regular security reviews

## Future Enhancements
- Implementation of React Query/SWR for server state
- WebSocket connection for real-time updates (optional)
- Enhanced AI Coach with RAG capabilities
- Additional focus techniques (Pomodoro variants, etc.)
- Expanded forest biomes and species
- Seasonal events and limited-time cosmetic items
- Accessibility improvements (WCAG compliance)
- Internationalization (i18n) support

## Decision Log
[To be maintained as architectural decisions are made during implementation]

## Related Documentation
- [DEVELOPMENT.md](DEVELOPMENT.md) - Development setup, guidelines, and processes
- [PROJECT_PLAN.md] - Implementation roadmap and milestones (to be created)
- API documentation (to be generated)