<?php

namespace Database\Seeders;

use App\Models\InviteLink;
use Illuminate\Database\Seeder;

class InviteLinkSeeder extends Seeder
{
    public function run(): void
    {
        $code = trim((string) env('PLATFORM_INVITE_CODE', 'campus-early'));
        if ($code === '') {
            $code = 'campus-early';
        }

        $url = rtrim((string) env('FRONTEND_URL', 'https://campus.skillcrunch.in'), '/')
            .'/onboard?invite='.rawurlencode($code);

        $meta = [
            'note' => 'Default invite-only onboarding link for clubs',
            'url' => $url,
        ];

        $invite = InviteLink::query()->firstOrCreate(
            ['code' => $code],
            [
                'label' => 'SkillCrunch Campus Early Access',
                'type' => 'platform_club_onboarding',
                'max_uses' => null,
                'uses_count' => 0,
                'expires_at' => null,
                'is_active' => true,
                'meta' => $meta,
            ]
        );

        // Keep the platform invite usable without resetting uses_count.
        $invite->fill([
            'label' => 'SkillCrunch Campus Early Access',
            'type' => 'platform_club_onboarding',
            'is_active' => true,
            'expires_at' => null,
            'max_uses' => null,
            'meta' => $meta,
        ]);
        $invite->save();
    }
}
