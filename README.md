# ReachInbox Email Scheduler

> **Production-grade Email Scheduling SaaS Application** built for the ReachInbox Software Development Intern Hiring Assignment.

---

## ⚡ Key Highlights & Guarantees

- **No Cron Jobs**: **No cron jobs are used anywhere.** No `node-cron`, `agenda`, `setInterval` timers, or OS cron jobs.
- **BullMQ Delayed Jobs**: All email scheduling is executed via BullMQ delayed jobs backed by persistent Upstash Redis storage.
- **Neon PostgreSQL**: Source of truth database managed via Prisma ORM.
- **Elasticsearch (Elastic Cloud)**: Production search and indexing layer with automatic fallback to PostgreSQL if Elastic Cloud is temporarily unreachable.
- **Atomic Rate Limiting**: Redis-backed atomic rate limiting (`INCR` with 2-hour sliding window expiration) safe across multiple concurrent workers and Node.js instances.
- **Slack Rate Limit Alerts**: Automatic real-time Slack OAuth notification sent ONCE per sender per hour window when limits are reached, with automatic rescheduling to the next hour window.
- **Server Restart Persistence**: Jobs persist safely in Upstash Redis and PostgreSQL across process restarts. Duplicate job delivery is prevented via atomic idempotency state machine transitions.
- **Figma-Inspired Modern React Dashboard**: Built with React, TypeScript, Vite, Tailwind CSS, and Lucide React icons.

---

## 🏗️ System Architecture

```
[React + Vite Frontend]
   │ (Port 5173)
   ├─► Google OAuth / Session Auth
   ├─► Lead CSV/TXT Uploader & Client-Side Email Parser / Deduplicator
   ├─► Campaign Scheduling Modal (Start Time, Min Delay, Hourly Limit)
   ├─► Elasticsearch Search Bar (Recipient, Subject, Body)
   └─► Status Tables (Scheduled, Processing, Sent, Failed, Cancelled)
   │
   ▼ (REST APIs via Axios)
[Express.js TypeScript Backend API & BullMQ Worker] (Port 5000)
   │
   ├── Prisma ORM ──────► [Neon PostgreSQL]
   ├── BullMQ Queue ────► [Upstash Redis]
   ├── Bull Board ──────► Dashboard at /admin/queues
   ├── ES Client ───────► [Elastic Cloud] (emails index)
   └── Nodemailer ──────► [Ethereal SMTP Senders]
```

---

## 🛠️ Tech Stack

- **Backend**: Node.js, TypeScript, Express.js, Prisma ORM, PostgreSQL (Neon), BullMQ, Upstash Redis, Nodemailer (Ethereal SMTP), `@elastic/elasticsearch`, Passport.js (Google OAuth), Slack Web API, Zod, Helmet, CORS, Morgan.
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, React Router v6, Axios, Lucide React, React Hot Toast.
- **Infrastructure**: Neon PostgreSQL, Upstash Redis, Elastic Cloud, Ethereal SMTP. (NO Docker).

---

## ⚙️ Environment Variables

### Backend `.env`

Copy `.env.example` to `.env` in `backend/`:

```ini
DATABASE_URL="postgresql://neondb_owner:npg_afAR2iEF5pzn@ep-delicate-bird-aesxs4m1-pooler.c-2.us-east-2.aws.neon.tech/neondb?sslmode=require&pgbouncer=true&connect_timeout=30"
REDIS_URL="rediss://default:gQAAAAAAAxwjAAIgcDFmMmE4ZTkzN2EyM2M0MTA1YjdkYzIwZTAzN2IxMDk3Yw@up-terrier-203811.upstash.io:6379"
ELASTICSEARCH_URL="https://my-elasticsearch-project-da5fcc.es.us-central1.gcp.elastic.cloud:443"
ELASTICSEARCH_API_KEY="QWJwTlNLQUIxYXJSXy1jY29TUnQ6TjZ6Y2JTRmFuZFFuTFYxdW9XUnQwQQ=="

PORT=5000
FRONTEND_URL=http://localhost:5173
SESSION_SECRET=super-secret-reachinbox-session-key-2026

GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback

SLACK_CLIENT_ID=your-slack-client-id
SLACK_CLIENT_SECRET=your-slack-client-secret
SLACK_REDIRECT_URI=http://localhost:5000/api/slack/callback

ETHEREAL_HOST=smtp.ethereal.email
ETHEREAL_PORT=587
ETHEREAL_USER=
ETHEREAL_PASSWORD=

WORKER_CONCURRENCY=5
MIN_EMAIL_DELAY_MS=2000
MAX_EMAILS_PER_HOUR_PER_SENDER=200
ELASTICSEARCH_INDEX=emails
NODE_ENV=development
```

