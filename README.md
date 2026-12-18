<div align="center">

# 🎨 PNG Studios

### AI-Powered YouTube Thumbnail Generation Platform

Create professional YouTube thumbnails in seconds using AI.

Built with **MERN**, **Groq**, **Cloudflare Workers AI**, **Google Gemini**, **Razorpay Subscriptions (Test Mode)**, **Cloudinary**, and **MongoDB**.

[🌐 Live Demo](https://pngstudios.vercel.app) • [📂 Repository](https://github.com/priteshgholap2004/ai-thumbnail-studio)

</div>

---

# ✨ Features

## 🎨 Thumbnail Studio & Editor

- **AI Thumbnail Generator** — Groq/Gemini prompt refinement (with deterministic fallback), Cloudflare Workers AI image generation (`@cf/black-forest-labs/flux-2-klein-4b`), bounded provider timeouts, persistent `GenerationJob` stage tracking, and atomic credit reservation/refunds via an immutable ledger.
- **Fabric.js Thumbnail Editor** — Custom text layers (`IText`), shape layers, centered image overlays, proportional scaling for portrait & landscape uploads, interactive viewport zoom, arrow-key nudging, visual template library (`standard` free + `premium` Creator templates), in-browser **Background Remover** (Creator+), **YouTube Preview Simulator**, multi-format **Export** (1× free, 1.5×/2× Creator, custom dimensions Pro), and local draft saving.
- **Subscriptions, Pricing & Monthly Credit Ledger** — Three monthly INR plans (**Free** ₹0 / 10 credits, **Creator** ₹99 / 150 credits, **Pro** ₹249 / 450 credits), monthly-expiring cycle credits (no cross-month rollover), idempotent monthly free-tier credit reconciliation, `/pricing` & `/checkout` auth-redirect preservation, and **Razorpay Subscriptions API (strict Test/Demo Mode only)**.
- **Overview Dashboard & Account Settings** — Real credit balance & generation capacity KPIs, recent creations, profile editing, password changes, and Light/Dark/System theme preferences.

## 🚀 Creator Tools

- **Creator Assistant & Content Package Generator** — Generate titles, SEO descriptions, SEO tags, or complete launch packages (titles, hooks, thumbnail text overlays, description, and tags).
- **Brand Kit** — Save channel identity colors, signature font, and watermark logo for one-click styling inside the Editor and YouTube Preview.
- **Content Planner** — Track upcoming videos across stages (`idea` → `published`), link generated thumbnails, and launch topics straight into AI generators.
- **Improved History & A/B Comparison** — Star favorites, filter by style/aspect ratio/favorites, sort, batch select/delete, and compare any two thumbnails side by side or with an interactive split slider.

## 🛡 Production Security & Monitoring

- **Authentication** — 6-digit HMAC-SHA256 Email OTP verification via Gmail SMTP (`Nodemailer`), HTTP-only JWT cookies, forgot/reset password, and persistent login/OTP rate limiting.
- **Security & RBAC** — Security response headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `HSTS` in production), NoSQL `$` operator sanitization, structured redacted error logging with `X-Request-Id`, and role-protected `/api/admin` telemetry.
- **Admin Dashboard & API Monitoring** — 24-hour endpoint latency/error aggregation, live AI provider health cooldown badges, request log filtering, and user/credit administration.
- **Legal Pages** — Public `/privacy` ([Privacy Policy]) and `/terms` ([Terms of Service]) pages.

---

# 🛠 Tech Stack

## Frontend

- React (`19`)
- Vite (`8`)
- Tailwind CSS (`v4`)
- Fabric.js (`v7`)
- React Router
- Axios
- Framer Motion
- React Hot Toast
- Lucide Icons

## Backend

- Node.js
- Express.js
- MongoDB
- Mongoose
- JWT
- Cookie Parser
- Nodemailer (Gmail SMTP)

## AI Services

- **Groq** (`openai/gpt-oss-20b`, `reasoning_effort: low`) — Primary free-tier text generation & prompt enhancement
- **Google Gemini** (`gemini-3.1-flash-lite`) — Optional secondary text provider when quota permits
- **Cloudflare Workers AI** (`@cf/black-forest-labs/flux-2-klein-4b`) — Primary free-tier image generation via multipart REST API

## Cloud

- Cloudinary

---

# 🏗 Architecture

