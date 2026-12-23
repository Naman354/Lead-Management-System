# Prowider — Lead Generation & Automatic Distribution System

Prowider is a full-stack lead management and automatic distribution system built with Next.js App Router, TypeScript, Tailwind CSS, Prisma ORM, and PostgreSQL. It accepts customer service enquiries, routes each lead fairly to exactly three eligible providers using persistent round-robin rotation, enforces monthly provider quotas inside database transactions, verifies subscription payment webhooks with HMAC-SHA256, tracks simulated notification delivery with retry recovery, and provides a live polling operations dashboard alongside a secret-protected testing panel.

## Features Implemented

- **Landing Page (`/`):** Responsive product homepage with hero section, delivery truck illustration, clear 3-step overview, capability summary (`8 Providers`, `3 Service Categories`, `Automatic Enquiry Distribution`, `Monthly Capacity Management`), and direct CTAs to `/request-service` and `/dashboard`.
- **Customer Enquiry Form (`/request-service`):** Responsive, accessible form connected to `POST /api/leads` with client/server validation, phone normalization, inline errors, loading/double-submit protection, and prominent confirmation screens for shared (`ASSIGNED`), pending (`PENDING_ALLOCATION`), duplicate (`409`), and error responses.
- **Automatic Lead Distribution Engine:** Transactional allocation using mandatory + persistent round-robin rotating providers across Services 1, 2, and 3. Saves unallocatable leads as `PENDING_ALLOCATION` with a recorded reason, zero assignments, and zero quota consumed.
- **Provider Operations Dashboard (`/dashboard`):** Displays all 8 providers inside an independently scrollable card with services offered, active status, monthly capacity progress bars, and newest-first assigned enquiries with search, service filter, pagination, waiting-for-a-match count, and silent 3-second polling.
- **Subscription & Payment Webhooks:** Pending payment creation (`POST /api/subscribe`) using a fixed server-configured amount, plus HMAC-SHA256-verified webhook processing (`POST /api/webhook/payment-success`) with idempotent event deduplication and single-reset activation per payment.
- **Simulated Notification Recovery:** Creates a simulated `Notification` record atomically with each `LeadAssignment`, supports simulating delivery failures, and retries failed notifications without creating duplicate assignments.
- **Protected Testing Panel (`/test-tools`):** Excluded from public navigation and gated by server-side `TEST_TOOLS_SECRET` (kept strictly in React component memory). Includes bulk lead generation (1 / 10 / 20 simultaneous), payment webhook simulation (success, failure, duplicate replay, invalid signature), allocation monitor, and notification failure/retry controls.

## Application Routes

| Route | Access | Purpose |
|---|---|---|
| `/` | Public | Prowider landing page with hero, process steps, and CTAs |
| `/request-service` | Public | Customer enquiry form with confirmation states |
| `/dashboard` | Public (assessment scope) | Live 8-provider operations dashboard (3-second polling) |
| `/test-tools` | Protected (`TEST_TOOLS_SECRET`) | Internal lead generator, payment webhook simulator, monitor, and notification recovery |

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack, Node.js runtime)
- **Language:** TypeScript (strict mode)
- **Styling:** Tailwind CSS v4 + Fraunces & DM Sans (`next/font/google`) + inline SVG illustrations
- **ORM / DB:** Prisma ORM `6.19.3` + PostgreSQL
- **Runtime Target:** Vercel (app + API routes) and Neon (PostgreSQL)

## Project Structure

