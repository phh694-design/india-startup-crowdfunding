# IndiaStart - Crowdfunding Platform

## Overview

IndiaStart is a reward-based crowdfunding platform tailored for Indian creators, startups, and social causes. Users can discover and back projects across categories like Tech, Film, Art, Social, and Games. Creators can launch campaigns with funding goals, deadlines, and receive pledges from backers.

The application follows a full-stack TypeScript architecture with a React frontend, Express backend, and PostgreSQL database. It uses Replit Auth for user authentication and implements a clean API contract pattern for type-safe communication between client and server.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight client-side routing)
- **State Management**: TanStack React Query for server state caching and synchronization
- **Styling**: Tailwind CSS with shadcn/ui component library (New York style variant)
- **Animations**: Framer Motion for page transitions and UI animations
- **Forms**: React Hook Form with Zod validation via @hookform/resolvers
- **Build Tool**: Vite with path aliases (@/ for client/src, @shared/ for shared)

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **HTTP Server**: Node.js http module wrapping Express
- **API Pattern**: RESTful endpoints defined in shared/routes.ts with Zod schemas for type-safe contracts
- **Session Management**: express-session with connect-pg-simple for PostgreSQL-backed sessions
- **Authentication**: Replit Auth (OpenID Connect) with Passport.js integration

### Data Storage
- **Database**: PostgreSQL
- **ORM**: Drizzle ORM with drizzle-zod for schema-to-validation integration
- **Schema Location**: shared/schema.ts (tables) and shared/models/auth.ts (auth tables)
- **Migrations**: Drizzle Kit with `db:push` command

### Key Design Patterns
1. **Shared API Contract**: The shared/routes.ts file defines all API endpoints with their input/output Zod schemas, enabling type safety across the stack
2. **Modular Auth Integration**: Replit Auth is isolated in server/replit_integrations/auth/ with separate files for setup, routes, and storage
3. **Storage Abstraction**: Database operations are abstracted through IStorage interface in server/storage.ts
4. **Component-Based UI**: shadcn/ui components in client/src/components/ui/ provide consistent, accessible UI primitives

### Creator Verification (Basic KYC)
- **Table**: `creatorVerifications` stores basic creator identity info
- **Fields**: legalName, startupName, city, state (India), linkedinUrl, idType (PAN/Aadhaar/Passport)
- **Flow**: Creators must complete verification before launching projects
- **Badge**: "Verified (Basic)" or "Unverified" badge shown on project pages
- **API**: GET/POST /api/verification, GET /api/verification/status
- **Note**: This is basic verification only - no document upload at this stage. For payouts above ₹50,000, additional KYC may be required per RBI guidelines

### Project Approval Workflow
- **Status Workflow**: `pending_approval` → `active` → `completed`/`cancelled`
- **Validation Rules**:
  - Description must be at least 100 characters
  - Deadline cannot exceed 60 days from today
  - At least 1 reward tier is required
- **Admin Approval**: New projects default to "pending_approval" status and require manual admin approval before going live
- **UI Indicators**: "Pending Approval" badge shown on project cards and detail pages for unapproved projects
- **Pledge Protection**: Backend blocks pledges for projects not in "active" status

### Admin Dashboard
- **Access**: /admin route, visible only to users with isAdmin=true
- **Database Fields**: 
  - users.isAdmin (boolean, default false) - admin role flag
  - projects.isFlagged/flagReason - flag suspicious campaigns
  - projects.isPaused/pauseReason - pause active campaigns
- **Features**:
  - Overview stats: pending, active, flagged, paused counts
  - Tabs: Pending Approval, All Projects, Flagged
  - Actions: Approve, Reject, Flag/Unflag, Pause/Unpause
  - Creator verification details visible for each project
- **API Endpoints**:
  - GET /api/admin/check - Check if current user is admin
  - GET /api/admin/projects - All projects with verification details
  - POST /api/admin/projects/:id/approve - Approve pending project
  - POST /api/admin/projects/:id/reject - Reject pending project
  - POST /api/admin/projects/:id/flag - Flag project (requires reason)
  - POST /api/admin/projects/:id/unflag - Remove flag
  - POST /api/admin/projects/:id/pause - Pause campaign (requires reason)
  - POST /api/admin/projects/:id/unpause - Resume campaign
- **Security**: isAdmin middleware protects all admin routes
- **Note**: To make a user admin, manually set isAdmin=true in the users table

### Reward Tiers
- **Table**: `rewardTiers` stores pledge levels with rewards
- **Fields**: title, description, amount, estimatedDelivery, maxBackers (optional), currentBackers
- **Flow**: Creators define reward tiers during project creation
- **API**: GET /api/projects/:id/tiers returns reward tiers for a project
- **Display**: Reward tiers shown on project detail pages with pledge amounts and estimated delivery dates

