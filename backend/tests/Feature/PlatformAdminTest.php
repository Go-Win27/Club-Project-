<?php

namespace Tests\Feature;

use App\Mail\PlatformCustomMail;
use App\Models\Club;
use App\Models\InviteLink;
use App\Models\SupportTicket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class PlatformAdminTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['campus.monitor_password' => '092003']);
    }

    public function test_platform_requires_password(): void
    {
        $this->getJson('/api/v1/platform/overview')->assertUnauthorized();
    }

    public function test_overview_and_invite_crud(): void
    {
        $headers = ['X-Monitor-Password' => '092003'];

        $this->getJson('/api/v1/platform/overview', $headers)
            ->assertOk()
            ->assertJsonPath('data.partnerships.pending', 0);

        $this->postJson('/api/v1/platform/invites', [
            'label' => 'Batch A',
            'max_uses' => 5,
        ], $headers)->assertCreated();

        $invite = InviteLink::query()->first();
        $this->assertSame('platform_club_onboarding', $invite->type);

        $this->postJson("/api/v1/platform/invites/{$invite->id}/deactivate", [], $headers)
            ->assertOk()
            ->assertJsonPath('data.is_active', false);
    }

    public function test_club_and_user_status_updates(): void
    {
        $headers = ['X-Monitor-Password' => '092003'];
        $owner = User::factory()->create();
        $club = Club::query()->create([
            'name' => 'Test Club',
            'slug' => 'test-club-platform',
            'college_name' => 'Test College',
            'status' => 'active',
            'is_public' => true,
            'created_by' => $owner->id,
        ]);
        $user = User::factory()->create(['status' => 'active']);

        $this->patchJson("/api/v1/platform/clubs/{$club->id}", [
            'status' => 'suspended',
            'is_public' => false,
        ], $headers)->assertOk();

        $this->assertSame('suspended', $club->fresh()->status);
        $this->assertFalse((bool) $club->fresh()->is_public);

        $this->patchJson("/api/v1/platform/users/{$user->id}", [
            'status' => 'suspended',
        ], $headers)->assertOk();

        $this->assertSame('suspended', $user->fresh()->status);
    }

    public function test_support_ticket_public_create_and_reply(): void
    {
        Mail::fake();
        $headers = ['X-Monitor-Password' => '092003'];

        $this->postJson('/api/v1/public/support-tickets', [
            'name' => 'Ria',
            'email' => 'ria@college.edu',
            'subject' => 'Need invite',
            'body' => 'Please help with onboarding.',
        ])->assertCreated();

        $ticket = SupportTicket::query()->firstOrFail();
        $this->assertSame(SupportTicket::STATUS_OPEN, $ticket->status);

        $this->postJson("/api/v1/platform/support-tickets/{$ticket->id}/reply", [
            'message' => 'Here is your help.',
            'close' => true,
        ], $headers)->assertOk();

        Mail::assertSent(PlatformCustomMail::class);
        $this->assertSame(SupportTicket::STATUS_CLOSED, $ticket->fresh()->status);
    }

    public function test_custom_email_send(): void
    {
        Mail::fake();
        $headers = ['X-Monitor-Password' => '092003'];

        $this->postJson('/api/v1/platform/emails/send', [
            'to' => ['ops@example.com'],
            'subject' => 'Hello',
            'body' => 'Platform note',
        ], $headers)->assertOk();

        Mail::assertSent(PlatformCustomMail::class);
    }
}
