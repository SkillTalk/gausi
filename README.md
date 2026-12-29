# GAUSI

BPSC TRE 4 practice portal for [gausidigital.com](https://gausidigital.com). Built with Next.js (App Router), TypeScript, Tailwind CSS, and Prisma.

## Tech
- Next.js 14 (App Router) + TypeScript
- Tailwind CSS
- PostgreSQL via Prisma
- Email-only student history for free practice; paid tests use email OTP login
- Admin tools for generating, validating, and publishing tests
- SEO: Metadata, OpenGraph, robots, sitemap, JSON-LD

## Getting Started

1. Install dependencies:
```bash
npm install
```

2. Copy environment variables into `.env.local` (see below).

3. Apply migrations and generate the Prisma client:
```bash
npx prisma migrate deploy
npx prisma generate
```

4. Run the dev server:
```bash
npm run dev
```
Open http://localhost:3000 in your browser.

5. Build for production:
```bash
npm run build
npm start
```

## Environment

```
DATABASE_URL=postgresql://...          # pooled Neon URL for the app
DATABASE_URL_UNPOOLED=postgresql://... # optional direct Neon URL for Prisma migrations
ADMIN_PASSWORD=...
ADMIN_SESSION_SECRET=...
STUDENT_SESSION_SECRET=...   # optional; falls back to ADMIN_SESSION_SECRET
CRON_SECRET=...
OPENAI_API_KEY=...

# Cashfree paid subjective tests
CASHFREE_APP_ID=TEST_...
CASHFREE_SECRET_KEY=...
CASHFREE_ENV=sandbox
NEXT_PUBLIC_SITE_URL=https://www.gausidigital.com

# SMTP for paid-test OTP login
EMAIL_HOST=smtp.resend.com
EMAIL_PORT=465
EMAIL_USER=resend
EMAIL_PASS=your_resend_api_key
EMAIL_FROM=GAUSI <noreply@gausidigital.com>
```

## Student history
Students enter an email. `POST /api/user` finds or creates that user, and the client stores the returned id in localStorage. History is listed with `GET /api/attempts?userId=...`.

Paid tests require one-time email login (`POST /api/auth/request-code` and `POST /api/auth/verify-code`). SMTP must be configured in production or OTP returns 503.

## Paid subjective tests
Published paid tests are listed at `/paid`. Checkout uses Cashfree. After payment, the student gets 30 days of access, types answers, and receives AI feedback plus admin review. Admin creates and publishes papers at `/admin/paid-tests`.

## Tests
Static papers live in `src/content/exams/tre4/`. Published generated papers are stored in Postgres. The public test API returns stems and options only. Scoring happens on the server.

## Analytics (GA4)
```
NEXT_PUBLIC_GA_ID=G-XXXXXXXXXX
```

## Deploy (Vercel)
1. Push this repo to GitHub
2. Import in Vercel
3. Set the environment variables above
4. Deploy — the production build runs `prisma migrate deploy` on the direct Neon connection