### Reward Fulfillment Tracking
- **Fields on pledges**: rewardStatus (pending/in_progress/delivered), statusNote (optional creator message)
- **Backer Dashboard**: "My Rewards" tab shows all pledges with status badges and project info
- **Creator Dashboard**: "Fulfillment" tab allows creators to update reward status via dropdown
- **API**: 
  - GET /api/me/pledges - Backer's pledges with project/tier details
  - GET /api/creator/pledges - All pledges for creator's projects
  - PATCH /api/creator/pledges/:pledgeId/status - Update reward status (creator-only)
- **Authorization**: Creators can only update pledges for their own projects

### Community Features (Updates & Q&A)
- **Project Updates**: Creators can post announcements/milestones to keep backers informed
  - Table: `projectUpdates` (id, projectId, creatorId, title, content, createdAt)
  - API: GET/POST /api/projects/:id/updates, DELETE /api/updates/:updateId
  - Only project creator can create/delete updates
- **Public Q&A/Comments**: Logged-in users can ask questions on project pages
  - Table: `projectComments` (id, projectId, userId, content, parentId, isPinned, isHidden, createdAt)
  - Threading: parentId for replies
  - Pinning: Creators can pin official replies (isPinned flag)
  - Moderation: Hide instead of delete (isHidden flag), creator can hide any comment
  - API: GET/POST /api/projects/:id/comments, PATCH /api/comments/:id/pin, PATCH /api/comments/:id/hide, DELETE /api/comments/:id
- **Access Rules**:
  - Updates: Only creator can create/delete
  - Comments: Any logged-in user can post
  - Pin: Only creator
  - Hide/Delete: Creator or comment author

### Razorpay Payment Integration
- **Payment Flow**: Create order → Razorpay checkout → Verify signature → Create pledge
- **Tables**: 
  - `paymentTransactions`: Tracks Razorpay orders, payment status, refund status, and links to pledges
  - `creatorPayouts`: Tracks payouts to creators after campaign success with eligibility dates
  - `fundingEvents`: Audit log for compliance tracking of all funding state changes
- **API Endpoints**:
  - POST /api/payments/create-order: Creates Razorpay order for pledge
  - POST /api/payments/verify: Verifies payment signature and creates pledge
  - POST /api/webhooks/razorpay: Handles payment events (authorized, captured, failed, refunded)
- **Environment Variables Required**:
  - RAZORPAY_KEY_ID: Razorpay Key ID (starts with rzp_)
  - RAZORPAY_KEY_SECRET: Razorpay Key Secret
  - RAZORPAY_WEBHOOK_SECRET: Webhook secret for signature verification
- **Payment Methods**: UPI, Cards, Net Banking, Wallets (all via Razorpay checkout)
- **Security**: HMAC SHA256 signature verification for both payments and webhooks

### Escrow-Like Funding Logic (RBI Compliant)
- **Funding State Machine**: 
  - `funding` → Campaign is live, accepting pledges
  - `succeeded_hold` → Goal reached, funds held for 7 days
  - `ready_for_payout` → Hold period complete, eligible for payout
  - `paid_out` → Creator has been paid
  - `failed_refund_pending` → Deadline passed without goal, refunds in progress
  - `failed_refunded` → All refunds processed
- **Automatic Processing**:
  - Scheduler runs every 60 minutes to check deadlines
  - Failed campaigns: Auto-refund all backers via Razorpay
  - Successful campaigns: 7-day hold period before payout eligibility
- **API Endpoints**:
  - GET /api/projects/:id/funding-status - Public funding state and payout info
  - GET /api/projects/:id/my-refund-status - Backer's refund status
  - GET /api/creator/payouts - Creator's payout status for all projects
  - POST /api/admin/run-escrow-jobs - Manual trigger for testing
- **Escrow Service** (server/escrow-service.ts):
  - Processes project deadlines and determines success/failure
  - Creates refunds via Razorpay for failed campaigns
  - Creates payout records with eligibility dates for successful campaigns
  - Logs all state changes to fundingEvents for compliance
- **RBI Compliance**: Platform doesn't hold funds - all payment processing through Razorpay gateway
- **Fee Structure**: 5% platform fee + 18% GST on platform fee deducted from creator payout

### Build System
- **Development**: tsx for running TypeScript directly, Vite dev server with HMR
- **Production**: esbuild bundles server code, Vite builds client to dist/public

## External Dependencies

### Database
- **PostgreSQL**: Primary data store, connection via DATABASE_URL environment variable
- **connect-pg-simple**: Session storage in PostgreSQL sessions table

### Authentication
- **Replit Auth**: OpenID Connect provider (ISSUER_URL defaults to https://replit.com/oidc)
- **Required Environment Variables**: 
  - DATABASE_URL (PostgreSQL connection string)
  - SESSION_SECRET (for session encryption)
  - REPL_ID (provided by Replit environment)

### Third-Party Libraries
- **Passport.js**: Authentication middleware with OpenID Connect strategy
- **openid-client**: OpenID Connect client for token management
- **memoizee**: Caching OIDC configuration discovery

### UI/UX Dependencies
- **Radix UI**: Headless component primitives (dialogs, dropdowns, tooltips, etc.)
- **Lucide React**: Icon library
- **date-fns**: Date formatting and manipulation
- **embla-carousel-react**: Carousel functionality