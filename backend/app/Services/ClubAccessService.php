<?php

namespace App\Services;

use App\Enums\PlatformRole;
use App\Models\Club;
use App\Models\User;
use App\Support\ClubAccess;
use Spatie\Permission\PermissionRegistrar;

class ClubAccessService
{
    public function grant(User $user, Club $club, string $role, ?array $permissions = null): void
    {
        app(PermissionRegistrar::class)->setPermissionsTeamId($club->id);

        if ($user->hasRole(PlatformRole::ClubOwner->value)) {
            return;
        }

        $allowedRoles = [
            PlatformRole::ClubAdmin->value,
            PlatformRole::ClubMember->value,
        ];
        if (! in_array($role, $allowedRoles, true)) {
            $role = PlatformRole::ClubMember->value;
        }

        if ($role === PlatformRole::ClubAdmin->value && $permissions === null) {
            $user->syncRoles([PlatformRole::ClubAdmin->value]);
            $user->syncPermissions([]);

            return;
        }

        $selected = ClubAccess::expand($permissions ?? []);

        if ($this->sameSet($selected, ClubAccess::adminPermissions())) {
            $user->syncRoles([PlatformRole::ClubAdmin->value]);
            $user->syncPermissions([]);

            return;
        }

        $user->syncRoles([PlatformRole::ClubMember->value]);
        $user->syncPermissions($selected);
    }

    private function sameSet(array $left, array $right): bool
    {
        sort($left);
        sort($right);

        return $left === $right;
    }
}