```
User Prompt
      │
      ├──► Groq (openai/gpt-oss-20b) ──► Optional Gemini (gemini-3.1-flash-lite)
      │         (or deterministic template fallback so image generation never blocks)
      ▼
Cloudflare Workers AI (@cf/black-forest-labs/flux-2-klein-4b)
      │   (Base64 decode + magic-byte & aspect ratio dimension check)
      ▼
Cloudinary Upload
      │
      ▼
MongoDB (Thumbnail + Finalized GenerationJob + Atomic Credits)
```

---

# 📸 Screenshots

## Landing Page

![Landing Page](./screenshots/landing-page.png)

## Workspace

![Workspace](./screenshots/workspace.png)

## Creator Assistant

![Creator Assistant](./screenshots/creator-assistant.png)
![Creator Assistant](./screenshots/creator-assistants.png)

## Thumbnail History

![Thumbnail History](./screenshots/history.png)

---

# 📂 Project Structure

```
client/
    src/
        components/
        context/
        pages/
        routes/
        services/

server/
    src/
        controllers/
        middleware/
        models/
        prompts/
        routes/
        services/
        utils/
```

---

# ⚙ Installation

## Clone Repository

```bash
git clone https://github.com/priteshgholap2004/ai-thumbnail-studio.git
```

```
cd ai-thumbnail-studio
```

---

## Backend

```
cd server
npm install
npm run dev
```

---

## Frontend

```
cd client
npm install
npm run dev
```

---

# 🔐 Environment Variables

Backend (`server/.env`)

```env
PORT=5000
MONGODB_URI=
JWT_SECRET=
JWT_EXPIRES_IN=7d
CLIENT_URL=https://pngstudios.vercel.app

# Optional: comma-separated origins for simultaneous local + production testing:
# CLIENT_URL=http://localhost:5173,https://pngstudios.vercel.app

TEXT_PROVIDER=groq
GROQ_API_KEY=
GROQ_MODEL=openai/gpt-oss-20b

# Optional secondary text provider
GEMINI_API_KEY=
GEMINI_TEXT_MODEL=gemini-3.1-flash-lite

IMAGE_PROVIDER=cloudflare
CLOUDFLARE_ACCOUNT_ID=
CLOUDFLARE_API_TOKEN=
CLOUDFLARE_IMAGE_MODEL=@cf/black-forest-labs/flux-2-klein-4b
ENABLE_HUGGINGFACE_FALLBACK=false
ENABLE_POLLINATIONS_FALLBACK=false

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

SMTP_USER=
SMTP_PASS=
EMAIL_OTP_SECRET=
OTP_EXPIRY_MINUTES=5
OTP_RESEND_COOLDOWN_SECONDS=60
OTP_MAX_ATTEMPTS=5
OTP_MAX_RESENDS_PER_HOUR=5

AI_THUMBNAIL_LIMIT_15M=10
AI_THUMBNAIL_LIMIT_DAILY=30
AI_THUMBNAIL_GLOBAL_15M=120
AI_THUMBNAIL_GLOBAL_DAILY=400
AI_CREATOR_LIMIT_15M=20
AI_CREATOR_LIMIT_DAILY=80
AI_CREATOR_GLOBAL_15M=240
AI_CREATOR_GLOBAL_DAILY=1000

# Razorpay Subscriptions (Strict Test Mode Only)
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
RAZORPAY_CREATOR_PLAN_ID=
RAZORPAY_PRO_PLAN_ID=
RAZORPAY_TOTAL_COUNT=12
PAYMENT_MODE=test
DEMO_PAYMENTS_ENABLED=false
PAYMENTS_ENABLED=false
LIVE_PAYMENTS_ENABLED=false
ADMIN_EMAIL=
```

