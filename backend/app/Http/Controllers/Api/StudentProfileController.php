<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ClubResource;
use App\Http\Resources\UserResource;
use App\Models\ClubMember;
use App\Models\Registration;
use App\Models\User;
use App\Models\UserCredential;
use App\Services\ClientContext;
use App\Services\MediaService;
use App\Services\PasswordResetService;
use App\Support\ApiResponse;
use App\Support\ClubAccess;
use App\Support\FrontendUrl;
use App\Support\MediaUrl;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Spatie\Permission\PermissionRegistrar;

class StudentProfileController extends Controller
{
    public function me(Request $request): JsonResponse
    {
        return ApiResponse::success($this->profilePayload($request->user()));
    }

    public function update(Request $request, MediaService $media): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'bio' => ['nullable', 'string', 'max:800'],
            'phone' => ['nullable', 'string', 'max:30'],
            'college_name' => ['nullable', 'string', 'max:160'],
            'is_profile_public' => ['sometimes', 'boolean'],
            'socials' => ['sometimes', 'array'],
            'avatar' => ['nullable', 'file', 'image', 'max:3072'],
        ]);

        $user = $request->user();
        if ($request->hasFile('avatar')) {
            $media->delete($user->avatar_path);
            $data['avatar_path'] = $media->storeImage($request->file('avatar'), 'users/avatars');
        }
        unset($data['avatar']);
        $user->update($data);

        return ApiResponse::success($this->profilePayload($user->fresh()), 'Profile updated.');
    }

    public function storeCredential(Request $request, MediaService $media): JsonResponse
    {
        $user = $request->user();
        $this->saveCredential($request, $media, $user);

        return ApiResponse::success($this->profilePayload($user->fresh()), 'Certificate added.');
    }

    public function updateCredential(Request $request, UserCredential $credential, MediaService $media): JsonResponse
    {
        $user = $request->user();
        abort_unless($credential->user_id === $user->id, 404);
        $this->saveCredential($request, $media, $user, $credential);

        return ApiResponse::success($this->profilePayload($user->fresh()), 'Certificate updated.');
    }

    public function destroyCredential(Request $request, UserCredential $credential, MediaService $media): JsonResponse
    {
        $user = $request->user();
        abort_unless($credential->user_id === $user->id, 404);
        $media->delete($credential->file_path);
        $credential->delete();

        return ApiResponse::success($this->profilePayload($user->fresh()), 'Certificate removed.');
    }

    public function claim(Request $request, PasswordResetService $resets): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'token' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user = $resets->consume($data['email'], $data['token']);
        $user->forceFill([
            'password' => $data['password'],
            'status' => 'active',
            'last_login_at' => now(),
        ])->save();

        $session = $resets->sessionFor($user, ClientContext::tokenName($request));

        return ApiResponse::success([
            'token' => $session['token'],
            'token_type' => $session['token_type'],
            'user' => (new UserResource($session['user']))->resolve(),
            'club' => $session['club'] ? (new ClubResource($session['club']))->resolve() : null,
            'clubs' => ClubResource::collection($session['clubs'])->resolve(),
            'active_club_id' => $session['active_club_id'],
            'roles' => $session['roles'],
            'permissions' => $session['permissions'],
        ], 'Password set. You can now manage your profile.');
    }

    public function show(string $slug): JsonResponse
    {
        $user = User::where('slug', $slug)->where('is_profile_public', true)->first();
        if (! $user) {
            return ApiResponse::error('Profile not found.', 404, null, 'NOT_FOUND');
        }

        return ApiResponse::success($this->publicPayload($user));
    }

    private function profilePayload(User $user): array
    {
        $registrations = Registration::query()
            ->where('user_id', $user->id)
            ->with(['event.club', 'ticketType', 'certificate'])
            ->latest()
            ->get()
            ->map(fn (Registration $r) => [
                'id' => $r->id,
                'event_id' => $r->event_id,
                'event_title' => $r->event?->title,
                'event_slug' => $r->event?->slug,
                'event_cover_url' => MediaUrl::make($r->event?->cover_path),
                'starts_at' => optional($r->event?->starts_at)?->toIso8601String(),
                'venue' => $r->event?->venueLabel(),
                'club_name' => $r->event?->club?->name,
                'club_slug' => $r->event?->club?->slug,
                'ticket_type_name' => $r->ticketType?->name,
                'status' => $r->status,
                'ticket_code' => $r->ticket_code,
                'checked_in_at' => optional($r->checked_in_at)?->toIso8601String(),
                'certificate' => $r->certificate ? [
                    'serial' => $r->certificate->serial,
                    'verify_url' => FrontendUrl::verify($r->certificate->verify_code),
                ] : null,
            ]);

        $memberships = ClubMember::query()
            ->where('user_id', $user->id)
            ->where('membership_status', '!=', 'removed')
            ->with('club')
            ->latest()
            ->get()
            ->map(function (ClubMember $m) use ($user) {
                $roles = [];
                $workspace = false;
                if ($m->club_id) {
                    app(PermissionRegistrar::class)->setPermissionsTeamId($m->club_id);
                    $roles = $user->getRoleNames()->values()->all();
                    $workspace = ClubAccess::hasWorkspaceOnClub($user, (int) $m->club_id);
                }

                return [
                    'id' => $m->id,
                    'club_id' => $m->club_id,
                    'club_name' => $m->club?->name,
                    'club_slug' => $m->club?->slug,
                    'club_logo_url' => MediaUrl::make($m->club?->logo_path),
                    'membership_status' => $m->membership_status,
                    'title' => $m->title,
                    'role' => ClubAccess::presetId($roles, $user->getAllPermissions()->pluck('name')->all()),
                    'workspace_access' => $workspace,
                    'joined_at' => optional($m->joined_at)?->toIso8601String(),
                ];
            });

        return [
            'user' => (new UserResource($user))->resolve(),
            'public_url' => $user->slug ? FrontendUrl::student($user->slug) : null,
            'badges' => $this->badges($user),
            'certificates' => $this->certificates($user, false),
            'registrations' => $registrations,
            'memberships' => $memberships,
        ];
    }

    private function publicPayload(User $user): array
    {
        return [
            'name' => $user->name,
            'slug' => $user->slug,
            'bio' => $user->bio,
            'college_name' => $user->college_name,
            'avatar_url' => MediaUrl::make($user->avatar_path),
            'socials' => $user->socials ?? (object) [],
            'verified' => true,
            'badges' => $this->badges($user),
            'certificates' => $this->certificates($user, true),
            'clubs' => ClubMember::query()
                ->where('user_id', $user->id)
                ->where('membership_status', 'active')
                ->where('is_public', true)
                ->with('club')
                ->get()
                ->map(fn (ClubMember $m) => [
                    'club_name' => $m->club?->name,
                    'club_slug' => $m->club?->slug,
                    'club_logo_url' => MediaUrl::make($m->club?->logo_path),
                    'title' => $m->title,
                    'joined_at' => optional($m->joined_at)?->toIso8601String(),
                ])
                ->all(),
        ];
    }

    private function badges(User $user): array
    {
        return Registration::query()
            ->where('user_id', $user->id)
            ->where('status', 'confirmed')
            ->with(['event.club', 'certificate'])
            ->latest()
            ->get()
            ->map(fn (Registration $r) => [
                'event_name' => $r->event?->title,
                'event_slug' => $r->event?->slug,
                'event_cover_url' => MediaUrl::make($r->event?->cover_path),
                'club_name' => $r->event?->club?->name,
                'club_slug' => $r->event?->club?->slug,
                'club_logo_url' => MediaUrl::make($r->event?->club?->logo_path),
                'date' => optional($r->event?->starts_at)?->toIso8601String(),
                'checked_in' => (bool) $r->checked_in_at,
                'certificate' => $r->certificate ? [
                    'serial' => $r->certificate->serial,
                    'verify_url' => FrontendUrl::verify($r->certificate->verify_code),
                    'pdf_url' => MediaUrl::make($r->certificate->pdf_path),
                ] : null,
            ])
            ->all();
    }

    private function saveCredential(Request $request, MediaService $media, User $user, ?UserCredential $credential = null): UserCredential
    {
        $data = $request->validate([
            'title' => [$credential ? 'sometimes' : 'required', 'string', 'max:160'],
            'issuer' => ['nullable', 'string', 'max:160'],
            'issued_on' => ['nullable', 'date'],
            'credential_url' => ['nullable', 'url', 'max:2048'],
            'file' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png,webp', 'max:8192'],
            'is_public' => ['sometimes', 'boolean'],
        ]);

        $url = array_key_exists('credential_url', $data)
            ? trim((string) $data['credential_url'])
            : $credential?->credential_url;
        $hasFile = $request->hasFile('file') || filled($credential?->file_path);
        if (blank($url) && ! $hasFile) {
            throw ValidationException::withMessages([
                'file' => 'Add a certificate link or upload a PDF or image.',
            ]);
        }

        if ($request->hasFile('file')) {
            $file = $request->file('file');
            $media->delete($credential?->file_path);
            $data['file_path'] = $media->storeFile($file, 'users/'.$user->id.'/credentials');
            $data['file_mime'] = $file->getMimeType() ?: $file->getClientMimeType();
        }

        unset($data['file']);
        if ($request->exists('is_public')) {
            $data['is_public'] = $request->boolean('is_public');
        } elseif (! $credential) {
            $data['is_public'] = true;
        }

        if (array_key_exists('credential_url', $data) && $data['credential_url'] === '') {
            $data['credential_url'] = null;
        }

        if ($credential) {
            $credential->update($data);

            return $credential->fresh();
        }

        $data['user_id'] = $user->id;

        return UserCredential::query()->create($data);
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function certificates(User $user, bool $publicOnly): array
    {
        $platform = Registration::query()
            ->where('user_id', $user->id)
            ->whereHas('certificate')
            ->with(['certificate', 'event.club'])
            ->latest()
            ->get()
            ->map(function (Registration $r) {
                $cert = $r->certificate;
                if (! $cert) {
                    return null;
                }

                return [
                    'id' => 'platform-'.$cert->id,
                    'source' => 'platform',
                    'title' => $r->event?->title ?: 'Campus certificate',
                    'issuer' => $r->event?->club?->name ?: 'SkillCrunch Campus',
                    'issued_at' => optional($cert->issued_at)?->toIso8601String(),
                    'verified' => true,
                    'verify_url' => FrontendUrl::verify($cert->verify_code),
                    'file_url' => MediaUrl::make($cert->pdf_path),
                    'file_kind' => 'pdf',
                    'serial' => $cert->serial,
                    'event_slug' => $r->event?->slug,
                    'club_name' => $r->event?->club?->name,
                    'club_slug' => $r->event?->club?->slug,
                    'club_logo_url' => MediaUrl::make($r->event?->club?->logo_path),
                    'is_public' => true,
                ];
            })
            ->filter();

        $external = UserCredential::query()
            ->where('user_id', $user->id)
            ->when($publicOnly, fn ($q) => $q->where('is_public', true))
            ->latest()
            ->get()
            ->map(fn (UserCredential $c) => [
                'id' => 'external-'.$c->id,
                'source' => 'external',
                'title' => $c->title,
                'issuer' => $c->issuer,
                'issued_at' => optional($c->issued_on)?->toIso8601String(),
                'verified' => false,
                'verify_url' => $c->credential_url,
                'file_url' => MediaUrl::make($c->file_path),
                'file_kind' => str_starts_with((string) $c->file_mime, 'image/') ? 'image' : ($c->file_path ? 'pdf' : null),
                'serial' => null,
                'event_slug' => null,
                'club_name' => null,
                'club_slug' => null,
                'club_logo_url' => null,
                'is_public' => $c->is_public,
                'credential_id' => $c->id,
            ]);

        return $platform
            ->concat($external)
            ->sortByDesc(fn (array $row) => $row['issued_at'] ?? $row['id'])
            ->values()
            ->all();
    }
}
