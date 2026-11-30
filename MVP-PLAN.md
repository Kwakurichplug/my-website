# Maple Journey — MVP Review, Plan & Lean Railway Deployment

> Scope: the `1-Website` app from `Maple-Journey-Full-Project.zip`, checked against
> `3-Docs/Maple-Journey-Website-Spec-v2.md`, deployed on **Railway only**, as cheaply as possible.

---

## 1. Verdict

**Ship it.** The MVP is a well-built, zero-build-step Node.js server (2 runtime deps: `pg`, `nodemailer`)
that already covers the spec's v1 scope: ~50 pages, lead capture, admin CRM, SEO, security headers.
The smoke test passes 100%. Three bugs were found and fixed before deploy (section 3).
Nothing in the codebase needs a rewrite to go live.

The spec calls for Next.js + Prisma; the build uses plain `node:http`. **Keep the plain build.**
It is faster, has a tiny attack surface, cold-starts in milliseconds, and costs less on Railway.
Move to a framework only if a real need appears (see section 7).

---

## 2. What exists (audit)

| Area | State | Notes |
|---|---|---|
| Pages | ✅ | Home, Services hub + 20 service pages, Work + 2 case studies, Industries, Process, Agencies, About, Contact, Start-a-project (4 steps), Careers, Company profile, Locations, Blog, Legal, 404 |
| Lead capture | ✅ | Works with & without JS; honeypot, too-fast check, 5/hr/IP rate limit |
| Storage | ✅ | Postgres if `DATABASE_URL`, else JSON file (`DATA_FILE`) — same API |
| Admin `/admin` | ✅ | Login (scrypt), list/search/filter, stats, pipeline, notes, email reply, CSV export (formula-injection safe) |
| Security | ✅ | CSP, HSTS, nosniff, frame-deny, HMAC session cookie (HttpOnly, SameSite=Strict, Secure), same-origin POST check, login rate limit |
| SEO | ✅ | Titles/descriptions, canonical, OG/Twitter, sitemap.xml, robots.txt, JSON-LD |
| Analytics | ✅ | GA4 only after cookie consent |
| Email | ⚠️ optional | Logs instead of sending until SMTP vars are set |
| "No fake facts" | ✅ | Address, phone, roles, stacks come from env; empty = hidden |

---

## 3. Bugs found & fixed in this deploy

| # | Severity | Bug | Fix |
|---|---|---|---|
| 1 | **High** | **Open redirect.** `GET /%2F%2Fevil.com/` → `301 Location: ///evil.com` which browsers follow off-site. Usable for phishing with your domain in the link. | Trailing-slash redirect now collapses leading slashes/backslashes (`server.js`). Verified → `/evil.com`. |
| 2 | Medium | Malformed URL (`/%E0%A4%A`) threw `URIError` → 500 + stack trace in logs. Free log spam for bots. | Returns `400 Bad request`. |
| 3 | Medium | Malformed `Cookie` header crashed `/admin` with 500. | Bad cookie values are ignored (`lib/security.js`). |

Known, accepted for MVP (not bugs, just limits):
- Rate limits are in-memory → reset on redeploy, per-instance. Fine for 1 instance.
- `'unsafe-inline'` in CSP `script-src` (needed for GA consent snippet). Tighten with nonces later.
- No 2FA on admin. Use a long password; add TOTP in phase 2.

---

## 4. Lean Railway architecture

```
            ┌──────────────── Railway project: maple-journey ───────────────┐
 visitor →  │  service "website"  (node server.js, Railpack build)          │
  HTTPS     │     ├─ /healthz health check                                   │
            │     └─ volume  /data  → leads.json   (DATA_FILE=/data/leads.json)
            └───────────────────────────────────────────────────────────────┘
```

**Why one service + a volume instead of Postgres:**
- One container instead of two → roughly half the compute bill. A Postgres service idles at
  ~$3–5/mo on its own; a 1 GB volume costs cents.