> Generate a strong `EMAIL_OTP_SECRET` (minimum 16 characters, recommended 32+ random bytes), e.g.:
> `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

### Gmail SMTP Configuration

1. Enable **2-Step Verification** on the Google account you want to send from.
2. Create a 16-character **Google App Password** for Mail (`Google Account → Security → 2-Step Verification → App passwords`).
3. Set `SMTP_USER` to your Gmail address (e.g. `yourapp@gmail.com`) and `SMTP_PASS` to the 16-character App Password (without spaces) in `server/.env` and your hosting provider's environment variables.
4. Nodemailer connects to `smtp.gmail.com` on port `465` (`secure: true`) and sends as `"PNG Studios" <SMTP_USER>` to any valid recipient email address.

## 💳 Subscription Plans & Razorpay Test Mode Setup Guide

1. **Create a Razorpay account:** Sign up at [https://dashboard.razorpay.com](https://dashboard.razorpay.com).
2. **Select Test Mode:** Switch the top environment toggle in Razorpay Dashboard to **Test Mode** (`LIVE_PAYMENTS_ENABLED` must stay `false`).
3. **Generate Test API Keys:** Navigate to **Account & Settings → API Keys → Generate Test Key** (`rzp_test_...` key ID and key secret). Never commit keys or use `rzp_live_` keys.
4. **Create Creator and Pro Plans:** Put `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `server/.env`, then run:
   ```bash
   cd server
   npm run razorpay:setup-plans
   ```
   This idempotently creates or reuses **PNG Studios Creator** (₹99/mo = 9900 paise) and **PNG Studios Pro** (₹249/mo = 24900 paise).
5. **Configure Plan IDs:** Copy the printed `RAZORPAY_CREATOR_PLAN_ID=plan_...` and `RAZORPAY_PRO_PLAN_ID=plan_...` into `server/.env` and your backend hosting settings.
6. **Configure Webhook URL & Secret:** In Razorpay Dashboard (**Test Mode → Account & Settings → Webhooks → Add New Webhook**), set URL to `https://YOUR_BACKEND_HOST/api/payments/razorpay/webhook`, choose a strong secret (`RAZORPAY_WEBHOOK_SECRET`), and enable events: `subscription.authenticated`, `subscription.activated`, `subscription.charged`, `subscription.updated`, `subscription.pending`, `subscription.halted`, `subscription.cancelled`, `subscription.completed`, `subscription.paused`, `subscription.resumed`, `payment.failed`, `refund.processed`.
7. **Enable Test or Safe Public Demo Checkout:**
   - **Safe Public Demo Mode (recommended for deployed demo sites):** Set `PAYMENT_MODE=test`, `DEMO_PAYMENTS_ENABLED=true`, `LIVE_PAYMENTS_ENABLED=false` (and `RAZORPAY_TOTAL_COUNT=12`). Visitors can run the full Razorpay Test Mode checkout flow (`"Try Demo Checkout"`), signatures and webhooks still verify, and transactions are recorded explicitly with `isDemo=true, paymentMode="demo"` — **without** granting extra AI credits, upgrading the user's plan, unlocking premium features, or counting toward real revenue.
   - **Internal QA Test Allocation Mode:** Set `PAYMENT_MODE=test`, `DEMO_PAYMENTS_ENABLED=false`, `PAYMENTS_ENABLED=true`, `LIVE_PAYMENTS_ENABLED=false` only on isolated QA instances when you specifically want test charges to simulate full plan upgrades and credit allocations.
   - **Transitioning to Live Payments Later:** Previously completed demo records (`isDemo=true, paymentMode="demo"`) remain strictly isolated and never auto-convert into live paid subscriptions or allocate live credits.
8. **Run Frontend and Backend Locally:**
   - Backend: `cd server; npm run dev` (`http://localhost:5000`)
   - Frontend: `cd client; npm run dev` (`http://localhost:5173`)
9. **Promote an Existing Verified User to Administrator:**
   ```bash
   cd server
   npm run admin:promote -- --email="YOUR_VERIFIED_EMAIL"
   ```
   (Revoke access anytime with `npm run admin:revoke -- --email="YOUR_VERIFIED_EMAIL"`.)
10. **Access the Admin Dashboard:** Sign in at `/login` with that verified account's password, then open `/admin` (or click **Admin Dashboard** in the workspace account menu).
11. **Test a Subscription Purchase:** Open `/pricing`, choose Creator or Pro, confirm on `/checkout`, and complete checkout using Razorpay's official Test Mode card/UPI simulation details.
12. **Simulate Recurring Subscription Payments:** Trigger test charges or webhook simulations in Razorpay Test Mode Dashboard; if a webhook is missed locally, click **Sync status** inside Workspace → **Subscription** (`/workspace?section=subscription`) or **Reconcile** in `/admin/subscriptions`.
13. **Test Cancellation:** Click **Cancel at cycle end** inside **Subscription**; verify access remains active until period end, unused credits expire cleanly at cycle end when returning to Free, and existing projects remain accessible.
14. **Deploy to Free-Tier Hosting:** Configure `CLIENT_URL` on backend, add all environment variables on Vercel (frontend `VITE_API_URL`) and Render/backend, and keep `LIVE_PAYMENTS_ENABLED=false` until commercial billing terms are finalized.

