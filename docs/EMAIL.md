# Professional email setup — skillcrunch.in

Transactional mail and human contact addresses for SkillCrunch Campus on **Hostinger Email**.

> **Automation boundary:** Hostinger cannot create mailboxes via API. Create the addresses once in hPanel. Laravel SMTP, DNS records, and app config are documented here so nothing else is ad hoc.

---

## Mailboxes (create once)

hPanel → **Emails** → your plan for `skillcrunch.in` → **Mailboxes** → **Add mailboxes**.

Use **one strong shared password** for all of these (store in a password manager). Put the same value in the server `.env` as `MAIL_PASSWORD` for `no-reply@` SMTP only — **never commit it**.

| Address | Role |
|---------|------|
| `no-reply@skillcrunch.in` | **App send-only.** Laravel `MAIL_FROM` / SMTP login. Do not use for human conversations. |
| `support@skillcrunch.in` | Primary human inbox (product support) |
| `clubs@skillcrunch.in` | Club ops — recommended forwarder → `support@` |
| `partnership@skillcrunch.in` | Partnerships — recommended forwarder → `support@` |
| `privacy@skillcrunch.in` | Privacy / data requests (legal surface) |
| `legal@skillcrunch.in` | Legal |
| `grievance@skillcrunch.in` | Grievance officer (Intermediary Guidelines) |

These match [frontend/src/lib/legal.ts](../frontend/src/lib/legal.ts) (`support`, `clubs`, `partnership`, `privacy`, `legal`, `grievance`).

### Forwarders (optional but recommended)

In mailbox **Options** → forwarders / aliases:

- `clubs@` → `support@`
- `partnership@` → `support@`

Keep `privacy@`, `legal@`, and `grievance@` as real mailboxes (or forward to a dedicated compliance inbox) so audit trails stay clear.

### Catch-all

Optional. Prefer explicit addresses over a catch-all to reduce spam.

---

## Laravel SMTP (production)

Already templated in [backend/.env.production.example](../backend/.env.production.example):

```env
MAIL_MAILER=smtp
MAIL_SCHEME=null
MAIL_HOST=smtp.hostinger.com
MAIL_PORT=465
MAIL_ENCRYPTION=ssl
MAIL_USERNAME=no-reply@skillcrunch.in
MAIL_PASSWORD=<same-password-as-mailbox>
MAIL_FROM_ADDRESS="no-reply@skillcrunch.in"
MAIL_FROM_NAME="SkillCrunch Campus"
```

Alternate port: `587` + `MAIL_ENCRYPTION=tls` if 465 is blocked.

**Do not** use Hostinger Agentic Mail API as the app mailer. Keep Laravel → `smtp.hostinger.com` with `no-reply@`.

### After first deploy — send a test

SSH on the server:

```bash
cd ~/apps/campus-api
php artisan tinker
# Mail::raw('Campus SMTP OK', fn ($m) => $m->to('you@example.com')->subject('Campus mail test'));
```

Or trigger a real invite / password-reset from the UI and confirm SPF/DKIM pass in the received headers.

---

## Client settings (Webmail / apps)

| Protocol | Host | Port | Encryption |
|----------|------|------|------------|
| SMTP | `smtp.hostinger.com` | 465 | SSL |
| SMTP | `smtp.hostinger.com` | 587 | STARTTLS |
| IMAP | `imap.hostinger.com` | 993 | SSL |

Username = full email address. Password = mailbox password.

Webmail: hPanel → Emails → **Open** next to the mailbox.

---

## DNS authentication (SPF / DKIM / DMARC)

Do this on the DNS zone that serves **`skillcrunch.in`** (parent domain — not only `campus`).

### 1. Hostinger Email DNS

hPanel → **Emails** → domain `skillcrunch.in` → DNS / connect domain.

Apply Hostinger’s recommended records if missing:

- **MX** → Hostinger mail exchangers
- **SPF** (TXT on `@`) — typically includes Hostinger’s SPF include, e.g.  
  `v=spf1 include:_spf.mail.hostinger.com ~all`  
  (use the exact value Hostinger shows; do not invent a second conflicting SPF TXT)
- **DKIM** — Hostinger publishes a selector TXT (often `hostingermail-a._domainkey` or similar). Copy exactly from hPanel.

If `skillcrunch.in` DNS is **not** on Hostinger, copy those MX/TXT values into Cloudflare / Route53 / etc. manually.

### 2. DMARC (add if missing)

TXT record on `_dmarc.skillcrunch.in`:

