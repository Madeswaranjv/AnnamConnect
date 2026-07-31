# AnnamConnect

AnnamConnect is a full-stack food rescue platform that connects food donors, recipient organizations, volunteers, and admins in one workflow. The project combines a React/Vite frontend with an Express/MongoDB backend, realtime notifications and messaging via Socket.IO, geolocation-aware food discovery, role-based access control, and seed data for realistic local demos.

The current codebase is organized as a small workspace:

- `annamconnect/`: frontend app
- `server/`: backend API
- `package.json` at the repo root: seed helpers for the backend dataset

## What The Product Does

The platform is built around one core flow:

1. Donors post surplus food with quantity, dietary information, expiry, pickup location, and optional images.
2. Recipients and volunteers discover nearby food using filters, saved searches, and a map view.
3. Recipients can claim food and open a direct chat with the donor.
4. Admins can review users, moderate food posts, inspect volunteers, and read contact submissions.
5. The system tracks analytics, donor trust, badges, and activity over time.

## Main Features

- Role-based authentication for `donor`, `recipient`, `volunteer`, and `admin`
- JWT access token + refresh token flow
- Profile management with saved radius, saved location, and saved searches
- Food posting with:
  - quantity bands
  - dietary categories
  - pickup vs delivery preference
  - expiry window logic
  - up to 3 image uploads
  - optional Google Places autocomplete
- Food discovery with:
  - text search
  - category, dietary, quantity, and time-window filters
  - sort by nearest, recent, expiring, or highest-rated
  - geolocation-based nearby search
  - interactive Leaflet map
- Realtime features:
  - live notifications
  - unread badges
  - room-based messaging
- Trust and reputation:
  - user ratings
  - average rating
  - trust score
  - earned badges
  - verified donor logic
- Admin operations:
  - user ban/unban
  - promote user to admin
  - food moderation
  - volunteer oversight
  - contact inbox review
- Analytics and impact dashboards
- Volunteer registration and listing
- PWA setup with offline fallback page
- Basic multilingual UI support for English, Tamil, and Hindi

## User Roles

| Role | Capabilities |
| --- | --- |
| `donor` | Create and manage food posts, receive claim notifications, chat with recipients |
| `recipient` | Discover and claim food, save searches, receive nearby alerts, message donors |
| `volunteer` | Register as a volunteer, receive nearby food alerts, participate in rescue coordination |
| `admin` | Full operational access to admin routes and admin dashboard tools |

Note: the registration page still uses the label `receiver` in the UI and maps it internally to `recipient`.

## Tech Stack

### Frontend

- React 18
- TypeScript
- Vite 6
- React Router
- TanStack Query
- Axios
- Tailwind CSS 4
- MUI + Radix UI primitives
- Leaflet + React Leaflet
- Recharts
- i18next
- Socket.IO client
- `vite-plugin-pwa`

### Backend

- Node.js
- Express 5
- MongoDB + Mongoose
- JWT authentication
- bcryptjs
- Socket.IO
- multer
- Cloudinary
- express-rate-limit
- helmet
- compression
- node-cron
- express-validator

## Architecture Overview

### Frontend responsibilities

The frontend handles routing, auth/session state, TanStack Query caching, Socket.IO subscriptions, map rendering, and all user-facing pages.

Important frontend patterns in this repo:

- Axios interceptor attaches the bearer token automatically.
- A refresh-token flow retries failed `401` API requests.
- `AuthContext` centralizes login, registration, logout, profile refresh, and saved-search actions.
- `SocketContext` manages realtime notifications, unread counts, and message badges.
- Protected routes gate `messages`, `profile`, and `admin`.
- Localhost startup explicitly unregisters service workers to avoid stale-cache issues during development.

### Backend responsibilities

The backend exposes REST APIs, persists all data to MongoDB, manages JWT verification, schedules hourly expiry sync, and pushes realtime events through Socket.IO.

Important backend behaviors:

- `connectDB()` is awaited before the server starts.
- Auth routes are rate-limited.
- Allowed frontend origins come from `CLIENT_URLS`.
- Expired posts are archived automatically.
- Posts expiring within 2 hours are marked as `isExpiringSoon`.
- Claiming a post updates both donor and recipient stats.
- Nearby notifications are emitted only when a new post matches a user's saved location, radius, and saved-search filters.

## Repository Layout

```text
Annam-Connect/
├─ README.md
├─ package.json                  # root helper scripts for seeding
├─ annamconnect/                 # frontend app
│  ├─ public/
│  │  ├─ annam-icon.svg
│  │  ├─ offline.html
│  │  └─ images/
│  ├─ src/
│  │  ├─ app/
│  │  │  ├─ components/
│  │  │  ├─ pages/
│  │  │  └─ providers/
│  │  ├─ config/
│  │  ├─ context/
│  │  ├─ services/
│  │  ├─ styles/
│  │  └─ types/
│  ├─ package.json
│  └─ vite.config.ts
└─ server/                       # backend API
   ├─ config/
   ├─ controllers/
   ├─ middleware/
   ├─ models/
   ├─ routes/
   ├─ scripts/
   ├─ utils/
   ├─ index.js
   └─ package.json
```

## Frontend Pages And UX

| Route | Purpose | Access |
| --- | --- | --- |
| `/` | Landing page with platform positioning and role-specific entry points | Public |
| `/about` | Mission, story, and problem statement | Public |
| `/how-it-works` | Food rescue workflow explanation | Public |
| `/register` | Combined register/login experience | Public |
| `/post-food` | Donor flow for creating food listings | Authenticated, practically donor/admin |
| `/find-food` | Search, filter, map, claim, and start chat | Public browsing, auth needed for claim/save/chat |
| `/volunteers` | Volunteer explainer, active volunteer list, signup form | Public |
| `/contact` | Contact form and FAQ | Public |
| `/impact` | Platform-wide impact charts | Public |
| `/messages` | Realtime threaded chat | Authenticated |
| `/profile` | User analytics, badges, trust, donation history | Authenticated |
| `/admin` | Operational dashboard for moderation and oversight | Admin only |

### Notable frontend flows

- `PostFood` uses React Hook Form + Zod validation.
- `PostFood` can preload contact details from the logged-in user.
- `PostFood` supports up to 3 image uploads and optional Google Places autocomplete through `VITE_GOOGLE_MAPS_API_KEY`.
- `FindFood` supports deferred search suggestions, location-aware fetching, saved searches, donor contact initiation, and optimistic claim updates.
- `Messages` joins Socket.IO rooms and refetches messages when `message:new` events arrive.
- `Impact` renders analytics with Recharts.
- `Profile` shows impact totals, trust metrics, and earned badges.
- `Navbar` exposes theme toggle, language switcher, notification drawer, and unread message counts.

## Backend API Overview

### Health and platform

- `GET /api/health`