```text
prisma/
  schema.prisma                  # PostgreSQL schema, enums, relations, constraints, indexes
  seed.ts                        # Idempotent seed: 3 services, 8 providers, 3 cursors
  migrations/                    # Committed Prisma SQL migrations
src/
  app/
    page.tsx                     # Landing page (/)
    request-service/page.tsx     # Customer enquiry page (/request-service)
    dashboard/page.tsx           # Provider operations dashboard (/dashboard)
    test-tools/page.tsx          # Protected internal testing panel (/test-tools)
    api/
      leads/route.ts             # POST lead creation & allocation
      dashboard/route.ts         # GET provider summaries & filtered leads
      subscribe/route.ts         # POST pending subscription payment
      webhook/payment-success/route.ts  # POST HMAC-signed payment webhook
      test-tools/                # TEST_TOOLS_SECRET-protected testing endpoints
  components/
    site-header.tsx              # Shared navigation (Home, Request a Service, Provider Dashboard)
    illustrations.tsx            # Inline SVG illustrations
    service-request-form.tsx
    provider-dashboard.tsx
    test-tools-panel.tsx
  lib/
    prisma.ts                    # PrismaClient singleton
    test-tools-auth.ts           # Constant-time TEST_TOOLS_SECRET verification
  server/services/
    distribution.service.ts      # Validation, normalization, allocation engine, advisory lock
    payment.service.ts           # Subscription creation, HMAC verification, webhook processing
    notification.service.ts      # Simulated notification failure, retry, and overview
```

## Local Setup

### 1. Clone and install dependencies

```bash
git clone <repository-url>
cd "Lead Management System"
npm install
```

### 2. Start PostgreSQL (if you don't already have one)

```bash
docker run -d \
  --name prowider-db \
  -e POSTGRES_USER=prowider \
  -e POSTGRES_PASSWORD=your_password \
  -e POSTGRES_DB=prowider \
  -p 127.0.0.1:5432:5432 \
  postgres:16-alpine
```

### 3. Configure environment variables

Copy `.env.example` to `.env` and fill in your local values:

```bash
cp .env.example .env
```

Required environment variables (never prefix any of these with `NEXT_PUBLIC_`):

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string used at runtime (pooled URL on Neon, or local Postgres URL). |
| `DATABASE_URL_UNPOOLED` | Yes | Direct (non-pooled) PostgreSQL URL required by `prisma/schema.prisma` (`directUrl`) for migrations. For local Postgres, set this to the same value as `DATABASE_URL`. |
| `PAYMENT_WEBHOOK_SECRET` | Yes | Secret used for HMAC-SHA256 verification of `POST /api/webhook/payment-success` (`openssl rand -hex 32`). |
| `TEST_TOOLS_SECRET` | Yes | Server-side access secret required in the `x-test-tools-secret` header for `/api/test-tools/*` and unlocking `/test-tools` (`openssl rand -hex 24`). |
| `SUBSCRIPTION_AMOUNT` | No (default `999.00`) | Fixed demo subscription price used by `POST /api/subscribe`. Client-supplied amounts are ignored. |

`.env` is ignored by Git (`.gitignore`). `.env.example` contains placeholders only.

### 4. Apply migrations, seed, and start the app

```bash
npx prisma migrate deploy
npx prisma db seed
npm run dev
```

*(Use `npx prisma migrate dev` only during local schema development.)*

The seed script is idempotent and creates:
- **3 services:** `service-1` (`Service 1`), `service-2` (`Service 2`), `service-3` (`Service 3`)
- **3 allocation cursors:** one per service at `position: 0`
- **8 providers** (`provider-1`–`provider-8`), all active, `subscriptionStatus: ACTIVE`, `monthlyQuota: 10`, `monthlyQuotaUsed: 0`:
  - Providers 1–4 → Service 1, Service 3
  - Providers 5–8 → Service 2, Service 3

### 4. Commands

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js development server (use `npm run dev -- -p 3001` if port `3000` is occupied). |
| `npm run build` | Run `prisma generate && next build` (production build). |
| `npm run start` | Run the compiled production server. |
| `npx tsc --noEmit` | Run TypeScript type checking. |
| `npx prisma validate` | Validate `prisma/schema.prisma`. |
| `npx prisma migrate status` | Check applied vs pending migrations. |
| `npx prisma migrate deploy` | Apply committed migrations in production (never use `migrate dev` in prod). |
| `npx prisma db seed` | Run the idempotent seed script. |

