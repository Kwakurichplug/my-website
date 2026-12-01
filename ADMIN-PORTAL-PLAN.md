# Admin Portal Plan: three team mailboxes, separate duties

**Status:** proposal for approval · **Site:** maplejourney.tech/admin · **Prepared:** December 2026

## 1. What we're building

Each of the three of us gets our own login and our own Spacemail mailbox. Every lead that comes in from the website goes to the person whose job it is, and that person answers it from their own address. Elvis, as owner, can see everything. Customer conversations, email and WhatsApp alike, live on the lead's page, so nothing gets lost in a personal inbox.

## 2. Team, duties and mailboxes

| Person | Role in the portal | Mailbox (to create in Spacemail) | Duties |
|---|---|---|---|
| **Elvis** Asamoah Edusei | **Owner:** sees all leads, manages users and settings | `elvis@maplejourney.tech` | New business: project and agency briefs, proposals, pricing, closing deals. Backup for anything unanswered. |
| **Jeffery** Nana Poku | **Member** | `jeffery@maplejourney.tech` | Operations: delivery once a deal is won, scheduling, job applications, suppliers and partners. |
| **Mishel** Okrah Nketia | **Member** | `mishel@maplejourney.tech` | Marketing & customer relations: contact messages, company-profile requests, events, social media enquiries. |
| *(system)* | — | `info@maplejourney.tech` *(already live)* | Sends automatic emails if a personal mailbox is down. Public address on the website. |

## 3. Who gets each lead (routing)

| Website form | Lead type | Goes to | Copy to |
|---|---|---|---|
| Start a project | PROJECT | Elvis | — |
| Agency partnership | AGENCY | Elvis | Jeffery |
| Contact | CONTACT | Mishel | — |
| Company profile | PROFILE | Mishel | — |
| Event sign-up | EVENT | Mishel | — |
| Careers | CAREERS | Jeffery | — |

- **Handover:** when Elvis marks a project **Won**, it moves to Jeffery for delivery. Elvis can still see it.
- **Overdue rule:** if nobody has replied within **one business day**, the lead is flagged red and Elvis gets an email about it.
- **Reassign:** Elvis can move any lead to anyone. Members can hand a lead to a teammate, with a note.
- The routing table is a setting in the admin, so it can be changed later without code.

## 4. How email works per person

- **Outgoing:** a reply from a lead's page is sent **from the assigned person's own mailbox**, for example "Mishel at Maple Journey <mishel@maplejourney.tech>", with their signature. The website's automatic confirmation to the customer also comes from the assigned person, so the customer always deals with one name.
- **Fallback:** if a personal mailbox fails, the email goes out from info@ instead and the failure is noted on the lead. This is built and live now.
- **New-lead alert:** goes to the assigned person, with a copy to Elvis if he wants one (a setting).
- **Replies show up in the portal (phase 2):** the portal checks each mailbox (IMAP, mail.spacemail.com:993) every minute. Any customer reply is attached to the right lead as a conversation thread, matched by email headers plus a reference in the subject such as `[MJ-1042]`. Nothing is deleted from the mailbox; the portal only reads.
- **Passwords** go into Railway as `SMTP_USER_ELVIS` / `SMTP_PASS_ELVIS` (one pair per person), entered in Railway by each person themselves. They are never shown in the portal and never sent in chat.

## 5. Portal screens

1. **My queue** (each person's home): their open leads, sorted overdue-first, with counts for New, Waiting on us and Waiting on customer.
2. **All leads** (owner): everything, filterable by person, type, status, country and source, plus CSV export.
3. **Lead page:** details, conversation thread (emails both ways, notes, status changes), assign/handover, status, quick actions (Reply, WhatsApp, Call). Includes **reply templates** such as "Thanks, booking a call", "Proposal attached" and "Not a fit".
4. **Team** (owner): add or remove people, set roles, reset passwords, see each mailbox's health (✓ connected / ✕ failing).
5. **My settings:** name, title, email signature, notification preferences, change password, two-step login.
6. **Reports** (owner, phase 4): leads per week and source, response times per person, win rate.

## 6. Accounts and security

- **Personal logins** (built): each person signs in with their own email and password.
- **Roles:** Owner and Member, enforced on every page and every action, not only hidden in menus.
- **Two-step login** (authenticator app codes) for everyone, required for the owner.
- **Activity log:** who viewed, changed, reassigned or emailed which lead, and when. The owner can see it.
- **Sign-out everywhere** and automatic sign-out after 12 hours (built).
- **Password reset** by email to the person's own mailbox.
- Existing protections stay in place: rate-limited login, signed cookies, same-origin checks, no search-engine indexing.

## 7. What changes under the hood

- **Users move into the database** (`users` table: name, email, role, title, signature, 2FA secret). The `ADMIN_USERS` variable stays only as an emergency owner login.
- **Leads gain new fields:** `assigned_to`, `first_reply_at`, `last_customer_message_at`, `ref` (MJ-1042).
- **New tables:**
  - `messages`: every email in or out, linked to its lead.
  - `routing_rules`
  - `activity_log`
- Email sending picks the mailbox by person. The fallback pool that's already built handles failures.
- Daily backups of the database are already on.

## 8. Delivery in phases

| Phase | What you get | Depends on |
|---|---|---|
| **1. Routing & personal sending** | Users in the database, roles, assignment, routing table, my queue, replies from your own address, alerts to the assignee, overdue flag | The three mailboxes created and their passwords added to Railway |
| **2. Conversation inbox** | Customer replies appear on the lead automatically, with threads and reply templates | Phase 1 |
| **3. Security hardening** | Two-step login, activity log, password reset, sign-out everywhere | Phase 1 |
| **4. Reports & digest** | Owner reports, and a daily 8am (Accra) summary email to each person | Phase 2 |

Each phase is tested end to end before release: every form, every routing rule, and sending and receiving on every mailbox, with screenshots on desktop and phone.

## 9. Needed from you

1. **Create the three mailboxes in Spacemail:** `elvis@`, `jeffery@` and `mishel@maplejourney.tech` (or tell me the exact addresses).
2. **Add each password to Railway yourselves:**
   - service **website** → **Variables**: `SMTP_USER_ELVIS` + `SMTP_PASS_ELVIS`, `SMTP_USER_JEFFERY` + `SMTP_PASS_JEFFERY`, `SMTP_USER_MISHEL` + `SMTP_PASS_MISHEL`
   - leave `SMTP_HOST` as `mail.spacemail.com`
   - please don't post passwords in chat
3. **Confirm the routing table** in section 3, or tell me what to change.
4. **Add the Spacemail DNS records** (SPF, DKIM, DMARC) for maplejourney.tech, so our emails don't land in spam. One set covers all mailboxes on the domain.
5. **Fix the Railway branch:** website → Settings → Source → branch `claude/mvp-markdown-railway-deploy-42omew`. Until then, each variable change tries to deploy an old branch and I have to redeploy by hand.
6. **Change the info@ password** that was shared in chat, and update `SMTP_PASS` in Railway.
