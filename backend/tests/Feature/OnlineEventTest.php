<?php

namespace Tests\Feature;

use App\Enums\PlatformRole;
use App\Models\Attendance;
use App\Models\Club;
use App\Models\ClubMember;
use App\Models\Event;
use App\Models\Registration;
use App\Models\User;
use App\Services\CertificateService;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class OnlineEventTest extends TestCase
{
    use RefreshDatabase;

    private const MEET = 'https://meet.google.com/abc-defg-hij';

    private Club $club;

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);

        $this->owner = User::create([
            'name' => 'Owner',
            'email' => 'owner@example.com',
            'password' => 'password123',
            'status' => 'active',
        ]);
        $this->club = Club::create([
            'name' => 'Coding Club',
            'slug' => 'coding-club',
            'status' => 'active',
            'is_public' => true,
            'created_by' => $this->owner->id,
        ]);
        ClubMember::create([
            'club_id' => $this->club->id,
            'user_id' => $this->owner->id,
            'membership_status' => 'active',
            'joined_at' => now(),
        ]);
        app(PermissionRegistrar::class)->setPermissionsTeamId($this->club->id);
        $this->owner->assignRole(PlatformRole::ClubOwner->value);
    }

    public function test_meeting_link_is_private_to_organisers(): void
    {
        $created = $this->asOwner()->postJson("/api/v1/clubs/{$this->club->id}/events", [
            'title' => 'Intro to Rust',
            'starts_at' => now()->addDay()->toIso8601String(),
            'ends_at' => now()->addDay()->addHours(2)->toIso8601String(),
            'location_type' => 'online',
            'online_url' => self::MEET,
        ])->assertCreated();

        $created->assertJsonPath('data.online_url', self::MEET)
            ->assertJsonPath('data.is_online', true)
            ->assertJsonPath('data.online_platform', 'Google Meet')
            ->assertJsonPath('data.venue_label', 'Online · Google Meet');

        // Online-only: no venue needed, but the link is part of the publish checklist.
        $checklist = collect($this->asOwner()->getJson('/api/v1/events/'.$created->json('data.id'))->json('data.checklist.items'))->keyBy('id');
        $this->assertTrue($checklist['basics']['done']);
        $this->assertTrue($checklist['online_link']['required']);
        $this->assertTrue($checklist['online_link']['done']);
        $this->assertFalse($checklist['staff']['required']);

        $event = Event::findOrFail($created->json('data.id'));
        $event->update(['status' => 'published', 'is_public' => true]);

        $this->flushSession();
        $public = $this->publicClient()->getJson('/api/v1/public/events/'.$event->slug)->assertOk();
        $public->assertJsonPath('data.has_online_link', true)->assertJsonPath('data.join_state', 'upcoming');
        $this->assertArrayNotHasKey('online_url', $public->json('data'));
        $this->assertStringNotContainsString('meet.google.com', $public->getContent());
    }

    public function test_online_url_must_be_a_link(): void
    {
        $this->asOwner()->postJson("/api/v1/clubs/{$this->club->id}/events", [
            'title' => 'Bad link',
            'location_type' => 'online',
            'online_url' => 'not a url',
        ])->assertStatus(422)->assertJsonValidationErrors('online_url');
    }

    public function test_join_window_attendance_and_single_record(): void
    {
        $event = $this->onlineEvent(['starts_at' => now()->addHour(), 'ends_at' => now()->addHours(2)]);
        $reg = $this->registration($event);

        $early = $this->publicClient()->postJson("/api/v1/public/tickets/{$reg->ticket_code}/join")->assertStatus(409);
        $early->assertJsonPath('code', 'NOT_OPEN');
        $this->assertNotNull($early->json('data.opens_at'));
        $this->assertStringNotContainsString('meet.google.com', $early->getContent());

        // 10 minutes before start is inside the 15-minute lead.
        $this->travelTo($event->starts_at->copy()->subMinutes(10));

        $this->publicClient()->postJson('/api/v1/public/tickets/'.strtolower($reg->ticket_code).'/join')
            ->assertOk()
            ->assertJsonPath('data.url', self::MEET)
            ->assertJsonPath('data.platform', 'Google Meet')
            ->assertJsonPath('data.first_join', true);

        $this->assertNotNull($reg->fresh()->checked_in_at);
        $this->assertSame(1, Attendance::where('registration_id', $reg->id)->where('source', 'online_join')->count());

        $this->publicClient()->postJson("/api/v1/public/tickets/{$reg->ticket_code}/join")
            ->assertOk()
            ->assertJsonPath('data.first_join', false);
        $this->assertSame(1, Attendance::where('registration_id', $reg->id)->count());

        $ticket = $this->publicClient()->getJson("/api/v1/public/tickets/{$reg->ticket_code}")->assertOk();
        $ticket->assertJsonPath('data.online.join_state', 'open')->assertJsonPath('data.online.can_join', true);
        $this->assertNotNull($ticket->json('data.online.joined_at'));
        $this->assertStringNotContainsString('meet.google.com', $ticket->getContent());

        $this->travelTo($event->ends_at->copy()->addMinutes(31));
        $this->publicClient()->postJson("/api/v1/public/tickets/{$reg->ticket_code}/join")
            ->assertStatus(409)
            ->assertJsonPath('code', 'ENDED');
    }

    public function test_join_issues_certificate_when_configured_on_checkin(): void
    {
        $event = $this->onlineEvent([
            'starts_at' => now()->subMinutes(5),
            'certificates_enabled' => true,
            'certificate_trigger' => 'on_checkin',
        ]);
        $reg = $this->registration($event);

        $this->mock(CertificateService::class)->shouldReceive('issueFor')->once();

        $this->publicClient()->postJson("/api/v1/public/tickets/{$reg->ticket_code}/join")->assertOk();
        $this->publicClient()->postJson("/api/v1/public/tickets/{$reg->ticket_code}/join")->assertOk();
    }

    public function test_join_refusals(): void
    {
        $live = $this->onlineEvent(['starts_at' => now()->subMinutes(5)]);

        $pending = $this->registration($live, 'pending');
        $this->publicClient()->postJson("/api/v1/public/tickets/{$pending->ticket_code}/join")
            ->assertStatus(409)->assertJsonPath('code', 'NOT_CONFIRMED');

        $noLink = $this->onlineEvent(['starts_at' => now()->subMinutes(5), 'online_url' => null]);
        $this->publicClient()->postJson('/api/v1/public/tickets/'.$this->registration($noLink)->ticket_code.'/join')
            ->assertStatus(409)->assertJsonPath('code', 'NO_LINK');

        $inPerson = $this->onlineEvent(['starts_at' => now()->subMinutes(5), 'location_type' => 'in_person']);
        $this->publicClient()->postJson('/api/v1/public/tickets/'.$this->registration($inPerson)->ticket_code.'/join')
            ->assertNotFound();

        $cancelled = $this->onlineEvent(['starts_at' => now()->subMinutes(5), 'status' => 'cancelled']);
        $this->publicClient()->postJson('/api/v1/public/tickets/'.$this->registration($cancelled)->ticket_code.'/join')
            ->assertStatus(409)->assertJsonPath('code', 'CANCELLED');

        $this->publicClient()->postJson('/api/v1/public/tickets/SC-NOPE0000/join')->assertNotFound();
    }

    public function test_hybrid_event_labels_both_locations(): void
    {
        $event = $this->onlineEvent(['location_type' => 'hybrid', 'venue' => 'Seminar Hall', 'online_url' => 'https://us02web.zoom.us/j/123']);

        $this->assertSame('Seminar Hall + Online', $event->venueLabel());
        $this->assertSame('Zoom', $event->onlinePlatform());
        $this->assertTrue($event->hasPhysicalVenue());
    }

    public function test_hub_lists_live_upcoming_and_public_recordings(): void
    {
        $live = $this->onlineEvent(['title' => 'Live Workshop', 'starts_at' => now()->subMinutes(10), 'ends_at' => now()->addHour()]);
        $upcoming = $this->onlineEvent(['title' => 'Next Week Talk', 'starts_at' => now()->addWeek()]);
        $this->onlineEvent(['title' => 'Unlisted', 'starts_at' => now()->addDays(2), 'is_public' => false]);
        $this->onlineEvent(['title' => 'In person only', 'starts_at' => now()->addDays(2), 'location_type' => 'in_person']);
        $this->onlineEvent([
            'title' => 'Old Webinar',
            'starts_at' => now()->subWeek(),
            'ends_at' => now()->subWeek()->addHour(),
            'status' => 'completed',
            'recording_url' => 'https://youtu.be/xyz',
            'recording_public' => true,
        ]);
        $this->onlineEvent([
            'title' => 'Private Recording',
            'starts_at' => now()->subWeek(),
            'ends_at' => now()->subWeek()->addHour(),
            'recording_url' => 'https://youtu.be/secret',
        ]);

        $hub = $this->publicClient()->getJson('/api/v1/public/online-events')->assertOk();

        $this->assertSame(['Live Workshop'], collect($hub->json('data.live'))->pluck('title')->all());
        $this->assertSame(['Next Week Talk'], collect($hub->json('data.upcoming'))->pluck('title')->all());
        $this->assertSame(['Old Webinar'], collect($hub->json('data.recordings'))->pluck('title')->all());
        $this->assertSame('https://youtu.be/xyz', $hub->json('data.recordings.0.recording_url'));
        $this->assertSame([], $hub->json('data.mine'));
        $this->assertNull($hub->json('data.live.0.my_ticket_code'));
        $this->assertStringNotContainsString('meet.google.com', $hub->getContent());

        // Signed-in attendee: their ticket code on cards + their unlisted session.
        $student = User::create(['name' => 'Asha', 'email' => 'asha@example.com', 'password' => 'password123', 'status' => 'active']);
        $reg = $this->registration($live, 'confirmed', $student);
        $unlisted = Event::where('title', 'Unlisted')->firstOrFail();
        $this->registration($unlisted, 'confirmed', $student);

        $mine = $this->publicClient()->withToken($student->createToken('web')->plainTextToken)
            ->getJson('/api/v1/public/online-events')->assertOk();

        $this->assertSame($reg->ticket_code, $mine->json('data.live.0.my_ticket_code'));
        $this->assertEqualsCanonicalizing(['Live Workshop', 'Unlisted'], collect($mine->json('data.mine'))->pluck('title')->all());
        $this->assertSame($upcoming->id, $mine->json('data.upcoming.0.id'));
    }

    // ── helpers ──────────────────────────────────────────────────────────

    private function asOwner(): self
    {
        $this->flushHeaders();
        Auth::forgetGuards();

        return $this->withToken($this->owner->createToken('web')->plainTextToken)
            ->withHeaders(['X-Club-Id' => (string) $this->club->id]);
    }

    private function publicClient(): self
    {
        $this->flushHeaders();
        Auth::forgetGuards();

        return $this;
    }

    private function onlineEvent(array $overrides = []): Event
    {
        $starts = $overrides['starts_at'] ?? now()->addDay();

        return Event::create(array_merge([
            'club_id' => $this->club->id,
            'created_by' => $this->owner->id,
            'title' => 'Online Session',
            'starts_at' => $starts,
            'ends_at' => $starts->copy()->addHours(2),
            'status' => 'published',
            'is_public' => true,
            'location_type' => 'online',
            'online_url' => self::MEET,
        ], $overrides));
    }

    private function registration(Event $event, string $status = 'confirmed', ?User $user = null): Registration
    {
        return Registration::create([
            'event_id' => $event->id,
            'user_id' => $user?->id,
            'name' => $user?->name ?? 'Attendee',
            'email' => $user?->email ?? 'attendee'.uniqid().'@example.com',
            'status' => $status,
            'ticket_code' => 'SC-'.strtoupper(substr(md5(uniqid('', true)), 0, 8)),
        ]);
    }
}
