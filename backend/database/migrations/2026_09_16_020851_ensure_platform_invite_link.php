<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Ensures the public early-access onboard invite exists in production.
 * post-deploy also runs InviteLinkSeeder; this covers DBs that never seeded.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('invite_links')) {
            return;
        }

        $code = trim((string) env('PLATFORM_INVITE_CODE', 'campus-early'));
        if ($code === '') {
            $code = 'campus-early';
        }

        $existing = DB::table('invite_links')->where('code', $code)->first();
        $frontend = rtrim((string) env('FRONTEND_URL', 'https://campus.skillcrunch.in'), '/');
        $meta = json_encode([
            'note' => 'Default invite-only onboarding link for clubs',
            'url' => $frontend.'/onboard?invite='.rawurlencode($code),
        ], JSON_UNESCAPED_SLASHES);

        if ($existing) {
            DB::table('invite_links')->where('id', $existing->id)->update([
                'label' => 'SkillCrunch Campus Early Access',
                'type' => 'platform_club_onboarding',
                'is_active' => true,
                'expires_at' => null,
                'max_uses' => null,
                'meta' => $meta,
                'updated_at' => now(),
            ]);

            return;
        }

        DB::table('invite_links')->insert([
            'code' => $code,
            'label' => 'SkillCrunch Campus Early Access',
            'type' => 'platform_club_onboarding',
            'club_id' => null,
            'max_uses' => null,
            'uses_count' => 0,
            'expires_at' => null,
            'is_active' => true,
            'created_by' => null,
            'meta' => $meta,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
        // Keep the platform invite; do not delete on rollback.
    }
};