## API Documentation

All API routes run in the **Node.js runtime** (default; no Edge overrides).

### `POST /api/leads`
Creates a customer enquiry and atomically distributes it to 3 eligible providers (or stores it as `PENDING_ALLOCATION` if mandatory or rotating capacity is unavailable).

- **Auth:** Public
- **Body (JSON):**
  ```json
  {
    "customerName": "Rohan Mehta",
    "mobileNumber": "+91 98765 43210",
    "city": "Bengaluru",
    "serviceId": "service-1",
    "description": "Full home inspection"
  }
  ```
  (`serviceId` accepts either `Service.slug` or `Service.id`.)
- **Responses:**
  - `201 Created`: `{ lead, assignments }` (`allocationStatus` is `"ASSIGNED"` with 3 assignments, or `"PENDING_ALLOCATION"` with 0 assignments and `pendingReason`).
  - `400 Bad Request`: invalid JSON or field validation error (`{ error, details }`).
  - `404 Not Found`: unknown `serviceId`.
  - `409 Conflict`: duplicate `(normalizedMobile, serviceId)` enquiry.
  - `500 Internal Server Error`: unexpected error.

### `GET /api/dashboard`
Returns all 8 provider summaries, the selected provider's newest-first lead assignments, pagination metadata, and the overall pending allocation count. Sets `Cache-Control: no-store`.

- **Auth:** Public (assessment scope; no provider auth)
- **Query parameters:** `providerId` (default `provider-1`), `search` (name or mobile), `service` (slug/id or `all`), `page` (default `1`), `pageSize` (default `5`, max `50`).
- **Responses:**
  - `200 OK`: `{ providers, selectedProviderId, leads, pagination, pendingAllocationCount, generatedAt }`.
  - `404 Not Found`: unknown `providerId`.
  - `500 Internal Server Error`: unexpected error.

### `POST /api/subscribe`
Creates a `PENDING` subscription payment record for a provider using the server-configured `SUBSCRIPTION_AMOUNT`. Does **not** activate the subscription or reset quota.

- **Auth:** Public
- **Body (JSON):** `{ "providerId": "provider-1" }` (any client-supplied `amount` is ignored).
- **Responses:**
  - `201 Created`: `{ payment, provider }`.
  - `400 Bad Request`: invalid JSON or missing `providerId`.
  - `404 Not Found`: unknown `providerId`.
  - `500 Internal Server Error`: unexpected error.

### `POST /api/webhook/payment-success`
Processes `payment.succeeded` and `payment.failed` events idempotently inside a PostgreSQL transaction. **Independent of `TEST_TOOLS_SECRET`.**

- **Authentication / Signature:** Required `x-webhook-signature` header containing the hex HMAC-SHA256 digest of the **exact raw request body** signed with `PAYMENT_WEBHOOK_SECRET` (optional `sha256=` prefix supported). Verified with `crypto.timingSafeEqual`.
- **Body (JSON):**
  ```json
  {
    "externalEventId": "evt_12345",
    "paymentReference": "PAY-...",
    "eventType": "payment.succeeded"
  }
  ```
  (`eventType`: `"payment.succeeded"` or `"payment.failed"`.)
- **Responses:**
  - `200 OK`: `{ outcome, duplicate, activated, quotaReset, paymentFound, event, payment, provider }`.
    - `outcome` values: `"succeeded"`, `"failed"`, `"duplicate_event"`, `"already_succeeded"`, `"ignored_after_success"`.
  - `400 Bad Request`: invalid JSON, missing fields, or unsupported `eventType`.
  - `401 Unauthorized`: missing, malformed, or invalid HMAC signature.
  - `404 Not Found`: unknown `paymentReference` (event recorded as `IGNORED`).
  - `500 Internal Server Error`: server secret missing or unexpected error.

