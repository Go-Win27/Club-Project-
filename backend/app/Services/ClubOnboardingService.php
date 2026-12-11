<?php

namespace App\Services;

use App\Enums\PlatformRole;
use App\Models\Club;
use App\Models\ClubMember;
use App\Models\InviteLink;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Spatie\Permission\PermissionRegistrar;

class ClubOnboardingService
{
    public function registerWithInvite(array $data, string $tokenName = 'web:unknown'): array
    {
        $invite = InviteLink::query()
            ->where('code', $data['invite_code'])
            ->where('type', 'platform_club_onboarding')
            ->first();

        if (! $invite || ! $invite->isValid()) {
            throw ValidationException::withMessages([
                'invite_code' => ['This invite link is invalid or has expired.'],
            ]);
        }

        return DB::transaction(function () use ($data, $invite, $tokenName) {
            $user = User::create([
                'name' => $data['name'],
                'email' => $data['email'],
                'password' => $data['password'],
                'phone' => $data['phone'] ?? null,
                'college_name' => $data['college_name'] ?? null,
                'status' => 'active',
            ]);

            $club = Club::create([
                'name' => $data['club_name'],
                'college_name' => $data['college_name'] ?? null,
                'description' => $data['description'] ?? null,
                'contact_email' => $data['email'],
                'status' => 'active',
                'created_by' => $user->id,
            ]);

            ClubMember::create([
                'club_id' => $club->id,
                'user_id' => $user->id,
                'membership_status' => 'active',
                'joined_at' => now(),
            ]);

            app(PermissionRegistrar::class)->setPermissionsTeamId($club->id);
            $user->assignRole(PlatformRole::ClubOwner->value);

            app(DefaultTemplateService::class)->seedForClub($club, $user);

            $invite->markUsed();

            app(PartnershipRequestService::class)->markOnboardedFromInvite($invite);

            $token = $user->createToken($tokenName)->plainTextToken;

            return [
                'user' => $user->fresh(),
                'club' => $club->fresh(),
                'clubs' => [$club->fresh()],
                'active_club_id' => $club->id,
                'token' => $token,
                'token_type' => 'Bearer',
                'roles' => $user->getRoleNames()->values(),
                'permissions' => $user->getAllPermissions()->pluck('name')->values(),
            ];
        });
    }
}