### Auth

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password/:token`
- `GET /api/auth/verify-email/:token`
- `GET /api/auth/me`
- `PUT /api/auth/profile`
- `POST /api/auth/saved-searches`
- `POST /api/auth/logout`

### Food

- `GET /api/food`
- `GET /api/food/nearby`
- `GET /api/food/suggestions`
- `GET /api/food/image-preview`
- `GET /api/food/:id`
- `POST /api/food`
- `PUT /api/food/:id`
- `DELETE /api/food/:id`
- `PUT /api/food/:id/claim`

Note: `/api/foods` is also wired as an alias to the same food routes.

### Volunteers

- `GET /api/volunteers`
- `GET /api/volunteers/:id`
- `POST /api/volunteers`
- `PUT /api/volunteers/:id`
- `DELETE /api/volunteers/:id`

### Contact

- `POST /api/contact`
- `GET /api/contact` admin only

### Messaging

- `GET /api/messages/threads`
- `GET /api/messages/:roomId`
- `POST /api/messages/rooms`
- `POST /api/messages`

### Notifications

- `GET /api/notifications`
- `PATCH /api/notifications/read-all`
- `PATCH /api/notifications/:id/read`

### Ratings

- `GET /api/ratings/:userId`
- `POST /api/ratings`

### Analytics

- `GET /api/analytics/overview`
- `GET /api/analytics/user/:id`

### Admin

- `GET /api/admin/overview`
- `GET /api/admin/users`
- `PATCH /api/admin/users/:id`
- `GET /api/admin/food-posts`
- `PATCH /api/admin/food-posts/:id`
- `GET /api/admin/volunteers`
- `PATCH /api/admin/volunteers/:id`
- `GET /api/admin/contacts`
- `PATCH /api/admin/contacts/:id/reply`

## Data Model Summary

### `User`

Stores:

- identity and auth fields
- role
- address and avatar
- language
- saved location and radius
- saved searches
- ratings and badges
- trust-related stats
- refresh tokens
- password reset and email verification tokens
- active/inactive state

Derived values:

- `averageRating`
- `isVerifiedDonor`
- `trustScore`

### `FoodPost`

Stores:

- title, description, quantity, quantity value
- category and dietary type
- availability window
- delivery option
- address and geo coordinates
- uploaded or resolved images
- owner and claimant
- expiry status and moderation status
- contact details

Important status values:

- `available`
- `claimed`
- `archived`

Important moderation values:

- `approved`
- `pending`
- `rejected`
- `flagged`

### `Volunteer`

Stores:

- contact details
- city and area
- availability
- skills
- application status
- shift assignment
- volunteer hours

### `Message`

Stores:

- room id
- linked food post
- sender and recipient
- participants
- body
- read markers

### `Notification`

Stores:

- target user
- notification type
- title and body
- metadata
- read state

### `Contact`

Stores:

- inbound contact form submission
- read state
- optional admin reply

## Realtime Events

Socket.IO is initialized on the backend and consumed in the frontend `SocketContext`.

Supported behavior in the current implementation:

- User sockets join a private room: `user:<userId>`
- Chat windows join a room-specific channel: `room:join`
- Backend emits:
  - `notification:new`
  - `message:new`
  - `message:badge`

## Food Search, Geo, And Notifications

The project has a stronger geospatial layer than a typical CRUD app:

- `FoodPost.location.coordinates` and `User.savedLocation.coordinates` are indexed as `2dsphere`.
- Nearby search uses MongoDB geospatial querying.
- Users can save a radius and saved-search filters.
- When a new food post is created, the backend checks nearby users and only notifies those whose saved location, radius, and saved filters match the post.

## Image Handling

Food images can come from three sources:

1. Manual upload through multipart form data
2. A preferred URL
3. Auto-resolved preview images

Auto-resolve logic tries:

1. Pexels
2. Pixabay
3. Unsplash
4. Local fallback SVGs in `annamconnect/public/images`

If Cloudinary is configured, uploads go to Cloudinary.

If Cloudinary is not configured, the backend falls back to a base64 data URL. That is convenient for local development, but it is not a production-grade storage strategy.

## Analytics And Trust System

The app tracks both platform-wide and user-specific impact:

- total meals saved
- estimated kilograms rescued
- monthly post history
- category distribution
- regional distribution
- volunteer counts
- user donation history
- volunteer hours
- ratings and reviews
- trust score
- badge achievements

Badges are currently awarded when rating updates run and when seed logic populates demo users.

## Environment Variables

### Backend `server/.env`

The code currently uses these variables:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/annamconnect
JWT_SECRET=change-me
JWT_REFRESH_SECRET=change-me-too
JWT_EXPIRE=15m
JWT_REFRESH_EXPIRE=30d
CLIENT_URLS=http://localhost:5173
NODE_ENV=development

# Optional image upload
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

# Optional external food preview providers
PEXELS_API_KEY=
PIXABAY_API_KEY=
UNSPLASH_ACCESS_KEY=
```

Notes:

- `JWT_REFRESH_SECRET` is optional in code. If omitted, refresh tokens reuse `JWT_SECRET`.
- `CLIENT_URLS` accepts a comma-separated list.
- The repo currently has a local `server/.env` with a minimal development configuration already present.

### Frontend `.env`

The frontend uses Vite env vars:

```env
VITE_API_URL=http://localhost:5000
VITE_GOOGLE_MAPS_API_KEY=
```

