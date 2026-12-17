<div align="center">

# 🎨 PNG Studios

### AI-Powered YouTube Thumbnail Generation Platform

Create professional YouTube thumbnails in seconds using AI.

Built with **MERN**, **Google Gemini**, **Hugging Face**, **Pollinations AI**, **Cloudinary**, and **MongoDB**.

[🌐 Live Demo](https://pngstudios.vercel.app) • [📂 Repository](https://github.com/priteshgholap2004/ai-thumbnail-studio)

</div>

---

# ✨ Features

## 🎨 Thumbnail Studio & Editor

- **AI Thumbnail Generator** — Gemini prompt refinement, Hugging Face FLUX generation, automatic Pollinations AI fallback, bounded provider timeouts, persistent `GenerationJob` stage tracking, and atomic credit reservation/refunds.
- **Fabric.js Thumbnail Editor** — Custom text layers (`IText`), shape layers, local image & AI history overlays, visual template library (6 categories), in-browser smart **Background Remover**, **YouTube Preview Simulator** (Desktop, Mobile, Up Next light/dark), multi-format **Export** (`PNG`, `JPEG`, `WebP` up to `2×`), and automatic user-scoped `localStorage` draft saving.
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

- Google Gemini
- Hugging Face
- Pollinations AI

## Cloud

- Cloudinary

---

# 🏗 Architecture

```
User Prompt
      │
      ▼
Google Gemini
(Prompt Enhancement)
      │
      ▼
Hugging Face
      │
      ├────────────── Success
      │                   │
      │                   ▼
      │             Cloudinary
      │
      └────────────── Failed
                          │
                          ▼
                  Pollinations AI
                          │
                          ▼
                     Cloudinary
                          │
                          ▼
                      MongoDB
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

GEMINI_API_KEY=
HF_API_KEY=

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
AI_CREATOR_LIMIT_15M=20
AI_CREATOR_LIMIT_DAILY=80
```

> Generate a strong `EMAIL_OTP_SECRET` (minimum 16 characters, recommended 32+ random bytes), e.g.:
> `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

### Gmail SMTP Configuration

1. Enable **2-Step Verification** on the Google account you want to send from.
2. Create a 16-character **Google App Password** for Mail (`Google Account → Security → 2-Step Verification → App passwords`).
3. Set `SMTP_USER` to your Gmail address (e.g. `yourapp@gmail.com`) and `SMTP_PASS` to the 16-character App Password (without spaces) in `server/.env` and your hosting provider's environment variables.
4. Nodemailer connects to `smtp.gmail.com` on port `465` (`secure: true`) and sends as `"PNG Studios" <SMTP_USER>` to any valid recipient email address.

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

- `POST /api/creator/titles`, `/description`, `/tags`, `/enhance-prompt`, `/package` — Protected AI tools with per-user/per-IP quotas
- `GET /api/planner`, `POST /api/planner`, `PATCH /api/planner/:id`, `DELETE /api/planner/:id` — Content planner CRUD

Admin & Monitoring (requires `role: "admin"`)

- `GET /api/admin/overview` — System counts, 24h API traffic summary, and AI provider health
- `GET /api/admin/usage` — Recent API request telemetry logs
- `GET /api/admin/users`, `PATCH /api/admin/users/:id/credits`, `PATCH /api/admin/users/:id/role` — User & credit administration

---

# 🧪 Automated Tests & Checks

```bash
# Backend security, RBAC, monitoring, and controller suites
cd server
npm test

# Frontend utility, lint, and production build checks
cd ../client
npm test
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
