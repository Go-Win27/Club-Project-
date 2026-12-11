<?php

namespace Database\Seeders;

use App\Models\Club;
use App\Services\DefaultTemplateService;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            RolePermissionSeeder::class,
            InviteLinkSeeder::class,
        ]);

        $templates = app(DefaultTemplateService::class);
        Club::query()->each(fn (Club $club) => $templates->seedForClub($club));
    }
}
