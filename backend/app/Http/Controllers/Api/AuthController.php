<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\RegisterClubRequest;
use App\Http\Resources\ClubResource;
use App\Http\Resources\UserResource;
use App\Mail\PasswordResetMail;
use App\Models\Club;
use App\Models\User;
use App\Services\ClientContext;
use App\Services\ClubOnboardingService;
use App\Services\MemberInviteService;
use App\Services\PasswordResetService;
use App\Support\ApiResponse;
use App\Support\ClubAccess;
use App\Support\TransactionalMail;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Spatie\Permission\PermissionRegistrar;

class AuthController extends Controller
{
    public function registerClub(
        RegisterClubRequest $request,
        ClubOnboardingService $onboarding
    ): JsonResponse {
        $result = $onboarding->registerWithInvite(
            $request->validated(),
            ClientContext::tokenName($request)
        );

        return ApiResponse::success(
            $this->formatSession($result),
            'Club registered successfully.',
            201,
            ['client' => ClientContext::fromRequest($request)]
        );
    }

    public function login(LoginRequest $request): JsonResponse
    {
        $credentials = $request->validated();

        $user = User::where('email', $credentials['email'])->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        if ($user->status !== 'active') {
            throw ValidationException::withMessages([
                'email' => ['Your account is not active.'],
            ]);
        }

        $resets = app(PasswordResetService::class);
        $session = $resets->sessionFor($user, ClientContext::tokenName($request), false);

        $loginType = $request->input('login_type') ?? $request->input('mode');
        if ($loginType === 'club') {
            if (! $session['club']) {
                throw ValidationException::withMessages([
                    'email' => ['This account is not associated with an active club workspace. Please use Student Login.'],
                ]);
            }
            if (! ClubAccess::hasWorkspace($user)) {
                throw ValidationException::withMessages([
                    'email' => ['This account is a club member without dashboard access. Use Student Login for tickets and memberships, or ask a club admin to grant Club OS access.'],
                ]);
            }
        }

        $user->forceFill(['last_login_at' => now()])->save();
        $session['token'] = $user->createToken(ClientContext::tokenName($request))->plainTextToken;

        return ApiResponse::success(
            $this->formatSession($session),
            'Logged in successfully.',
            200,
            ['client' => ClientContext::fromRequest($request)]
        );
    }

    public function forgotPassword(Request $request, PasswordResetService $resets): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255'],
        ]);

        $user = User::where('email', strtolower($data['email']))->first();
        if ($user && $user->status === 'active') {
            $token = $resets->createToken($user);
            TransactionalMail::send($user->email, new PasswordResetMail($user, $token));
        }

        return ApiResponse::success(
            null,
            'If an account exists for that email, we sent a password reset link.'
        );
    }

    public function resetPassword(Request $request, PasswordResetService $resets): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'token' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user = $resets->consume($data['email'], $data['token']);
        if ($user->status !== 'active') {
            throw ValidationException::withMessages([
                'email' => ['Your account is not active.'],
            ]);
        }

        $user->forceFill([
            'password' => $data['password'],
            'last_login_at' => now(),
        ])->save();

        $session = $resets->sessionFor($user, ClientContext::tokenName($request));

        return ApiResponse::success(
            $this->formatSession($session),
            'Password updated. You are now signed in.',
            200,
            ['client' => ClientContext::fromRequest($request)]
        );
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user();
        $session = app(PasswordResetService::class)->sessionFor($user, ClientContext::tokenName($request), false);

        $activeClubId = $request->header('X-Club-Id') ?: $session['active_club_id'];
        if ($activeClubId) {
            app(PermissionRegistrar::class)->setPermissionsTeamId((int) $activeClubId);
            $activeClub = $session['clubs']->firstWhere('id', (int) $activeClubId);
            $session['club'] = $activeClub;
            $session['active_club_id'] = (int) $activeClubId;
            $session['roles'] = $user->getRoleNames()->values();
            $session['permissions'] = $user->getAllPermissions()->pluck('name')->values();
        }

        return ApiResponse::success($this->formatSession($session));
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return ApiResponse::success(null, 'Logged out successfully.');
    }

    public function logoutAll(Request $request): JsonResponse
    {
        $request->user()->tokens()->delete();

        return ApiResponse::success(null, 'Logged out from all devices.');
    }

    public function switchClub(Request $request): JsonResponse
    {
        $data = $request->validate([
            'club_id' => ['required', 'integer', 'exists:clubs,id'],
        ]);

        $user = $request->user();
        $isMember = $user->clubs()
            ->where('clubs.id', $data['club_id'])
            ->wherePivot('membership_status', 'active')
            ->exists();

        if (! $isMember) {
            return ApiResponse::error('You are not a member of this club.', 403, null, 'CLUB_FORBIDDEN');
        }

        $club = Club::findOrFail($data['club_id']);
        app(PermissionRegistrar::class)->setPermissionsTeamId($club->id);

        return ApiResponse::success([
            'club' => (new ClubResource($club))->resolve(),
            'active_club_id' => $club->id,
            'roles' => $user->getRoleNames()->values(),
            'permissions' => $user->getAllPermissions()->pluck('name')->values(),
        ], 'Active club switched.');
    }

    public function joinClub(Request $request, MemberInviteService $invites): JsonResponse
    {
        $data = $request->validate([
            'invite_code' => ['required', 'string', 'max:64'],
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:255'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'phone' => ['nullable', 'string', 'max:30'],
        ]);

        $result = $invites->joinWithInvite($data, ClientContext::tokenName($request));

        return ApiResponse::success(
            $this->formatSession($result),
            'Joined club successfully.',
            201,
            ['client' => ClientContext::fromRequest($request)]
        );
    }

    public function acceptInvite(Request $request, MemberInviteService $invites): JsonResponse
    {
        $data = $request->validate([
            'invite_code' => ['required', 'string', 'max:64'],
        ]);

        $club = $invites->acceptAsExistingUser($request->user(), $data['invite_code']);
        $user = $request->user()->fresh();
        $session = app(PasswordResetService::class)->sessionFor($user, ClientContext::tokenName($request), false);
        app(PermissionRegistrar::class)->setPermissionsTeamId($club->id);
        $session['club'] = $club->fresh();
        $session['active_club_id'] = $club->id;
        $session['roles'] = $user->getRoleNames()->values();
        $session['permissions'] = $user->getAllPermissions()->pluck('name')->values();

        return ApiResponse::success($this->formatSession($session), 'Invite accepted.');
    }

    private function formatSession(array $payload): array
    {
        return [
            'token' => $payload['token'] ?? null,
            'token_type' => $payload['token_type'] ?? 'Bearer',
            'user' => (new UserResource($payload['user']))->resolve(),
            'club' => isset($payload['club']) && $payload['club']
                ? (new ClubResource($payload['club']))->resolve()
                : null,
            'clubs' => ClubResource::collection($payload['clubs'] ?? collect())->resolve(),
            'active_club_id' => $payload['active_club_id'] ?? null,
            'roles' => $payload['roles'] ?? [],
            'permissions' => $payload['permissions'] ?? [],
        ];
    }
}
