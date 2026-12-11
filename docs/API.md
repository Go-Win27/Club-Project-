# SkillCrunch Campus API (v1)

Base URL: `{APP_URL}/api/v1`

Web app: `https://campus.skillcrunch.in`

Same contract for **Next.js** and **Flutter** (iOS/Android).

## Authentication

| Mechanism | Detail |
|-----------|--------|
| Type | Bearer token (Laravel Sanctum personal access token) |
| Header | `Authorization: Bearer {token}` |
| Club context | `X-Club-Id: {club_id}` (required when user has multiple clubs) |

### Client identity (recommended for mobile)

| Header / body | Values | Purpose |
|---------------|--------|---------|
| `X-Client` or `client` | `web` \| `ios` \| `android` | Analytics + token naming |
| `X-Device-Name` or `device_name` | string | e.g. `Pixel 8`, `iPhone 15` |
| `X-App-Version` | string | App build version |

Tokens are named `{client}:{device_name}` so users can revoke per device later.

## Response envelope

Success:

```json
{
  "success": true,
  "message": "Logged in successfully.",
  "data": {},
  "meta": { "client": "ios" }
}
```

Error:

```json
{
  "success": false,
  "message": "Validation failed.",
  "code": "VALIDATION_ERROR",
  "errors": { "email": ["The email field is required."] },
  "data": null
}
```

Common `code` values: `VALIDATION_ERROR`, `UNAUTHENTICATED`, `PERMISSION_DENIED`, `INVITE_INVALID`, `CLUB_FORBIDDEN`, `HTTP_ERROR`.

## Endpoints

### Public

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Health + supported clients |
| POST | `/invites/validate` | `{ "code": "campus-early" }` |
| POST | `/auth/register-club` | Club self-onboarding with invite |
| POST | `/auth/login` | Login → token |
| POST | `/auth/join-club` | Join a club via member invite |
| POST | `/auth/claim-profile` | Set password from event registration email |
| GET | `/public/clubs` | Public club directory (ranked by members / events / registrations; `?limit=1..48`) |
| GET | `/public/clubs/{slug}` | Public club profile |
| GET | `/public/events/{slug}` | Public event |
| POST | `/public/events/{slug}/register` | Register + digital ticket |
| GET | `/public/tickets/{code}` | Digital ticket |
| GET | `/public/students/{slug}` | Public student profile |
| GET | `/public/certificates/{code}` | Verify certificate |
| GET | `/public/letters/{token}` | Faculty letter preview |
| POST | `/public/letters/{token}/decide` | `{ otp, action: approve\|reject }` |
| GET | `/public/attendance/{token}` | Attendance session |
| POST | `/public/attendance/{token}` | Geo + selfie attendance |

### Authenticated

