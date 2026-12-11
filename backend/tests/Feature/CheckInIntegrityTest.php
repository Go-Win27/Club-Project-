<?php

namespace Tests\Feature;

use App\Enums\PlatformRole;
use App\Models\Attendance;
use App\Models\Club;
use App\Models\ClubMember;
use App\Models\Event;
use App\Models\Registration;
use App\Models\TicketType;
use App\Models\User;
use App\Services\CertificateService;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class CheckInIntegrityTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_check_in_creates_attendance_and_reports_already_on_repeat(): void
    {
        Mail::fake();
        [$owner, $club, $event, $registration] = $this->liveEventWithConfirmedGuest();

        $this->actingAs($owner);

        $first = $this->withHeader('X-Club-Id', (string) $club->id)
            ->postJson("/api/v1/events/{$event->id}/check-in", [
                'ticket_code' => $registration->ticket_code,
            ])
            ->assertOk();

        $this->assertSame('Checked in.', $first->json('message'));
        $this->assertNotNull($first->json('data.checked_in_at'));
        $this->assertDatabaseHas('attendances', [
            'registration_id' => $registration->id,
            'source' => 'qr_checkin',
        ]);

        $second = $this->withHeader('X-Club-Id', (string) $club->id)
            ->postJson("/api/v1/events/{$event->id}/check-in", [
                'ticket_code' => $registration->ticket_code,
            ])
            ->assertOk();

        $this->assertSame('Already checked in.', $second->json('message'));
        $this->assertSame(1, Attendance::where('registration_id', $registration->id)->count());
    }

    public function test_cancel_clears_check_in_and_removes_attendance_rows(): void
    {
        Mail::fake();
        [$owner, $club, $event, $registration] = $this->liveEventWithConfirmedGuest();

        $this->actingAs($owner);
        $this->withHeader('X-Club-Id', (string) $club->id)
            ->postJson("/api/v1/events/{$event->id}/check-in", [
                'ticket_code' => $registration->ticket_code,
            ])
            ->assertOk();

        $this->withHeader('X-Club-Id', (string) $club->id)
            ->postJson("/api/v1/events/{$event->id}/registrations/{$registration->id}/cancel")
            ->assertOk();

        $registration->refresh();
        $this->assertSame('cancelled', $registration->status);
        $this->assertNull($registration->checked_in_at);
        $this->assertNull($registration->checked_in_by);
        $this->assertDatabaseMissing('attendances', [
            'registration_id' => $registration->id,
        ]);

        $this->withHeader('X-Club-Id', (string) $club->id)
            ->getJson("/api/v1/events/{$event->id}/attendance")
            ->assertOk()
            ->assertJsonCount(0, 'data');

        $this->withHeader('X-Club-Id', (string) $club->id)
            ->getJson("/api/v1/events/{$event->id}")
            ->assertOk()
            ->assertJsonPath('data.checked_in_count', 0);
    }

    public function test_event_invite_types_persist(): void
    {
        [$owner, $club] = $this->clubOwner();
        $event = Event::create([
            'club_id' => $club->id,
            'created_by' => $owner->id,
            'title' => 'Invite Event',
            'slug' => 'invite-event-'.uniqid(),
            'status' => 'published',
            'is_public' => true,
            'venue' => 'Hall',
            'starts_at' => now()->addHour(),
            'ends_at' => now()->addHours(3),
            'registration_mode' => 'auto_accept',
            'attendance_mode' => 'qr',
        ]);

        $this->actingAs($owner);
        $this->withHeader('X-Club-Id', (string) $club->id)
            ->postJson("/api/v1/events/{$event->id}/invites", [
                'type' => 'event_registration',
                'label' => 'Guest invite',
            ])
            ->assertCreated();

        $this->assertDatabaseHas('invite_links', [
            'club_id' => $club->id,
            'type' => 'event_registration',
        ]);
    }

    public function test_check_in_succeeds_even_when_certificate_issuance_fails(): void
    {
        Mail::fake();
        [$owner, $club, $event, $registration] = $this->liveEventWithConfirmedGuest();

        $event->update([
            'certificates_enabled' => true,
            'certificate_trigger' => 'on_checkin',
        ]);

        $this->mock(CertificateService::class, function ($mock) {
            $mock->shouldReceive('issueFor')->once()->andThrow(new \RuntimeException('pdf boom'));
        });

        $this->actingAs($owner);
        $this->withHeader('X-Club-Id', (string) $club->id)
            ->postJson("/api/v1/events/{$event->id}/check-in", [
                'ticket_code' => $registration->ticket_code,
            ])
            ->assertOk()
            ->assertJsonPath('data.checked_in_at', fn ($value) => ! empty($value));

        $this->assertDatabaseHas('attendances', [
            'registration_id' => $registration->id,
            'source' => 'qr_checkin',
        ]);
        $this->assertNotNull($registration->fresh()->checked_in_at);
    }

    public function test_cancelling_event_cancels_registrations_and_blocks_check_in(): void
    {
        Mail::fake();
        [$owner, $club, $event, $registration] = $this->liveEventWithConfirmedGuest();

        $this->actingAs($owner);
        $this->withHeader('X-Club-Id', (string) $club->id)
            ->postJson("/api/v1/events/{$event->id}/check-in", [
                'ticket_code' => $registration->ticket_code,
            ])
            ->assertOk();

        $this->withHeader('X-Club-Id', (string) $club->id)
            ->postJson("/api/v1/events/{$event->id}/cancel")
            ->assertOk()
            ->assertJsonPath('data.status', 'cancelled');

        $registration->refresh();
        $this->assertSame('cancelled', $registration->status);
        $this->assertNull($registration->checked_in_at);
        $this->assertDatabaseMissing('attendances', [
            'registration_id' => $registration->id,
        ]);

        $this->withHeader('X-Club-Id', (string) $club->id)
            ->postJson("/api/v1/events/{$event->id}/check-in", [
                'ticket_code' => $registration->ticket_code,
            ])
            ->assertStatus(422);

        $this->withHeader('X-Club-Id', (string) $club->id)
            ->postJson("/api/v1/events/{$event->id}/registrations/{$registration->id}/approve")
            ->assertStatus(422);

        $this->assertDatabaseHas('events', [
            'id' => $event->id,
            'status' => 'cancelled',
            'is_public' => 0,
        ]);
    }

    /**
     * @return array{0: User, 1: Club, 2: Event, 3: Registration}
     */
    private function liveEventWithConfirmedGuest(): array
    {
        [$owner, $club] = $this->clubOwner();

        $event = Event::create([
            'club_id' => $club->id,
            'created_by' => $owner->id,
            'title' => 'Door Event',
            'slug' => 'door-event-'.uniqid(),
            'status' => 'published',
            'is_public' => true,
            'venue' => 'Main hall',
            'starts_at' => now()->subHour(),
            'ends_at' => now()->addHours(2),
            'checkin_opens_at' => now()->subHours(2),
            'registration_mode' => 'auto_accept',
            'attendance_mode' => 'qr',
            'capacity' => 50,
        ]);

        TicketType::create([
            'event_id' => $event->id,
            'name' => 'General',
            'price_cents' => 0,
            'is_active' => true,
        ]);

        $this->postJson("/api/v1/public/events/{$event->slug}/register", [
            'name' => 'Guest One',
            'email' => 'guest-one-'.uniqid().'@example.com',
        ])->assertStatus(201);

        $registration = Registration::where('event_id', $event->id)->firstOrFail();

        return [$owner, $club, $event, $registration];
    }

    /**
     * @return array{0: User, 1: Club}
     */
    private function clubOwner(): array
    {
        $creator = User::create([
            'name' => 'Owner',
            'email' => 'checkin-owner-'.uniqid().'@example.com',
            'password' => 'password',
        ]);
        $club = Club::create([
            'name' => 'Checkin Club',
            'slug' => 'checkin-club-'.uniqid(),
            'status' => 'active',
            'is_public' => true,
            'created_by' => $creator->id,
        ]);
        ClubMember::create([
            'club_id' => $club->id,
            'user_id' => $creator->id,
            'membership_status' => 'active',
            'joined_at' => now(),
        ]);
        app(PermissionRegistrar::class)->setPermissionsTeamId($club->id);
        $creator->assignRole(PlatformRole::ClubOwner->value);

        return [$creator, $club];
    }
}