- The file store writes atomically (tmp + rename) and Node is single-threaded, so there is no
  corruption risk with one replica.
- Lead volume for an agency MVP is tens to hundreds per month — a JSON file handles that trivially.

**When to add Postgres (one-step upgrade, no code change):** >2,000 leads, need for >1 replica,
or a teammate wants SQL access. Add Railway Postgres → set `DATABASE_URL=${{Postgres.DATABASE_URL}}`
→ redeploy. Tables are auto-created. (Export old leads via `/admin/leads.csv` first.)

**Expected cost:** Hobby plan ($5/mo including $5 usage). This app idles at ~30–50 MB RAM and
near-zero CPU, so it should sit inside the included usage.

---

## 5. Configuration (Railway → service → Variables)

Set now (done by deploy):
| Var | Value |
|---|---|
| `NODE_ENV` | `production` |
| `SITE_URL` | the Railway URL (change to your domain when DNS is live) |
| `SESSION_SECRET` | random 64-hex |
| `DATA_FILE` | `/data/leads.json` |
| `ADMIN_USERS` | one admin, scrypt-hashed |

Fill in yourself when ready (site hides anything empty):
`COMPANY_EMAIL`, `COMPANY_WHATSAPP`, `COMPANY_WHATSAPP_DISPLAY`, `ADDRESS_GHANA`, `ADDRESS_CANADA`,
`BUSINESS_HOURS`, `BOOKING_URL`, `REPLY_PROMISE`, `ROLE_*`, `STACK_*`, `SOCIAL_*`, `GA_ID`,
and email: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `LEAD_NOTIFY_TO`.

> ⚠️ **Important:** `SITE_URL` drives a canonical-host 301 redirect. Only point it at your custom
> domain **after** that domain resolves to Railway, otherwise the Railway URL will redirect to a
> dead domain.

---

## 6. Launch checklist

- [x] Code reviewed, 3 bugs fixed, smoke test passing
- [x] Deployed on Railway with health check + persistent volume
- [ ] Log in to `/admin`, **change the admin password** (generate a new hash with
      `npm run hash-password -- "new long password"` and replace `ADMIN_USERS`)
- [ ] Add company facts (section 5) — the site looks sparse without contact details
- [ ] SMTP (e.g. Resend, Postmark, Zoho, Google Workspace) so leads email you instantly
- [ ] Submit a real test lead from your phone; confirm it shows in `/admin`
- [ ] Custom domain: Railway → Settings → Networking → Custom domain → add DNS → then update `SITE_URL`
- [ ] Google Search Console: verify domain, submit `/sitemap.xml`
- [ ] GA4: set `GA_ID`
- [ ] Have the legal pages (privacy/terms/cookies) reviewed — spec 5.14 says owner must review
- [ ] Replace placeholder brand assets if final Canva exports differ (same file names)

---

## 7. Roadmap after MVP (in order of value)

1. **Week 1–2 — make leads reach you:** SMTP + WhatsApp number. This is the site's whole job.
2. **Month 1 — measure:** GA4 + Search Console; watch `lead_submit` and `whatsapp_click` events.
3. **Month 1–2 — trust:** real testimonials, live-site screenshots, team photos, registration no.
4. **Month 2–3 — SEO content:** 2 blog posts/month targeting the keyword map (spec 7.3), more location pages.
5. **Month 3+ — ops:** move to Postgres if volume grows; admin TOTP 2FA; file uploads on the brief form
   (use a Railway bucket); CSP nonces.
6. **Only if needed:** framework migration. Triggers: a CMS for non-developers, or interactive features
   the server-rendered approach can't handle.

---

## 8. Operating it

- Deploys: push to the connected branch → Railway rebuilds automatically.
- Logs: Railway → service → Deployments → View logs. Mail that isn't configured logs as `[mail:not-sent]`.
- Backup leads: `/admin/leads.csv` (do this monthly while on the file store).
- Rollback: Railway → Deployments → pick previous → Redeploy.
