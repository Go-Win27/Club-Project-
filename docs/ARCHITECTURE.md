# Architecture

## Product

**SkillCrunch Campus** — platform for college clubs to organise community life: events, registrations, emails, certificates, attendance, letters, media, and (later) AI-assisted templates.

- Free for clubs & students
- Production web: **https://campus.skillcrunch.in**
- Clubs self-onboard via invite link (no college role in v1)
- SaaS-style UX: register → instant dashboard

## Clients

| Client | Stack | Auth |
|--------|-------|------|
| Web | Next.js (App Router) | Sanctum Bearer |
| iOS / Android | Flutter (later) | Same Sanctum Bearer |

All product logic lives in **Laravel**. Clients are thin.

## Backend modules (target)

```
app/
  Enums/           # PlatformRole, Permission
  Http/
    Controllers/Api/
    Middleware/    # ForceJson, club context, permission
    Requests/
    Resources/     # Stable JSON for all clients
  Models/
  Services/        # Onboarding, ClientContext, (later Mail, Events…)
  Support/         # ApiResponse envelope
```

## Multi-tenancy & RBAC

- **Tenant unit**: `Club`
- Spatie Permission **teams** enabled → `club_id` on role assignments
- Set team via `X-Club-Id` or route model (`SetPermissionsClubContext`)
- Adding `college_admin` later = new role + optional `colleges` table — no rewrite of permission core

## Data model (v1)

- `users` — people (club owners, later students)
- `clubs` — club workspaces
- `club_members` — membership pivot
- `invite_links` — platform onboarding (+ later member invites)
- Spatie tables — roles / permissions
- Sanctum `personal_access_tokens` — web + mobile sessions

## Hosting

| Piece | Hostinger path |
|-------|----------------|
| API | Shared hosting PHP + MySQL |
| Mail | Hostinger SMTP |
| Web | Node host / Vercel / Cloudflare (Next.js) |
| App | App Store / Play Store → same API URL |

## Non-goals for Phase 0

- College approval workflows
- Event engine
- Flutter repo (API is ready; app comes in Phase 7)
- AI generation