### Frontend `.env`

Create `frontend/.env`:

```ini
VITE_API_URL=http://localhost:5000/api
```

---

## 🚀 Local Setup & Startup Instructions

### 1. Install All Dependencies

From project root:
```bash
npm run install:all
```

Or individually:
```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Run Database Migrations (Neon PostgreSQL)

```bash
cd backend
npm run prisma:generate
npm run prisma:db-push
```

### 3. Run Backend & Frontend Concurrently

From root directory:
```bash
npm run dev
```

Or in separate terminal tabs:

**Backend Server & BullMQ Worker**:
```bash
cd backend
npm run dev
```

**Frontend Dev Server**:
```bash
cd frontend
npm run dev
```

- Frontend App: http://localhost:5173
- Backend API: http://localhost:5000
- Bull Board Queue Dashboard: http://localhost:5000/admin/queues
- Health Check API: http://localhost:5000/api/health

---

## 📡 BullMQ Delayed Jobs Architecture

Instead of cron timers, all email scheduling relies on BullMQ's persistent delayed job mechanism backed by Upstash Redis.

1. When a user submits a campaign with 1,000 recipients and a `startTime`, the backend calculates initial delay offsets for each recipient based on `startTime` and `delayBetweenEmails`.
2. A database record `ScheduledEmail` is created in state `scheduled` with a unique `idempotencyKey`.
3. A BullMQ delayed job is pushed to Redis queue `email-sending` with `delay = initialDelay`.
4. BullMQ stores the job payload in Redis data structures and triggers worker execution when `delay` expires.

---

## 🛡️ Hourly Sender Rate Limiting & Rescheduling Strategy

To enforce configurable hourly sender rate limits (e.g., 200 emails/hour per sender) safely across multiple workers:

1. **Redis Atomic Counter**: When a worker processes an email job, it executes `redisClient.incr('email-rate:{senderId}:{hourWindow}')` (where `hourWindow` is formatted as `YYYY-MM-DD-HH` in UTC).
2. **TTL Expiration**: On the first increment in a new hour window, a 7,200-second (2-hour) TTL is set on the key.
3. **Limit Verification**:
   - If `count <= hourlyLimit`: The rate slot is reserved; worker proceeds to send email via SMTP.
   - If `count > hourlyLimit`: The limit is reached. The worker decrements the counter back, calculates the start of the next hour window `(currentHour + 1):00:00.000Z`, updates the DB status to `scheduled`, updates `scheduledAt`, and adds a new delayed BullMQ job scheduled for the next hour window.
4. **Trade-off Note**: Reserving rate slots before actual SMTP send avoids over-sending during concurrent worker spikes. If SMTP fails later, retries re-acquire rate slots in their target hour window.

---

## 💬 Slack OAuth & Rate Limit Notifications

When a sender reaches its configured hourly limit:
1. The worker detects that the hourly rate limit has been exceeded.
2. A Redis key `slack-rate-limit-notified:{senderId}:{hourWindow}` is checked via `SET key "1" EX 7200 NX`.
3. If the key did NOT exist (`SET` succeeded), a real Slack Web API chat message is sent to the connected Slack workspace explaining the rate limit and rescheduling details.
4. If Slack is not connected or fails, the exception is caught silently; email job execution and rescheduling are never interrupted.

---

## 🔒 Idempotency & Restart Persistence

To guarantee that no email is ever sent more than once:
1. **Unique Idempotency Key**: Each email job has an `idempotencyKey` formatted as `${campaignId}_${recipient}_${sequence}`.
2. **Atomic DB State Machine**:
   - Status transitions: `scheduled` ➔ `processing` ➔ `sent` | `failed` | `cancelled`
   - Before sending, worker executes an atomic Prisma update:
     `UPDATE ScheduledEmail SET status = 'processing' WHERE id = :id AND status = 'scheduled'`
   - If 0 rows are updated (because job was already processed by another worker or completed before restart), worker skips execution cleanly.
3. **Server Restart Safety**: All jobs reside in Upstash Redis and Neon PostgreSQL. Upon process restart, pending delayed jobs resume naturally without duplicating or re-sending past emails.

---

## 🔍 Elasticsearch Indexing & Search Strategy

- Official `@elastic/elasticsearch` client connects to Elastic Cloud.
- Index `emails` stores searchable fields: `id`, `userId`, `senderId`, `recipient`, `subject`, `body`, `status`, `scheduledAt`, `sentAt`, `createdAt`, `errorMessage`.
- Emails are indexed on creation and updated on status changes (`sent`, `failed`, `cancelled`, `scheduled`).
- **Resilience**: If Elastic Cloud is temporarily down, PostgreSQL serves queries automatically via fallback.
- **Reindexing API**: `POST /api/emails/reindex` rebuilds Elasticsearch index documents from PostgreSQL database.

---

## 📈 Handling 1,000+ Email Loads

When 1,000+ emails are scheduled for approximately the same time:
- The system does NOT spawn thousands of timers or open thousands of concurrent connections.
- Jobs enter the BullMQ `email-sending` Redis queue as delayed jobs.
- Workers process them according to `WORKER_CONCURRENCY` (default 5).
- Allowed emails send up to `MAX_EMAILS_PER_HOUR_PER_SENDER`.
- Overflow emails are automatically rescheduled to subsequent hour windows while preserving campaign sequence.

---

## 🔌 API Endpoints Summary

| Method | Endpoint | Description | Auth Required |
|---|---|---|---|
| `GET` | `/api/health` | System health check (PG, Redis, ES status) | No |
| `GET` | `/api/auth/google` | Trigger Google OAuth 2.0 login | No |
| `GET` | `/api/auth/google/callback` | Google OAuth callback | No |
| `GET` | `/api/auth/me` | Fetch authenticated user profile | Yes |
| `POST` | `/api/auth/logout` | Destroy session & logout | Yes |
| `POST` | `/api/auth/demo-login` | Instant demo login for testing | No |
| `POST` | `/api/emails/schedule` | Schedule cold email campaign | Yes |
| `GET` | `/api/emails/scheduled` | Fetch paginated pending scheduled emails | Yes |
| `GET` | `/api/emails/sent` | Fetch paginated sent & failed emails | Yes |
| `GET` | `/api/emails/search` | Full-text search via Elasticsearch | Yes |
| `GET` | `/api/emails/:id` | Get email details | Yes |
| `POST` | `/api/emails/:id/cancel` | Cancel scheduled email job | Yes |
| `POST` | `/api/emails/reindex` | Reindex all emails to Elasticsearch | Yes |
| `GET` | `/api/senders` | List active email senders | Yes |
| `POST` | `/api/senders` | Create new email sender | Yes |
| `GET` | `/api/slack/connect` | Redirect to Slack OAuth consent | Yes |
| `GET` | `/api/slack/callback` | Handle Slack OAuth callback | No |
| `POST` | `/api/slack/disconnect` | Disconnect Slack integration | Yes |
| `GET` | `/api/slack/status` | Check Slack connection status | Yes |
| `GET` | `/admin/queues` | Live Bull Board Queue Dashboard | Yes |

---

## 🧪 Testing

Run backend tests:
```bash
cd backend
npm test
```

Tests cover:
- CSV email extraction and deduplication
- Hourly rate limit hour window math
- Scheduling and idempotency checks

---

## 🔨 Troubleshooting

- **Redis Connection**: Ensure `REDIS_URL` in `.env` uses `rediss://` for TLS connections to Upstash.
- **Neon Database**: Ensure `DATABASE_URL` includes `sslmode=require&pgbouncer=true`.
- **Elasticsearch**: If Elastic Cloud is unreachable, search queries fall back to PostgreSQL seamlessly without throwing errors.
