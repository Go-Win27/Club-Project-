<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Enums\PlatformRole;
use App\Http\Controllers\Api\Concerns\AuthorizesClubAccess;
use App\Http\Controllers\Controller;
use App\Http\Resources\ClubMemberResource;
use App\Mail\MemberAddedMail;
use App\Models\Club;
use App\Models\ClubMember;
use App\Models\InviteLink;
use App\Models\User;
use App\Services\ClubAccessService;
use App\Services\MediaService;
use App\Services\MemberInviteService;
use App\Services\PasswordResetService;
use App\Support\ApiResponse;
use App\Support\ClubAccess;
use App\Support\TransactionalMail;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Spatie\Permission\PermissionRegistrar;

class ClubMemberController extends Controller
{
    use AuthorizesClubAccess;

    public function index(Request $request, Club $club): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::ClubsView->value)) {
            return $denied;
        }

        $members = $club->memberships()
            ->with('user')
            ->where('membership_status', '!=', 'removed')
            ->orderBy('display_order')
            ->orderBy('id')
            ->get();

        return ApiResponse::success(ClubMemberResource::collection($members)->resolve());
    }

    public function catalog(Request $request, Club $club): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::ClubsManageMembers->value)) {
            return $denied;
        }

        return ApiResponse::success(ClubAccess::catalog());
    }

    public function store(
        Request $request,
        Club $club,
        MemberInviteService $invites,
        PasswordResetService $resets
    ): JsonResponse {
        if ($denied = $this->authorizeClub($request, $club, Permission::ClubsManageMembers->value)) {
            return $denied;
        }

        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:255'],
            'role' => ['required', 'in:club_admin,club_member'],
            'title' => ['nullable', 'string', 'max:120'],
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string'],
        ]);

        $email = strtolower($data['email']);
        $user = User::where('email', $email)->first();
        $needsPassword = false;

        if ($user) {
            app(PermissionRegistrar::class)->setPermissionsTeamId($club->id);
            if ($user->hasRole(PlatformRole::ClubOwner->value)
                && $user->clubs()->where('clubs.id', $club->id)->wherePivot('membership_status', 'active')->exists()) {
                return ApiResponse::error('The club owner already has access. Change other members instead.', 422, null, 'OWNER_LOCKED');
            }

            $existing = ClubMember::query()
                ->where('club_id', $club->id)
                ->where('user_id', $user->id)
                ->first();

            if ($existing && $existing->membership_status === 'active') {
                return ApiResponse::error(
                    'This person is already an active member of this club.',
                    422,
                    ['email' => ['This person is already an active member of this club.']],
                    'ALREADY_MEMBER'
                );
            }
        } else {
            $user = User::create([
                'name' => $data['name'],
                'email' => $email,
                'password' => Str::password(16),
                'college_name' => $club->college_name,
                'status' => 'active',
            ]);
            $needsPassword = true;
        }

        $member = $invites->attachMember($club, $user, $data['role'], [
            'title' => $data['title'] ?? null,
            'permissions' => $request->exists('permissions') ? ($data['permissions'] ?? []) : null,
        ]);

        $token = null;
        if ($needsPassword || blank($user->last_login_at)) {
            $token = $resets->createToken($user);
        }

        TransactionalMail::send($user->email, new MemberAddedMail(
            $user,
            $club,
            $data['role'],
            $token,
            ClubAccess::hasWorkspaceOnClub($user, $club->id)
        ));

        return ApiResponse::success(
            (new ClubMemberResource($member->fresh('user')))->resolve(),
            $needsPassword
                ? 'Member added. We emailed them a link to set a password and sign in.'
                : 'Member added. We emailed them so they can sign in with the campus login.',
            201
        );
    }

    public function update(Request $request, Club $club, ClubMember $member, MediaService $media): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::ClubsManageMembers->value)) {
            return $denied;
        }

        abort_unless($member->club_id === $club->id, 404);

        $data = $request->validate([
            'title' => ['nullable', 'string', 'max:120'],
            'bio' => ['nullable', 'string', 'max:500'],
            'is_public' => ['sometimes', 'boolean'],
            'display_order' => ['sometimes', 'integer', 'min:0'],
            'role' => ['sometimes', 'in:club_admin,club_member'],
            'permissions' => ['nullable', 'array'],
            'permissions.*' => ['string'],
            'avatar' => ['nullable', 'file', 'image', 'max:3072'],
        ]);

        if ($request->hasFile('avatar')) {
            $media->delete($member->avatar_path);
            $data['avatar_path'] = $media->storeImage($request->file('avatar'), 'clubs/'.$club->id.'/members');
        }

        $role = $data['role'] ?? null;
        unset($data['avatar'], $data['role'], $data['permissions']);
        $member->update($data);

        if ($role || $request->exists('permissions')) {
            app(ClubAccessService::class)->grant(
                $member->user,
                $club,
                $role ?: PlatformRole::ClubMember->value,
                $request->exists('permissions') ? ($request->input('permissions') ?? []) : null
            );
        }

        return ApiResponse::success(
            (new ClubMemberResource($member->fresh('user')))->resolve(),
            'Member updated.'
        );
    }

    public function destroy(Request $request, Club $club, ClubMember $member): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::ClubsManageMembers->value)) {
            return $denied;
        }

        abort_unless($member->club_id === $club->id, 404);
        abort_if($member->user_id === $club->created_by, 422, 'Cannot remove the club owner.');

        $member->update(['membership_status' => 'removed']);

        return ApiResponse::success(null, 'Member removed.');
    }

    public function approve(Request $request, Club $club, ClubMember $member): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::ClubsManageMembers->value)) {
            return $denied;
        }

        abort_unless($member->club_id === $club->id, 404);

        $member->update([
            'membership_status' => 'active',
            'joined_at' => now(),
        ]);

        app(ClubAccessService::class)->grant($member->user, $club, PlatformRole::ClubMember->value, []);

        return ApiResponse::success(
            (new ClubMemberResource($member->fresh('user')))->resolve(),
            'Member request approved.'
        );
    }

    public function reject(Request $request, Club $club, ClubMember $member): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::ClubsManageMembers->value)) {
            return $denied;
        }

        abort_unless($member->club_id === $club->id, 404);

        $member->update(['membership_status' => 'removed']);

        return ApiResponse::success(null, 'Member request rejected.');
    }

    public function invite(Request $request, Club $club, MemberInviteService $invites): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, [
            Permission::MembersInvite->value,
            Permission::ClubsManageMembers->value,
        ])) {
            return $denied;
        }

        $data = $request->validate([
            'role' => ['nullable', 'in:club_admin,club_member'],
            'label' => ['nullable', 'string', 'max:120'],
            'max_uses' => ['nullable', 'integer', 'min:1'],
            'emails' => ['nullable', 'array', 'max:50'],
            'emails.*' => ['email', 'max:255'],
        ]);

        $invite = $invites->createInvite($club, $request->user(), $data);
        $sent = $invites->emailInvite($invite, $data['emails'] ?? []);
        $payload = $this->inviteRow($invite, $invites);
        $payload['emails_sent'] = $sent;

        $message = $sent > 0
            ? 'Invite created. We emailed '.$sent.' '.($sent === 1 ? 'person.' : 'people.')
            : 'Invite created.';

        return ApiResponse::success($payload, $message, 201);
    }

    public function invites(Request $request, Club $club, MemberInviteService $invites): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, [
            Permission::MembersInvite->value,
            Permission::ClubsManageMembers->value,
        ])) {
            return $denied;
        }

        $rows = $club->inviteLinks()
            ->where('type', 'club_member')
            ->latest()
            ->get()
            ->map(fn ($invite) => $this->inviteRow($invite, $invites));

        return ApiResponse::success($rows);
    }

    public function revokeInvite(Request $request, Club $club, InviteLink $invite, MemberInviteService $invites): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, [
            Permission::MembersInvite->value,
            Permission::ClubsManageMembers->value,
        ])) {
            return $denied;
        }

        abort_unless($invite->club_id === $club->id && $invite->type === 'club_member', 404);

        return ApiResponse::success(
            $this->inviteRow($invites->revoke($invite), $invites),
            'Invite deactivated.'
        );
    }

    /**
     * @return array<string, mixed>
     */
    private function inviteRow(InviteLink $invite, MemberInviteService $invites): array
    {
        return [
            'id' => $invite->id,
            'code' => $invite->code,
            'url' => $invites->inviteUrl($invite),
            'label' => $invite->label,
            'role' => $invite->meta['role'] ?? PlatformRole::ClubMember->value,
            'uses_count' => $invite->uses_count,
            'max_uses' => $invite->max_uses,
            'is_active' => $invite->is_active,
            'expires_at' => optional($invite->expires_at)?->toIso8601String(),
        ];
    }
}
