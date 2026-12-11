<?php

namespace Tests\Feature;

use App\Enums\PlatformRole;
use App\Mail\GenericHtmlMail;
use App\Models\Club;
use App\Models\ClubMember;
use App\Models\User;
use App\Services\DefaultTemplateService;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Mail;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class EmailLibraryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_listing_templates_seeds_editable_email_library(): void
    {
        [$owner, $club] = $this->makeClubOwner();
        $token = $owner->createToken('web:test')->plainTextToken;

        $res = $this->asBearer($token, $club->id)
            ->getJson("/api/v1/clubs/{$club->id}/templates?type=email")
            ->assertOk();

        $names = collect($res->json('data'))->pluck('name');
        $this->assertTrue($names->contains('Event announcement'));
        $this->assertTrue($names->contains('Last call to register'));
        $this->assertTrue($names->contains('Member welcome'));
        $this->assertTrue($names->contains('Volunteer briefing'));
        $this->assertGreaterThanOrEqual(12, $names->count());

        $welcome = collect($res->json('data'))->firstWhere('name', 'Member welcome');
        $this->assertNotEmpty($welcome['theme']);
        $this->assertSame('#3d4fb2', $welcome['theme']['accent']);
        $this->assertStringContainsString('{{club_name}}', $welcome['body_html']);
    }

    public function test_owner_can_update_and_reset_a_default_email_template(): void
    {
        [$owner, $club] = $this->makeClubOwner();
        $token = $owner->createToken('web:test')->plainTextToken;

        app(DefaultTemplateService::class)->seedForClub($club, $owner);
        $template = $club->templates()->where('key', 'email.event_announcement')->firstOrFail();

        $this->asBearer($token, $club->id)
            ->patchJson("/api/v1/clubs/{$club->id}/templates/{$template->id}", [
                'subject' => 'Custom subject for {{event_name}}',
                'theme' => [
                    'accent' => '#0f766e',
                    'heading' => 'A custom heading',
                    'intro' => 'Hi {{participant_name}}',
                    'body' => 'Custom body copy.',
                    'cta_label' => 'Open',
                    'cta_url' => '{{event_url}}',
                    'show_details' => false,
                ],
            ])
            ->assertOk()
            ->assertJsonPath('data.subject', 'Custom subject for {{event_name}}')
            ->assertJsonPath('data.theme.accent', '#0f766e')
            ->assertJsonPath('data.theme.heading', 'A custom heading');

        $this->asBearer($token, $club->id)
            ->postJson("/api/v1/clubs/{$club->id}/templates/{$template->id}/reset")
            ->assertOk()
            ->assertJsonPath('data.key', 'email.event_announcement')
            ->assertJsonPath('data.theme.heading', '{{event_name}}');
    }

    public function test_owner_can_create_a_custom_email_from_theme_only(): void
    {
        [$owner, $club] = $this->makeClubOwner();
        $token = $owner->createToken('web:test')->plainTextToken;

        $this->asBearer($token, $club->id)
            ->postJson("/api/v1/clubs/{$club->id}/templates", [
                'type' => 'email',
                'name' => 'Weekly note',
                'subject' => 'Notes from {{club_name}}',
                'theme' => [
                    'accent' => '#be123c',
                    'heading' => 'This week at {{club_name}}',
                    'intro' => 'Hi {{participant_name}},',
                    'body' => 'Here is what is coming up.',
                    'cta_label' => 'Club page',
                    'cta_url' => '{{club_url}}',
                    'show_details' => false,
                    'group' => 'Custom',
                ],
            ])
            ->assertCreated()
            ->assertJsonPath('data.name', 'Weekly note')
            ->assertJsonPath('data.theme.accent', '#be123c');

        $this->assertDatabaseHas('templates', [
            'club_id' => $club->id,
            'name' => 'Weekly note',
            'type' => 'email',
        ]);
    }

    public function test_owner_can_send_a_demo_email_to_any_address(): void
    {
        [$owner, $club] = $this->makeClubOwner();
        $token = $owner->createToken('web:test')->plainTextToken;

        app(DefaultTemplateService::class)->seedForClub($club, $owner);
        $template = $club->templates()->where('key', 'email.registration_confirmed')->firstOrFail();

        Mail::fake();

        $this->asBearer($token, $club->id)
            ->postJson("/api/v1/clubs/{$club->id}/campaigns/demo", [
                'to_email' => 'demo@college.edu',
                'template_id' => $template->id,
            ])
            ->assertCreated()
            ->assertJsonPath('data.status', 'sent')
            ->assertJsonPath('data.stats.demo', true)
            ->assertJsonPath('data.stats.sent', 1);

        Mail::assertSent(GenericHtmlMail::class, function ($mail) {
            return $mail->hasTo('demo@college.edu');
        });

        $this->assertDatabaseHas('email_campaigns', [
            'club_id' => $club->id,
            'template_id' => $template->id,
            'status' => 'sent',
        ]);
    }

    public function test_listing_templates_upgrades_legacy_default_email_layout(): void
    {
        [$owner, $club] = $this->makeClubOwner();
        $token = $owner->createToken('web:test')->plainTextToken;

        $legacy = $club->templates()->create([
            'type' => 'email',
            'key' => 'email.registration_confirmed',
            'name' => 'Event registration confirmation',
            'subject' => 'Old subject',
            'body_html' => '<p>Hi {{participant_name}}</p>',
            'theme' => null,
            'merge_fields' => ['participant_name'],
            'is_default' => true,
        ]);

        $stalePermission = $club->templates()->create([
            'type' => 'email',
            'key' => 'email.letter_approved',
            'name' => 'Letter approved (to club)',
            'subject' => 'Old approved',
            'body_html' => '<p>Open club page</p>',
            'theme' => [
                'layout' => 'invite-v6',
                'seed_revision' => 0,
                'group' => 'Permissions',
                'accent' => '#0f766e',
                'eyebrow' => 'Faculty decision',
                'heading' => 'Letter approved',
                'intro' => 'Old copy',
                'body' => '',
                'cta_label' => 'Open club page',
                'cta_url' => '{{club_url}}',
                'show_details' => false,
            ],
            'merge_fields' => ['club_url'],
            'is_default' => true,
        ]);

        $this->asBearer($token, $club->id)
            ->getJson("/api/v1/clubs/{$club->id}/templates?type=email")
            ->assertOk();

        $legacy->refresh();
        $this->assertSame('Registration confirmed', $legacy->theme['eyebrow'] ?? null);
        $this->assertSame('{{event_name}}', $legacy->theme['heading'] ?? null);
        $this->assertStringContainsString('{{starts_month}}', $legacy->body_html);
        $this->assertStringContainsString('Registration confirmed', $legacy->body_html);
        $this->assertStringContainsString('View your ticket', $legacy->body_html);

        $stalePermission->refresh();
        $this->assertSame('Open letter', $stalePermission->theme['cta_label'] ?? null);
        $this->assertSame('{{letter_url}}', $stalePermission->theme['cta_url'] ?? null);
        $this->assertSame(DefaultTemplateService::EMAIL_SEED_REVISION, (int) ($stalePermission->theme['seed_revision'] ?? 0));
        $this->assertStringContainsString('Open letter', $stalePermission->body_html);
        $this->assertStringNotContainsString('Open club page', $stalePermission->body_html);
    }

    private function asBearer(string $token, int $clubId): self
    {
        $this->flushHeaders();
        Auth::forgetGuards();

        return $this->withToken($token)->withHeaders([
            'X-Club-Id' => (string) $clubId,
        ]);
    }

    /**
     * @return array{0: User, 1: Club}
     */
    private function makeClubOwner(): array
    {
        $owner = User::create([
            'name' => 'Owner',
            'email' => 'owner@example.com',
            'password' => 'password123',
            'status' => 'active',
        ]);

        $club = Club::create([
            'name' => 'Robotics Club',
            'slug' => 'robotics-club',
            'status' => 'active',
            'is_public' => true,
            'created_by' => $owner->id,
        ]);

        ClubMember::create([
            'club_id' => $club->id,
            'user_id' => $owner->id,
            'membership_status' => 'active',
            'joined_at' => now(),
        ]);

        app(PermissionRegistrar::class)->setPermissionsTeamId($club->id);
        $owner->assignRole(PlatformRole::ClubOwner->value);

        return [$owner, $club];
    }
}
