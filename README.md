# GAUSI

BPSC TRE 4 practice portal for [gausidigital.com](https://gausidigital.com). Built with Next.js (App Router), TypeScript, Tailwind CSS, and Prisma.

## Tech
- Next.js 14 (App Router) + TypeScript
- Tailwind CSS
- PostgreSQL via Prisma
- Email-only student history (one-time email codes are implemented but unused until SMTP is configured)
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
DATABASE_URL=postgresql://...
ADMIN_PASSWORD=...
ADMIN_SESSION_SECRET=...
STUDENT_SESSION_SECRET=...   # optional; unused until student OTP login is enabled
CRON_SECRET=...
OPENAI_API_KEY=...

# Optional until student OTP login is enabled
EMAIL_HOST=smtp.yourhost.com
EMAIL_PORT=587
EMAIL_USER=your_smtp_user
EMAIL_PASS=your_smtp_password
EMAIL_FROM=GAUSI <no-reply@gausidigital.com>
```

## Student history
Students enter an email. `POST /api/user` finds or creates that user, and the client stores the returned id in localStorage. History is listed with `GET /api/attempts?userId=...`.

One-time email login (`POST /api/auth/request-code` and `POST /api/auth/verify-code`) is in the repo but not used by the student UI until SMTP is configured.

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
4. Deploy — the production build runs `prisma migrate deploy`
