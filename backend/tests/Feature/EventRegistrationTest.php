<?php

namespace Tests\Feature;

use App\Enums\PlatformRole;
use App\Jobs\SendCampaignJob;
use App\Mail\EventPersonInviteMail;
use App\Mail\RegistrationConfirmedMail;
use App\Mail\RegistrationStatusMail;
use App\Models\Club;
use App\Models\ClubMember;
use App\Models\EmailCampaign;
use App\Models\Event;
use App\Models\EventPerson;
use App\Models\EventPrize;
use App\Models\Registration;
use App\Models\TicketType;
use App\Models\User;
use App\Services\CertificateService;
use App\Services\DefaultTemplateService;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class EventRegistrationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_user_can_register_for_an_event_successfully(): void
    {
        $creator = User::create([
            'name' => 'Club Owner',
            'email' => 'owner@example.com',
            'password' => 'password',
        ]);

        $club = Club::create([
            'name' => 'Tech Club',
            'slug' => 'tech-club',
            'status' => 'active',
            'is_public' => true,
            'created_by' => $creator->id,
        ]);

        $event = Event::create([
            'club_id' => $club->id,
            'created_by' => $creator->id,
            'title' => 'Hackathon 2026',
            'slug' => 'hackathon-2026',
            'status' => 'published',
            'is_public' => true,
            'starts_at' => now()->addDay(),
            'ends_at' => now()->addDays(2),
            'registration_mode' => 'auto_accept',
            'capacity' => 100,
        ]);

        $response = $this->postJson("/api/v1/public/events/{$event->slug}/register", [
            'name' => 'John Doe',
            'email' => 'johndoe@example.com',
            'phone' => '1234567890',
            'college' => 'State University',
        ]);

        $response->assertStatus(201);
        $this->assertDatabaseHas('registrations', [
            'event_id' => $event->id,
            'email' => 'johndoe@example.com',
            'status' => 'confirmed',
        ]);
        $this->assertDatabaseHas('users', [
            'email' => 'johndoe@example.com',
        ]);
    }

    public function test_event_registration_rejects_invalid_contact_fields(): void
    {
        $creator = User::create([
            'name' => 'Club Owner',
            'email' => 'owner-validate@example.com',
            'password' => 'password',
        ]);

        $club = Club::create([
            'name' => 'Tech Club',
            'slug' => 'tech-club-validate',
            'status' => 'active',
            'is_public' => true,
            'created_by' => $creator->id,
        ]);

        $event = Event::create([
            'club_id' => $club->id,
            'created_by' => $creator->id,
            'title' => 'Hackathon 2026',
            'slug' => 'hackathon-validate',
            'status' => 'published',
            'is_public' => true,
            'starts_at' => now()->addDay(),
            'ends_at' => now()->addDays(2),
            'registration_mode' => 'auto_accept',
            'capacity' => 100,
        ]);

        $this->postJson("/api/v1/public/events/{$event->slug}/register", [
            'name' => 'J',
            'email' => 'not-an-email',
            'phone' => 'abc123',
        ])->assertStatus(422)->assertJsonValidationErrors(['name', 'email', 'phone']);
    }

    public function test_user_can_request_club_membership_during_event_registration(): void
    {
        $creator = User::create([
            'name' => 'Club Owner',
            'email' => 'owner2@example.com',
            'password' => 'password',
        ]);

        $club = Club::create([
            'name' => 'Design Club',
            'slug' => 'design-club',
            'status' => 'active',
            'is_public' => true,
            'created_by' => $creator->id,
        ]);

        $event = Event::create([
            'club_id' => $club->id,
            'created_by' => $creator->id,
            'title' => 'Design Summit 2026',
            'slug' => 'design-summit-2026',
            'status' => 'published',
            'is_public' => true,
            'allow_club_membership_request' => true,
            'starts_at' => now()->addDay(),
            'ends_at' => now()->addDays(2),
            'registration_mode' => 'auto_accept',
            'capacity' => 50,
        ]);

        $response = $this->postJson("/api/v1/public/events/{$event->slug}/register", [
            'name' => 'Jane Smith',
            'email' => 'janesmith@example.com',
            'phone' => '9876543210',
            'college' => 'Design Academy',
            'request_club_membership' => true,
        ]);

        $response->assertStatus(201);
        $user = User::where('email', 'janesmith@example.com')->first();
        $this->assertNotNull($user);

        $this->assertDatabaseHas('club_members', [
            'club_id' => $club->id,
            'user_id' => $user->id,
            'membership_status' => 'requested',
        ]);

        ClubMember::create(['club_id' => $club->id, 'user_id' => $creator->id, 'membership_status' => 'active']);
        app(PermissionRegistrar::class)->setPermissionsTeamId($club->id);
        $creator->assignRole(PlatformRole::ClubOwner->value);

        $this->actingAs($creator);
        $member = ClubMember::where('club_id', $club->id)->where('user_id', $user->id)->first();
        $approveResponse = $this->postJson("/api/v1/clubs/{$club->id}/members/{$member->id}/approve");
        $approveResponse->assertStatus(200);

        $this->assertDatabaseHas('club_members', [
            'id' => $member->id,
            'membership_status' => 'active',
        ]);
    }

    public function test_certificates_can_be_issued_even_when_starts_at_is_null(): void
    {
        $creator = User::create([
            'name' => 'Club Owner 3',
            'email' => 'owner3@example.com',
            'password' => 'password',
        ]);

        $club = Club::create([
            'name' => 'Code Club',
            'slug' => 'code-club',
            'status' => 'active',
            'is_public' => true,
            'created_by' => $creator->id,
        ]);

        ClubMember::create(['club_id' => $club->id, 'user_id' => $creator->id, 'membership_status' => 'active']);
        app(PermissionRegistrar::class)->setPermissionsTeamId($club->id);
        $creator->assignRole(PlatformRole::ClubOwner->value);

        $event = Event::create([
            'club_id' => $club->id,
            'created_by' => $creator->id,
            'title' => 'Code Jam 2026',
            'slug' => 'code-jam-2026',
            'status' => 'published',
            'starts_at' => null, // starts_at is null
            'ends_at' => null,
            'registration_mode' => 'auto_accept',
        ]);

        $registration = Registration::create([
            'event_id' => $event->id,
            'name' => 'Alice Dev',
            'email' => 'alice@example.com',
            'status' => 'confirmed',
        ]);

        $this->actingAs($creator);
        $certService = app(CertificateService::class);
        $certificate = $certService->issueFor($registration);

        $this->assertNotNull($certificate);
        $this->assertEquals($registration->id, $certificate->registration_id);

        $response = $this->postJson("/api/v1/events/{$event->id}/certificates");
        $response->assertStatus(200);
    }

    public function test_club_login_mode_requires_active_club_membership(): void
    {
        $student = User::create([
            'name' => 'Student Only',
            'email' => 'studentonly@example.com',
            'password' => Hash::make('password123'),
        ]);

        // Attempting club login without a club membership
        $response = $this->postJson('/api/v1/auth/login', [
            'email' => 'studentonly@example.com',
            'password' => 'password123',
            'login_type' => 'club',
        ]);

        $response->assertStatus(422);
        $response->assertJsonValidationErrors(['email']);

        // Attempting student login succeeds
        $successResponse = $this->postJson('/api/v1/auth/login', [
            'email' => 'studentonly@example.com',
            'password' => 'password123',
            'login_type' => 'student',
        ]);

        $successResponse->assertStatus(200);
    }

    public function test_registration_lifecycle_queues_status_emails(): void
    {
        Mail::fake();

        [$creator, $club] = $this->clubOwner();
        app(DefaultTemplateService::class)->seedForClub($club, $creator);

        $approval = Event::create([
            'club_id' => $club->id,
            'created_by' => $creator->id,
            'title' => 'Approval Event',
            'slug' => 'approval-event',
            'status' => 'published',
            'is_public' => true,
            'venue' => 'Hall',
            'starts_at' => now()->addDay(),
            'ends_at' => now()->addDays(2),
            'registration_mode' => 'approval',
            'capacity' => 10,
        ]);
        TicketType::create([
            'event_id' => $approval->id,
            'name' => 'General',
            'price_cents' => 0,
            'is_active' => true,
        ]);

        $this->postJson("/api/v1/public/events/{$approval->slug}/register", [
            'name' => 'Pending Person',
            'email' => 'pending@example.com',
        ])->assertCreated();

        Mail::assertSent(RegistrationStatusMail::class, function (RegistrationStatusMail $mail) {
            return $mail->templateKey === 'email.registration_pending'
                && $mail->hasTo('pending@example.com');
        });

        $this->actingAs($creator);
        $pending = Registration::where('email', 'pending@example.com')->firstOrFail();
        $this->postJson("/api/v1/events/{$approval->id}/registrations/{$pending->id}/approve")->assertOk();
        Mail::assertSent(RegistrationConfirmedMail::class);

        Mail::fake();
        $waitEvent = Event::create([
            'club_id' => $club->id,
            'created_by' => $creator->id,
            'title' => 'Waitlist Event',
            'slug' => 'waitlist-event',
            'status' => 'published',
            'is_public' => true,
            'venue' => 'Hall',
            'starts_at' => now()->addDay(),
            'ends_at' => now()->addDays(2),
            'registration_mode' => 'auto_accept',
            'waitlist_enabled' => true,
            'capacity' => 1,
        ]);
        TicketType::create([
            'event_id' => $waitEvent->id,
            'name' => 'General',
            'price_cents' => 0,
            'is_active' => true,
        ]);

        $this->postJson("/api/v1/public/events/{$waitEvent->slug}/register", [
            'name' => 'First Seat',
            'email' => 'first-seat@example.com',
        ])->assertCreated();
        Mail::assertSent(RegistrationConfirmedMail::class);

        $this->postJson("/api/v1/public/events/{$waitEvent->slug}/register", [
            'name' => 'Wait Person',
            'email' => 'wait@example.com',
        ])->assertCreated();
        Mail::assertSent(RegistrationStatusMail::class, function (RegistrationStatusMail $mail) {
            return $mail->templateKey === 'email.waitlist'
                && $mail->hasTo('wait@example.com');
        });

        $first = Registration::where('email', 'first-seat@example.com')->firstOrFail();
        $this->postJson("/api/v1/events/{$waitEvent->id}/registrations/{$first->id}/cancel")->assertOk();

        Mail::assertSent(RegistrationStatusMail::class, function (RegistrationStatusMail $mail) {
            return $mail->templateKey === 'email.registration_cancelled'
                && $mail->hasTo('first-seat@example.com');
        });
        Mail::assertSent(RegistrationStatusMail::class, function (RegistrationStatusMail $mail) {
            return $mail->templateKey === 'email.waitlist_promoted'
                && $mail->hasTo('wait@example.com');
        });
    }

    public function test_publish_requires_checklist_and_event_ops_work(): void
    {
        Mail::fake();

        [$creator, $club] = $this->clubOwner();

        $event = Event::create([
            'club_id' => $club->id,
            'created_by' => $creator->id,
            'title' => 'Ops Event',
            'status' => 'draft',
            'registration_mode' => 'auto_accept',
            'attendance_mode' => 'self_geo_camera',
            'waitlist_enabled' => true,
            'capacity' => 1,
        ]);

        $this->actingAs($creator);
        $this->postJson("/api/v1/events/{$event->id}/publish")->assertStatus(422);

        $event->update([
            'venue' => 'Main hall',
            'starts_at' => now()->addDay(),
            'ends_at' => now()->addDays(2),
        ]);
        TicketType::create([
            'event_id' => $event->id,
            'name' => 'General',
            'price_cents' => 0,
            'is_active' => true,
        ]);

        $this->postJson("/api/v1/events/{$event->id}/publish")->assertOk();
        $this->assertDatabaseHas('events', ['id' => $event->id, 'status' => 'published']);

        $this->postJson("/api/v1/public/events/{$event->fresh()->slug}/register", [
            'name' => 'First',
            'email' => 'first@example.com',
        ])->assertStatus(201);

        $this->postJson("/api/v1/public/events/{$event->fresh()->slug}/register", [
            'name' => 'Second',
            'email' => 'second@example.com',
        ])->assertStatus(201);

        $this->assertDatabaseHas('registrations', ['email' => 'second@example.com', 'status' => 'waitlisted']);

        $first = Registration::where('email', 'first@example.com')->first();
        $this->postJson("/api/v1/events/{$event->id}/registrations/{$first->id}/cancel")->assertOk();
        $this->assertDatabaseHas('registrations', ['email' => 'second@example.com', 'status' => 'confirmed']);

        $this->postJson("/api/v1/events/{$event->id}/people", [
            'kind' => 'speaker',
            'name' => 'Dr. Guest',
            'session_title' => 'Opening keynote',
        ])->assertCreated();

        $this->postJson("/api/v1/events/{$event->id}/prizes", [
            'name' => 'Winner',
            'rank' => 1,
            'prize_label' => 'Trophy',
        ])->assertCreated();

        $prize = EventPrize::where('event_id', $event->id)->first();
        $winner = Registration::where('email', 'second@example.com')->first();
        $this->postJson("/api/v1/events/{$event->id}/prizes/{$prize->id}/winners", [
            'registration_id' => $winner->id,
        ])->assertOk();

        $this->getJson("/api/v1/events/{$event->id}/analytics")->assertOk()->assertJsonPath('data.stats.confirmed', 1);
    }

    public function test_publishing_sends_invitation_email_to_event_people(): void
    {
        Mail::fake();

        [$creator, $club] = $this->clubOwner();
        $event = Event::create([
            'club_id' => $club->id,
            'created_by' => $creator->id,
            'title' => 'Speaker Summit',
            'status' => 'draft',
            'venue' => 'Main hall',
            'starts_at' => now()->addDay(),
            'ends_at' => now()->addDays(2),
            'attendance_mode' => 'self_geo_camera',
        ]);
        TicketType::create([
            'event_id' => $event->id,
            'name' => 'General',
            'price_cents' => 0,
            'is_active' => true,
        ]);

        $this->actingAs($creator);
        $this->postJson("/api/v1/events/{$event->id}/people", [
            'kind' => 'speaker',
            'name' => 'Dr. Guest',
            'email' => 'speaker@example.com',
            'socials' => [
                'linkedin' => 'https://linkedin.com/in/guest',
                'github' => 'guest',
            ],
        ])->assertCreated()
            ->assertJsonPath('data.email', 'speaker@example.com')
            ->assertJsonPath('data.socials.linkedin', 'https://linkedin.com/in/guest')
            ->assertJsonPath('data.socials.github', 'guest');

        Mail::assertNothingQueued();

        $this->postJson("/api/v1/events/{$event->id}/publish")->assertOk();

        Mail::assertSent(EventPersonInviteMail::class, function (EventPersonInviteMail $mail) {
            return $mail->hasTo('speaker@example.com');
        });
        $this->assertNotNull(EventPerson::query()->where('email', 'speaker@example.com')->value('invited_at'));

        $this->getJson("/api/v1/public/events/{$event->fresh()->slug}")
            ->assertOk()
            ->assertJsonMissingPath('data.people.0.email')
            ->assertJsonPath('data.people.0.socials.github', 'guest');

        $this->postJson("/api/v1/events/{$event->id}/unpublish")->assertOk();
        Mail::fake();
        $this->postJson("/api/v1/events/{$event->id}/publish")->assertOk();
        Mail::assertNothingQueued();

        $this->postJson("/api/v1/events/{$event->id}/people", [
            'kind' => 'judge',
            'name' => 'Judge One',
            'email' => 'judge@example.com',
        ])->assertCreated();

        Mail::assertSent(EventPersonInviteMail::class, 1);
        $this->assertNotNull(EventPerson::query()->where('email', 'judge@example.com')->value('invited_at'));
    }

    public function test_ticket_type_capacity_is_enforced(): void
    {
        [$creator, $club] = $this->clubOwner();
        $event = Event::create([
            'club_id' => $club->id,
            'created_by' => $creator->id,
            'title' => 'Limited Tickets',
            'slug' => 'limited-tickets',
            'status' => 'published',
            'is_public' => true,
            'starts_at' => now()->addDay(),
            'ends_at' => now()->addDays(2),
            'registration_mode' => 'auto_accept',
            'waitlist_enabled' => false,
        ]);
        $type = TicketType::create([
            'event_id' => $event->id,
            'name' => 'VIP',
            'capacity' => 1,
            'price_cents' => 0,
            'is_active' => true,
        ]);

        $this->postJson("/api/v1/public/events/{$event->slug}/register", [
            'name' => 'One',
            'email' => 'one@example.com',
            'ticket_type_id' => $type->id,
        ])->assertStatus(201);

        $this->postJson("/api/v1/public/events/{$event->slug}/register", [
            'name' => 'Two',
            'email' => 'two@example.com',
            'ticket_type_id' => $type->id,
        ])->assertStatus(422);
    }

    public function test_launch_live_now_sends_member_announcement_and_accepts_team_prizes(): void
    {
        Queue::fake();

        [$creator, $club] = $this->clubOwner();
        $member = User::create([
            'name' => 'Team Mate',
            'email' => 'mate@example.com',
            'password' => 'password',
        ]);
        ClubMember::create([
            'club_id' => $club->id,
            'user_id' => $member->id,
            'membership_status' => 'active',
            'joined_at' => now(),
        ]);

        $start = now()->addDays(4);
        $event = Event::create([
            'club_id' => $club->id,
            'created_by' => $creator->id,
            'title' => 'Launch Event',
            'status' => 'draft',
            'venue' => 'Quad',
            'starts_at' => $start,
            'ends_at' => $start->copy()->addHours(3),
            'registration_mode' => 'auto_accept',
            'attendance_mode' => 'self_geo_camera',
        ]);
        TicketType::create([
            'event_id' => $event->id,
            'name' => 'General',
            'price_cents' => 0,
            'is_active' => true,
        ]);

        EmailCampaign::create([
            'club_id' => $club->id,
            'event_id' => $event->id,
            'subject' => 'You are invited to {{event_name}}',
            'body_html' => '<p>Hi {{participant_name}}</p>',
            'audience' => 'club_members',
            'status' => 'draft',
            'send_on_publish' => true,
            'created_by' => $creator->id,
            'recipients' => [['email' => 'partner@college.edu']],
        ]);

        $this->actingAs($creator);
        $this->postJson("/api/v1/events/{$event->id}/prizes", [
            'name' => 'Winning team',
            'scope' => 'team',
            'rank' => 1,
            'prize_label' => 'Trophy',
        ])->assertCreated()->assertJsonPath('data.scope', 'team');

        $this->postJson("/api/v1/events/{$event->id}/launch", ['mode' => 'live_now'])
            ->assertOk()
            ->assertJsonPath('data.status', 'published')
            ->assertJsonPath('data.is_live', true);

        $fresh = $event->fresh();
        $this->assertTrue($fresh->starts_at->lte(now()->addMinute()));
        $this->assertTrue($fresh->is_public);
        Queue::assertPushed(SendCampaignJob::class);
    }

    public function test_schedule_launch_keeps_the_planned_start_time(): void
    {
        [$creator, $club] = $this->clubOwner();
        $start = now()->addDays(5)->seconds(0);
        $event = Event::create([
            'club_id' => $club->id,
            'created_by' => $creator->id,
            'title' => 'Scheduled Summit',
            'status' => 'draft',
            'venue' => 'Hall A',
            'starts_at' => $start,
            'ends_at' => $start->copy()->addHours(2),
            'registration_mode' => 'auto_accept',
            'attendance_mode' => 'self_geo_camera',
        ]);
        TicketType::create([
            'event_id' => $event->id,
            'name' => 'General',
            'price_cents' => 0,
            'is_active' => true,
        ]);

        $this->actingAs($creator);
        $this->postJson("/api/v1/events/{$event->id}/launch", ['mode' => 'schedule'])
            ->assertOk()
            ->assertJsonPath('data.status', 'published')
            ->assertJsonPath('data.is_live', false);

        $this->assertEquals($start->getTimestamp(), $event->fresh()->starts_at->getTimestamp());
    }

    /**
     * @return array{0: User, 1: Club}
     */
    private function clubOwner(): array
    {
        $creator = User::create([
            'name' => 'Owner',
            'email' => 'ops-owner@example.com',
            'password' => 'password',
        ]);
        $club = Club::create([
            'name' => 'Ops Club',
            'slug' => 'ops-club-'.uniqid(),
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