### Protected Testing Endpoints (`/api/test-tools/*`)
All four endpoints require the `x-test-tools-secret` header matching `TEST_TOOLS_SECRET` (compared via SHA-256 + `crypto.timingSafeEqual`). Missing or invalid headers return `401 Unauthorized`.

| Method & Path | Body / Params | Description |
|---|---|---|
| `GET /api/test-tools/state` | None | Returns live provider quotas, `PENDING_ALLOCATION` leads with reasons, recent payments/events, and simulated notification overview (`200`, `401`, `500`). |
| `POST /api/test-tools/leads` | `{ "count": 1 \| 10 \| 20 }` | Runs `count` simultaneous calls through `createAndDistributeLead` using unique generated mobile numbers (`201`, `400`, `401`). |
| `POST /api/test-tools/webhook` | `{ "paymentReference", "eventType", "externalEventId?", "invalidSignature?" }` | Signs the serialized JSON payload with `PAYMENT_WEBHOOK_SECRET` (or intentionally flips a byte when `invalidSignature: true`) and dispatches directly through `POST /api/webhook/payment-success` (`200`, `400`, `401`). |
| `POST /api/test-tools/notifications` | `{ "action": "simulate_failure", "notificationId?", "errorMessage?" }` or `{ "action": "retry", "notificationId" }` | Simulates a delivery failure or retries a failed simulated notification without touching `LeadAssignment` (`200`, `400`, `401`, `404`, `500`). |

## Technical Architecture

### Database Schema & Relationships
- `Service` (1:N `Lead`, 1:1 `AllocationCursor`, M:N `Provider`)
- `Provider` (`isActive`, `subscriptionStatus`, `monthlyQuota` default `10`, `monthlyQuotaUsed`, M:N `Service`, 1:N `LeadAssignment`, 1:N `Payment`)
- `Lead` (`normalizedMobile`, `serviceId`, `allocationStatus`, `pendingReason`, 1:N `LeadAssignment`)
- `LeadAssignment` (join entity between `Lead` and `Provider`, 1:N `Notification`)
- `AllocationCursor` (keyed by `serviceId`; stores `position` and `lastProviderId`)
- `Payment` (`paymentReference @unique`, `amount Decimal(10, 2)`, `status`)
- `PaymentEvent` (`externalEventId @unique`, `paymentReference`, `eventType`, `processingStatus`)
- `Notification` (`leadAssignmentId`, `deliveryStatus`, `retryCount`, `lastError`)

### Lead Distribution & Round-Robin Allocation
- **Service 1:** Mandatory Provider 1 + 2 rotating from Providers 2, 3, 4.
- **Service 2:** Mandatory Provider 5 + 2 rotating from Providers 6, 7, 8.
- **Service 3:** Mandatory Providers 1 and 4 + 1 rotating from Providers 2, 3, 5, 6, 7, 8.
- Every allocated lead receives exactly 3 unique assignments. Selection starts from `AllocationCursor.position`, skips inactive/unsubscribed/exhausted providers, and advances `position` only when allocation succeeds. If a mandatory provider or enough rotating providers are unavailable, the lead is saved as `PENDING_ALLOCATION` with a reason, zero assignments, zero quota consumed, and an unchanged cursor.

### Concurrency Control & Advisory Locks
Lead allocation runs inside a single `prisma.$transaction` beginning with `SELECT pg_advisory_xact_lock(4201001)`. A single global transaction-scoped lock is used because providers and quotas are shared across services (e.g., Provider 1 serves both Service 1 and Service 3). The lock releases automatically on commit or rollback, preventing cross-service race conditions without Redis or external queues.

### Duplicate Enquiry Prevention
Mobile numbers are normalized (stripping formatting/`+`, removing Indian `91` on 12-digit numbers and leading `0` on 11-digit numbers). PostgreSQL enforces `@@unique([normalizedMobile, serviceId])` on `Lead`, allowing the same mobile number for different services while rejecting duplicates with `409 Conflict` (`P2002` fallback). `LeadAssignment` also enforces `@@unique([leadId, providerId])`.

