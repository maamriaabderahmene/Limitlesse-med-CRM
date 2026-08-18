# Quickstart: BizTrack CRM

**Date**: 2026-03-12  
**Plan**: [plan.md](plan.md)

---

## Prerequisites

- Node.js 18+ (LTS)
- MongoDB 7 (local or Atlas)
- npm or pnpm

## Setup

```bash
# Clone and enter project
git clone <repo-url> biztrack
cd biztrack

# Install dependencies
npm install

# Copy environment template
cp .env.example .env.local
```

## Environment Variables

Edit `.env.local`:

```env
# Database
MONGODB_URI=mongodb://localhost:27017/biztrack_db

# NextAuth.js
NEXTAUTH_SECRET=<generate-with-openssl-rand-base64-32>
NEXTAUTH_URL=http://localhost:3000

# Cron (presence auto-absent)
CRON_SECRET=<generate-a-secure-random-string>
```

## Database Setup

```bash
# Start MongoDB (if local)
mongod --dbpath /data/db

# Seed admin user (run once)
npm run seed:admin
```

The seed script creates:
- Admin user: `admin@biztrack.com` / `BizTrack2026!`
- Wilaya reference data validation

## Development

```bash
# Start dev server
npm run dev

# Open browser
# http://localhost:3000
```

## Key Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Start Next.js dev server |
| `npm run build` | Production build |
| `npm run start` | Start production server |
| `npm run lint` | ESLint check |
| `npm run type-check` | TypeScript compilation check |
| `npm run test` | Run Jest unit/integration tests |
| `npm run test:e2e` | Run Playwright E2E tests |
| `npm run seed:admin` | Seed initial admin user |

## Project Navigation

| Path | Purpose |
|------|---------|
| `app/(auth)/signin` | Sign-in page |
| `app/(dashboard)/businesses` | Business data grid |
| `app/(dashboard)/performance` | Analytics dashboard |
| `app/(dashboard)/workers` | Worker management (Admin) |
| `app/(dashboard)/audit` | Audit log (Admin) |
| `app/api/` | All API route handlers |
| `components/` | UI components (Atomic Design) |
| `lib/` | Shared utilities and config |
| `models/` | Mongoose schemas |
| `hooks/` | TanStack Query hooks |
| `store/` | Zustand stores |

## First Steps After Setup

1. Sign in as Admin (`admin@biztrack.com`)
2. Navigate to Import → upload a sample Excel file for a wilaya
3. Navigate to Workers → create a CC worker
4. Navigate to Businesses → select rows → Assign to the CC worker
5. Sign out → sign in as the CC worker → press "Present" → start calling

## Architecture Quick Reference

- **State**: TanStack Query (server) + Zustand (UI) — never mix
- **Validation**: Zod schemas on ALL inputs before DB operations
- **API envelope**: `{ success, data, meta }` or `{ success, error: { code, message, fields } }`
- **Audit**: Every mutation calls `createAuditLog()` before returning
- **Components**: atoms → molecules → organisms → templates (no level skipping)
- **Query keys**: `QK.businesses.list(filters)` pattern from `lib/queryKeys.ts`