```
v=DMARC1; p=quarantine; rua=mailto:grievance@skillcrunch.in; pct=100; adkim=s; aspf=s
```

Start with `p=none` for a week if you want monitoring only, then move to `quarantine`.

### 3. Verify

- [MXToolbox](https://mxtoolbox.com/) — MX, SPF, DKIM, DMARC
- Send a test to Gmail → **Show original** → `spf=pass` `dkim=pass` `dmarc=pass`

---

## Product behaviour notes

- Outbound From: `SkillCrunch Campus <no-reply@skillcrunch.in>`
- Users should reply to club/support contacts when provided — not to `no-reply@`
- Public site contact links use `@skillcrunch.in` addresses from `legal.ts`
- `MAIL_ASSET_URL` / `APP_URL` should be HTTPS public hosts so logos in emails load (`https://skillcrunch.in/campus/public` or CDN)

Ops Super Admin Email (`/super-admin/email`): pick a From mailbox (`support@`, `partnership@`, …), **Fetch mail** / **Refresh** over IMAP (`imap.hostinger.com:993`) to sync inbox, open messages, and reply with quoted drafts. Shared `MAIL_PASSWORD` authenticates each mailbox unless you set per-mailbox `*_MAIL_PASSWORD` overrides.

Background fetch (lightweight): cron `mailboxes:sync-light` runs every minute via `schedule:run`, rotating **one** receivable mailbox and pulling only **new UIDs** (default batch 8). The Email UI soft-refreshes from the DB every ~45s while the tab is visible — it does not hammer IMAP from the browser.

### Partnership intake

Public form: `/partnership` → `POST /api/v1/public/partnership-requests`.

Partnership mailables use a **dedicated SMTP mailer** that authenticates as `partnership@` (not `no-reply@`):

```env
PARTNERSHIP_INBOX=partnership@skillcrunch.in
PARTNERSHIP_FROM_NAME="SkillCrunch Partnerships"
# Optional overrides — default to PARTNERSHIP_INBOX + MAIL_PASSWORD
# PARTNERSHIP_MAIL_USERNAME=partnership@skillcrunch.in
# PARTNERSHIP_MAIL_PASSWORD=<same-shared-password>
```

| Message | From | To | Reply-To |
|---------|------|----|----------|
| Ops alert | `partnership@` | `partnership@` | applicant |
| Applicant confirmation / invite / rejection | `partnership@` | applicant | `partnership@` |

Other product mail (invites, tickets, password reset) still uses `no-reply@` via the default `smtp` mailer.

Ops queue (password-gated Super Admin): `/super-admin/partnerships` — approve sends a single-use onboard invite email immediately, or reject with optional notes. Completing `/onboard` with that invite marks the request onboarded. Legacy `/ops/partnerships` redirects there.

---

## Email visual theme

Editor preview and outbound mail share one render path (`EmailRenderService` → `emails/html`). Opening Templates/Emails upgrades starter templates to layout `invite-v5`. Visual saves always recompose `body_html` on the server so the DB matches what is sent.

| Layer | Source |
|-------|--------|
| Backend defaults | [`backend/config/email_theme.php`](../backend/config/email_theme.php) |
| Runtime helpers | [`EmailBrand::theme()`](../backend/app/Support/EmailBrand.php) / [`EmailRenderService`](../backend/app/Services/EmailRenderService.php) |
| Preview API | `POST /api/v1/clubs/{club}/templates/preview` |
| Editor preview | [`frontend/src/components/emails/EmailPreview.tsx`](../frontend/src/components/emails/EmailPreview.tsx) (iframe of backend HTML) |

Per-template accents in the email editor still override the CTA color for that template. Platform-wide overrides (no code change):

```env
EMAIL_THEME_ACCENT=#3d4fb2
EMAIL_THEME_BUTTON_RADIUS=999px
# …see backend/.env.production.example for the full list
```

After changing theme env vars on the server: `php artisan config:clear` (or redeploy so config is rebuilt).

---

## Checklist

- [ ] Seven mailboxes created with shared password
- [ ] Optional forwarders for `clubs@` / `partnership@`
- [ ] MX + SPF + DKIM applied for `skillcrunch.in`
- [ ] DMARC TXT added
- [ ] Server `.env` has `MAIL_*` for `no-reply@`
- [ ] Hostinger **hPanel cron** every minute: `php artisan schedule:run` (drains the mail queue)
- [ ] Test message delivers with authentication pass
- [ ] Webmail login works for `support@` and `grievance@`