### Monthly Quota Enforcement
Inside the locked transaction, each candidate provider is checked for `isActive = true`, `subscriptionStatus = ACTIVE`, and `monthlyQuotaUsed < monthlyQuota`. Each assignment increments `monthlyQuotaUsed` by `1` followed by an in-transaction assertion (`monthlyQuotaUsed <= monthlyQuota`) that rolls back the entire transaction if violated.

### Payment Webhook Signature Verification & Idempotency
`POST /api/webhook/payment-success` reads the raw body (`request.text()`) and verifies `x-webhook-signature` via HMAC-SHA256 + `crypto.timingSafeEqual`. Processing runs inside a transaction locked with `pg_advisory_xact_lock(4202001)`:
- Duplicate `externalEventId` values (`PaymentEvent.externalEventId @unique`) are ignored immediately.
- Once a payment reaches `SUCCEEDED`, any subsequent `payment.succeeded` event—even with a **new** `externalEventId`—is recorded as `IGNORED` and does **not** reset quota again.
- `payment.failed` marks the payment `FAILED` without activating the provider or resetting quota.

### Notification Failure & Retry Handling
Each successful `LeadAssignment` creates a simulated `Notification` row inside the allocation transaction. Failures are simulated by marking `deliveryStatus = FAILED` with an error message. Retrying updates only the `Notification` row (`deliveryStatus = SENT`, `retryCount += 1`, `lastError = null`) and never creates duplicate assignments.

### Dashboard Polling
`/dashboard` polls `GET /api/dashboard` every 3 seconds with `setInterval` (cleaned up on unmount) and `AbortController` to prevent stale responses from overwriting newer filters/selections. Initial load shows placeholders; subsequent polls update KPIs, quota bars, pending count, and lead rows silently without full-page reloads or flicker.

## Deployment (Neon PostgreSQL + Vercel)

1. **Create a Neon database** at [https://console.neon.tech](https://console.neon.tech) and copy **both** the **pooled** (`DATABASE_URL`) and **direct / unpooled** (`DATABASE_URL_UNPOOLED`) PostgreSQL connection strings.
2. **Push your code to GitHub** (ensure `.env` and `.neon` are NOT committed).
3. **Import the repo in Vercel** at [https://vercel.com/new](https://vercel.com/new) (Framework Preset: `Next.js`; Build Command: `npm run build`, which runs `prisma generate && next build`).
4. **Add Environment Variables in Vercel** (Project Settings → Environment Variables → Production):
   - `DATABASE_URL` = your Neon **pooled** PostgreSQL connection string
   - `DATABASE_URL_UNPOOLED` = your Neon **direct (unpooled)** PostgreSQL connection string
   - `PAYMENT_WEBHOOK_SECRET` = strong random hex string (`openssl rand -hex 32`)
   - `TEST_TOOLS_SECRET` = strong random secret (`openssl rand -hex 24`)
   - `SUBSCRIPTION_AMOUNT` = `999.00` (or desired fixed demo amount)
5. **Apply production migrations** from a network allowing outbound TCP `5432` (**never** run `prisma migrate dev` against production):
   ```bash
   npx prisma migrate deploy
   ```
6. **Seed the production database** (idempotent; safe to run more than once):
   ```bash
   npx prisma db seed
   ```
7. **Deploy / Redeploy** in Vercel and verify:
   - `/` loads the Prowider landing page and all navigation links work
   - `/request-service` renders and accepts enquiries
   - `/dashboard` displays all 8 providers and live updates
   - `/test-tools` rejects invalid secrets and unlocks with your production `TEST_TOOLS_SECRET`
   - `POST /api/webhook/payment-success` rejects missing/invalid signatures with `401`
