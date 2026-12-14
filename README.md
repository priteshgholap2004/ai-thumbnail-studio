<div align="center">

# 🎨 PNG Studios

### AI-Powered YouTube Thumbnail Generation Platform

Create professional YouTube thumbnails in seconds using AI.

Built with **MERN**, **Google Gemini**, **Hugging Face**, **Pollinations AI**, **Cloudinary**, and **MongoDB**.

[🌐 Live Demo](https://pngstudios.vercel.app) • [📂 Repository](https://github.com/priteshgholap2004/ai-thumbnail-studio)

</div>

---

# ✨ Features

## 🎨 AI Thumbnail Generator

- Generate high-quality YouTube thumbnails
- Multiple thumbnail styles
- Aspect ratio selection
- Live thumbnail preview

## 🤖 AI Prompt Enhancement

- Google Gemini enhances user prompts
- Better prompts produce higher-quality thumbnails
- Optimized automatically before generation

## 🖼 Intelligent Image Generation

Primary Provider

- Hugging Face FLUX Models

Automatic Fallback

- Pollinations AI

## ☁ Cloud Storage

- Cloudinary image hosting
- Fast delivery
- Secure URLs
- Optimized images

## 👤 Authentication

- Register with 6-digit Email OTP Verification (HMAC-SHA256 hashed, 5-minute TTL)
- Login (enforces verified email server-side)
- Logout
- JWT Authentication (`httpOnly` cookie)
- Protected Routes (`/workspace`, `/api/thumbnails`, `/api/creator`)
- Forgot Password & Reset Password
- Resend OTP cooldown & persistent rate limiting

## 💳 Credits System

- Credit-based thumbnail generation
- Credit validation
- User dashboard

## 📚 Thumbnail History

- View previous thumbnails
- Search thumbnails
- Delete thumbnails
- Download thumbnails

## 🚀 Creator Assistant

Generate AI powered

- Titles
- Descriptions
- SEO Tags

---

# 🛠 Tech Stack

## Frontend

- React
- Vite
- Tailwind CSS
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
- Resend Email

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

GEMINI_API_KEY=
HF_API_KEY=

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

RESEND_API_KEY=
EMAIL_FROM=PNG Studios <no-reply@yourdomain.com>
EMAIL_OTP_SECRET=
OTP_EXPIRY_MINUTES=5
OTP_RESEND_COOLDOWN_SECONDS=60
OTP_MAX_ATTEMPTS=5
OTP_MAX_RESENDS_PER_HOUR=5
```

> Generate a strong `EMAIL_OTP_SECRET` (minimum 16 characters, recommended 32+ random bytes), e.g.:
> `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`

### Resend Email Configuration

1. Create a Resend API key and set `RESEND_API_KEY` in `server/.env`.
2. In production, verify your sending domain in the Resend dashboard (SPF/DKIM/DMARC) and set `EMAIL_FROM` to an address on that verified domain (for example, `PNG Studios <no-reply@yourdomain.com>`).
3. In development without a verified domain, Resend's sandbox sender (`onboarding@resend.dev`) only delivers to your verified Resend account email.

### Existing User Migration

Users created before OTP email verification was added do not have `isEmailVerified` set to `true`. Run the non-destructive backfill script once against your database:

```bash
cd server
npm run migrate:email-verification
```

This sets `isEmailVerified: false` on legacy records without deleting users, changing credits, or altering thumbnail history. When an existing unverified user signs in with valid credentials, the backend issues a verification OTP and redirects them to `/verify-email` to confirm email ownership without granting extra credits.

---

# 🚀 API Features

Authentication

- `POST /api/auth/register` — Register with 6-digit email OTP challenge
- `POST /api/auth/verify-email` — Verify 6-digit OTP and activate account
- `POST /api/auth/resend-otp` — Resend OTP with 60s cooldown & hourly rate limit
- `POST /api/auth/login` / `POST /api/users/login` — Login (enforces email verification)
- `POST /api/auth/logout` / `POST /api/users/logout` — Logout
- `GET /api/auth/profile` / `GET /api/users/profile` — Current verified user profile
- `POST /api/auth/forgot-password` / `POST /api/users/forgot-password` — Request password reset
- `POST /api/auth/reset-password/:token` / `POST /api/users/reset-password/:token` — Reset password

Thumbnail

- Generate Thumbnail
- Thumbnail History
- Delete Thumbnail
- Download Thumbnail

Creator Assistant

- Generate Titles
- Generate Descriptions
- Generate SEO Tags

---

# 🎯 Future Improvements

- Thumbnail Quality Scoring
- More AI Models
- Custom Templates
- Team Collaboration
- Image Editing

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
