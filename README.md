# Maple Journey Technologies — website (Part 3: core build)

A fast, server-rendered Node.js site with a built-in leads admin. No front-end build step; only two runtime dependencies (`pg`, `nodemailer`).

## What's included

- **Pages:** Home, Services hub, all 20 service pages (copy from the spec), Work + SurePay and Ultra Blaze case studies, Industries, Process, For agencies, About, Contact, Start a project (4-step form), Thank you, Privacy, Terms, Cookies, 404.
- **SEO:** unique titles/descriptions, canonical URLs, Open Graph/Twitter cards, `sitemap.xml`, `robots.txt`, JSON-LD (Organization, Service, FAQPage, BreadcrumbList, CreativeWork).
- **Leads:** Start a project, agency and contact forms → saved in PostgreSQL → email alert to the team + auto-reply to the client. Honeypot, too-fast check and rate limits stop spam. Forms work with or without JavaScript.
- **Admin (`/admin`):** sign in, lead list with search/filter and stats, lead detail, status pipeline (New → Contacted → Call booked → Proposal sent → Won/Lost), notes, reply by email (logged on the timeline), CSV export.
- **Security:** CSP and security headers, escaped output everywhere, scrypt passwords, signed HttpOnly SameSite=Strict session cookie, same-origin check on admin posts, login rate limit.
- **Analytics:** GA4 loads only after cookie consent; events `lead_submit`, `form_step`, `whatsapp_click`, `book_call_click`, `outbound_live_site_click`.
- **Nothing fake:** company facts (addresses, email, WhatsApp, roles, tech stacks) come from environment variables. Anything not set is hidden.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000 — leads go to data/leads.json without DATABASE_URL
npm test           # smoke test: every page, forms, spam guards, admin, CSV
```

Create an admin password hash:

```bash
npm run hash-password -- "a long password"
# put it in ADMIN_USERS as:  Elvis|elvis@maplejourney.tech|scrypt$...;Jeffery|jeffery@maplejourney.tech|scrypt$...
```

## Deploy on Railway

1. Push this folder to a GitHub repo.
2. In Railway: **New project → Deploy from GitHub repo**, then **+ New → Database → PostgreSQL**.
3. In the web service **Variables**, set at least:
   - `NODE_ENV=production`
   - `SITE_URL=https://maplejourney.tech`
   - `SESSION_SECRET` (random, e.g. `openssl rand -hex 32`)
   - `DATABASE_URL=${{Postgres.DATABASE_URL}}`
   - `ADMIN_USERS` (see above)
   - SMTP settings and `LEAD_NOTIFY_TO` for email
   - Company facts from `.env.example`
4. **Settings → Networking → Custom domain**: add the domain and set the DNS records Railway shows.
5. Healthcheck path: `/healthz`. Tables are created automatically on first start.

## Swapping brand assets

Replace the files in `public/img/` (`mark.svg`, `logo.png`, `og-image.png`, covers) and `public/favicon.ico`, `public/apple-touch-icon.png`, `public/android-chrome-*.png` with the final Canva logo exports; keep the same file names.

## Where things live

```
server.js            routes, validation, admin, sitemap
content/site.js      company facts (from env), groups, industries, case studies
content/services.json  copy for the 20 service pages
views/               page templates (layout, pages, forms, admin)
lib/                 html escaping, storage (Postgres / file), email, security
public/              css, js, images, favicons
```

## Not in this part (coming in Parts 4–5)

Location pages, blog, file uploads on the brief form (a "link to files" field is used for now), testimonials, careers, company profile download, full CRM extras (assignment, dashboards), 2FA.