### Existing User Migration

Users created before OTP email verification was added do not have `isEmailVerified` set to `true`. Run the non-destructive backfill script once against your database:

```bash
cd server
npm run migrate:email-verification
```

This sets `isEmailVerified: false` on legacy records without deleting users, changing credits, or altering thumbnail history. When an existing unverified user signs in with valid credentials, the backend issues a verification OTP and redirects them to `/verify-email` to confirm email ownership without granting extra credits.

---

# 🚀 API Features

Authentication & Account

- `POST /api/auth/register` — Register with 6-digit email OTP challenge
- `POST /api/auth/verify-email` — Verify 6-digit OTP and activate account
- `POST /api/auth/resend-otp` — Resend OTP with 60s cooldown & hourly rate limit
- `POST /api/users/login` — Login (enforces email verification + IP rate limiting)
- `POST /api/users/logout` — Logout
- `GET /api/users/profile` — Current verified user profile
- `PATCH /api/users/profile` — Update display name
- `POST /api/users/change-password` — Change authenticated password
- `PATCH /api/users/brand-kit` — Save channel brand kit & logo
- `POST /api/users/forgot-password` / `POST /api/users/reset-password/:token` — Password reset

Thumbnail & Jobs

- `POST /api/thumbnails/generate` — Generate thumbnail with atomic credit reservation & idempotent `clientRequestId`
- `GET /api/thumbnails/jobs/active` / `GET /api/thumbnails/jobs/:jobId` — Poll persistent generation job status
- `GET /api/thumbnails` — User thumbnail history
- `PATCH /api/thumbnails/:id/favorite` — Toggle favorite star
- `DELETE /api/thumbnails/:id` — Delete thumbnail & Cloudinary asset

Creator Assistant & Content Planner

- `POST /api/creator/titles`, `/description`, `/tags`, `/enhance-prompt`, `/package`, `/batch-titles` — Protected AI tools with credit ledger charges/refunds & feature gates
- `GET /api/planner`, `POST /api/planner`, `PATCH /api/planner/:id`, `DELETE /api/planner/:id` — Content planner CRUD (title, topic, description, tags, platform, publishing date/time, status, notes)

Plans, Billing & Razorpay Subscriptions (Test Mode)

- `GET /api/plans` — Public pricing catalog, credit costs & feature matrix
- `GET /api/billing/summary` — Account plan, reconciled credits, payment history & credit ledger
- `GET /api/payments/razorpay/config` — Public test-mode key/config check
- `POST /api/payments/subscriptions`, `/verify`, `/cancel`, `/change-plan`, `/reconcile` — Authenticated Razorpay Test Mode subscription lifecycle
- `POST /api/payments/razorpay/webhook` — Raw-body HMAC-verified webhook handler

Admin Console & Monitoring (requires verified `role: "admin"`)

- `GET /api/admin/overview`, `/usage`, `/settings` — DB-backed metrics, 7-day charts, 24h telemetry & provider health
- `GET /api/admin/users`, `/users/:id/history`, `PATCH /users/:id/suspend`, `PATCH /users/:id/role`, `PATCH /users/:id/credits` — User & account status administration
- `POST /api/admin/credits/adjust`, `GET /api/admin/credits/ledger` — Atomic audited manual credit adjustments
- `GET /api/admin/subscriptions`, `GET /api/admin/payments`, `GET /api/admin/payments/export`, `POST /api/admin/payments/reconcile` — Subscriptions, CSV export & reconciliation
- `GET /api/admin/generations`, `GET /api/admin/audit-logs` — Job logs & immutable audit trail

---

# ✅ Build & Lint Verification

```bash
# Frontend lint and production build checks
cd client
npm run lint
npm run build
```

---

# 🎯 Future Improvements

- Additional AI Image Models & Fine-tuned Styles
- Custom Shared Team Workspaces
- Multi-account Channel Analytics Sync

---

# 👨‍💻 Author

**Pritesh Gholap**

GitHub

https://github.com/priteshgholap2004

LinkedIn

https://www.linkedin.com/in/pritesh-gholap-b8114b28b

---

# ⭐ Support

If you like this project, consider giving it a ⭐ on GitHub.