Notes:

- `VITE_API_URL` should point to the backend origin, not include `/api`.
- `VITE_GOOGLE_MAPS_API_KEY` is optional. Without it, address autocomplete in `PostFood` simply stays disabled.

## Local Development

### Prerequisites

- Node.js 18+ recommended
- npm
- MongoDB running locally

### Install

From the repo root:

```bash
cd server
npm install
```

```bash
cd annamconnect
npm install
```

### Start the backend

```bash
cd server
npm run dev
```

Backend default URL:

```text
http://localhost:5000
```

### Start the frontend

```bash
cd annamconnect
npm run dev
```

Frontend default URL:

```text
http://localhost:5173
```

### Health check

Open:

```text
http://localhost:5000/api/health
```

Expected response:

```json
{
  "success": true,
  "message": "AnnamConnect API is running"
}
```

## Available Scripts

### Root

```bash
npm run seed
npm run seed:reset
```

### Frontend

```bash
npm run dev
npm run build
npm run typecheck
```

### Backend

```bash
npm run dev
npm run start
```

## Seed Data

The repo includes a strong mock-data script at `server/scripts/seedMockData.js`.

What it seeds:

- admins
- donors
- recipients and NGOs
- volunteer profiles
- live and historical food posts
- contact submissions
- threaded messages
- notifications
- ratings and badges

Covered cities include:

- Chennai
- Coimbatore
- Madurai
- Bengaluru
- Hyderabad
- Mumbai
- Delhi

Run it from the repo root:

```bash
npm run seed
```

Reset seeded records and reseed:

```bash
npm run seed:reset
```

Important note:

- `--reset` does not drop the entire database.
- It removes records associated with the scripted seed dataset and recreates them.

### Demo Accounts

The seed script prints these demo logins:

- Admin: `admin@annamconnect.com` / `Annam@123`
- Donor: `donor1@gmail.com` / `Annam@123`
- NGO/Receiver: `ngohelp@trust.org` / `Annam@123`
- Volunteer: `volunteer1@gmail.com` / `Annam@123`
- Recipient user: `normaluser1@gmail.com` / `Annam@123`

## Operational Notes

- Auth routes are rate-limited to 30 attempts per 15 minutes.
- File uploads are kept in memory with multer and limited to 3 images, 8 MB each.
- Hourly cron work marks expired posts as archived and sends expiry reminders for soon-to-expire listings.
- The frontend PWA setup exists, but localhost explicitly unregisters service workers to keep development clean.

## Current Gaps And Production Hardening Notes

These are important to understand before treating the app as production-ready:

- There are no automated tests in the repo right now.
- Password reset and email verification generate tokens, but there is no actual email delivery system.
- Contact replies are stored in MongoDB, not sent outward through email/SMS.
- Cloudinary is optional, and the no-Cloudinary fallback uses base64 image data.
- Admin UI is functional but still basic; it has no pagination, search, or audit trail.
- Analytics are aggregate and useful, but not yet backed by a dedicated reporting pipeline.
- The codebase still contains some scaffold residue, such as the frontend package name `@figma/my-make-file`.
- `server/node_modules` and `annamconnect/node_modules` are present in the workspace, so the repository is not currently cleaned for source-only distribution.

## Recommended Next Improvements

If you continue developing this project, the highest-value next steps are:

1. Add automated tests for auth, food lifecycle, messaging, and admin flows.
2. Introduce proper email/SMS delivery for verification, password reset, and contact handling.
3. Move image handling fully to Cloudinary or another object storage service.
4. Add pagination and search to admin and feed endpoints.
5. Add explicit delivery completion and volunteer assignment workflows.
6. Add deployment docs and CI checks.

## Quick Summary

AnnamConnect is already more than a landing-page prototype. It includes:

- a modern frontend
- a real Express/Mongo API
- seeded demo data
- geospatial search
- realtime messaging and notifications
- trust, badges, and analytics
- an admin moderation layer

The biggest remaining work is around production hardening, automated testing, external integrations, and cleanup of scaffold leftovers.