| Method | Path | Description |
|--------|------|-------------|
| GET | `/auth/me` | Current user, clubs, roles, permissions |
| POST | `/auth/logout` | Revoke current token |
| POST | `/auth/logout-all` | Revoke all tokens (all devices) |
| POST | `/auth/switch-club` | `{ "club_id": 1 }` |
| GET | `/clubs` | Clubs for current user |
| GET | `/clubs/{id}` | Club detail |
| PATCH | `/clubs/{id}` | Update club |
| GET | `/clubs/{id}/dashboard` | Dashboard stats, series, funnel, activity |
| POST | `/clubs/{id}/media` | Upload logo, cover, or gallery (`multipart`, `kind`) |
| GET/POST | `/clubs/{id}/members` | List members; POST `/{member}` updates |
| GET/POST | `/clubs/{id}/invites` | Member invite links |
| GET/POST | `/clubs/{id}/events` | List / create events |
| GET/POST | `/events/{id}` | Event detail / update |
| POST | `/events/{id}/publish` | Publish (checklist required) |
| POST | `/events/{id}/unpublish` | Back to draft if no check-ins |
| POST | `/events/{id}/complete` | Mark completed |
| POST | `/events/{id}/cancel` | Cancel and notify registrants |
| GET | `/events/{id}/analytics` | Event funnel, series, tickets, colleges |
| POST/DELETE | `/events/{id}/staff` | Assign / remove staff (`/{staff}`) |
| GET/POST | `/events/{id}/people` | Speakers and guests; POST `/{person}` updates |
| GET/POST | `/events/{id}/prizes` | Prize categories; POST `/{prize}/winners` assigns |
| GET | `/events/{id}/prizes/export` | Winners CSV |
| GET/POST | `/events/{id}/invites` | Event registration / volunteer invite links |
| GET | `/events/{id}/registrations` | Participants (`?status=&q=&page=`) |
| POST | `/events/{id}/registrations/bulk` | `{ action: approve\|reject, ids }` |
| POST | `/events/{id}/registrations/{id}/approve` | Approve pending |
| POST | `/events/{id}/registrations/{id}/cancel` | Cancel + promote waitlist |
| POST | `/events/{id}/check-in` | `{ ticket_code }` QR check-in |
| GET | `/events/{id}/attendance` | Attendance records |
| GET/POST | `/events/{id}/certificates` | List issued / bulk issue (`template_id` optional) |
| GET/POST | `/clubs/{id}/templates` | Email, letter, certificate templates |
| GET/POST | `/clubs/{id}/campaigns` | Marketing email (`send: true` to queue) |
| GET/POST | `/clubs/{id}/letters` | Permission letters; PATCH `/{letter}` updates draft/sent/expired/rejected (voids open OTPs); POST `/{letter}/send` emails OTP |
| GET | `/clubs/{id}/documents` | Document vault list (`?folder=all\|unfiled\|{id}&trash=1&q=&year=&event_id=&type=pdf\|image\|office&tag=&page=`); `meta` carries folders, counts, years, tags, events, usage, limits, abilities. Any active member |
| POST | `/clubs/{id}/documents` | Multipart upload: `file` + optional `title, folder_id, event_id, academic_year (2026-27), document_date, tags[], visibility (members\|admins), page_count`. Any active member |
| PATCH/DELETE | `/clubs/{id}/documents/{doc}` | Edit details / move to trash — uploader or `documents.manage` |
| POST | `/clubs/{id}/documents/{doc}/restore` | Restore from trash — uploader or `documents.manage` |
| DELETE | `/clubs/{id}/documents/{doc}/purge` | Delete forever (must be in trash) — `documents.manage` |
| GET | `/clubs/{id}/documents/{doc}/link` | Short-lived signed `view_path` / `download_path` (relative to `/api/v1`) |
| GET | `/documents/{doc}/file?expires=&signature=` | Streams the private file (signed URL only, no Bearer) |
| POST/PATCH/DELETE | `/clubs/{id}/document-folders[/{folder}]` | Folders — `documents.manage`; deleting moves files to Unfiled |
| POST | `/events` · `/events/{id}` (create/update) | Online fields: `location_type (in_person\|online\|hybrid)`, `online_url`, `recording_url`, `recording_public`. `online_url` is only returned to organisers |
| POST | `/public/tickets/{code}/join` | Online/hybrid: returns `{ url, platform, first_join }` inside the join window (15 min before start → 30 min after end) and marks attendance (`source: online_join`). 409 + `code` (`NOT_OPEN`, `NO_LINK`, `ENDED`, `CANCELLED`, `NOT_CONFIRMED`) otherwise |
| GET | `/public/online-events` | Hub: `live`, `upcoming`, `recordings` (public), `mine` (with Bearer) — cards carry `my_ticket_code` when the signed-in user is registered |
| GET | `/me/profile` | Student profile + badges |
| POST | `/me/profile` | Update student profile |

## Register club (example)

```http
POST /api/v1/auth/register-club
Content-Type: application/json
X-Client: ios
X-Device-Name: iPhone 15

{
  "invite_code": "campus-early",
  "name": "Asha Patel",
  "email": "asha@club.edu",
  "password": "password123",
  "password_confirmation": "password123",
  "club_name": "Robotics Club",
  "college_name": "Example Institute",
  "client": "ios",
  "device_name": "iPhone 15"
}
```

## Flutter integration sketch

```dart
final response = await dio.post(
  '$baseUrl/auth/login',
  data: {
    'email': email,
    'password': password,
    'client': Platform.isIOS ? 'ios' : 'android',
    'device_name': deviceName,
  },
  options: Options(headers: {
    'Accept': 'application/json',
    'X-Client': Platform.isIOS ? 'ios' : 'android',
    'X-App-Version': appVersion,
  }),
);

final token = response.data['data']['token'];
// Persist securely (flutter_secure_storage), send on every request:
// Authorization: Bearer $token
// X-Club-Id: $activeClubId
```

Do **not** rely on cookies or Sanctum SPA CSRF for the mobile app — Bearer tokens only.

## CORS

CORS applies to browsers only. Configure `CORS_ALLOWED_ORIGINS` / `FRONTEND_URL` for Next.js. Flutter native HTTP clients ignore CORS.
