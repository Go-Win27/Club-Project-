<?php

namespace Database\Seeders;

use App\Enums\Permission as PermissionEnum;
use App\Enums\PlatformRole;
use App\Support\ClubAccess;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RolePermissionSeeder extends Seeder
{
    public function run(): void
    {
        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        foreach (PermissionEnum::cases() as $permission) {
            Permission::findOrCreate($permission->value, 'web');
        }

        $all = array_map(fn (PermissionEnum $p) => $p->value, PermissionEnum::cases());

        $owner = ClubAccess::ownerPermissions();
        $admin = ClubAccess::adminPermissions();

        $rolePermissions = [
            PlatformRole::PlatformAdmin->value => $all,
            PlatformRole::ClubOwner->value => $owner,
            PlatformRole::ClubAdmin->value => $admin,
            PlatformRole::ClubMember->value => [],
            PlatformRole::Student->value => [
                PermissionEnum::EventsView->value,
            ],
        ];

        foreach ($rolePermissions as $roleName => $permissions) {
            $role = Role::findOrCreate($roleName, 'web');
            $role->syncPermissions($permissions);
        }
    }
}
