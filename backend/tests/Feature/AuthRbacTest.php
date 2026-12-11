<?php

namespace Tests\Feature;

use App\Enums\PlatformRole;
use App\Mail\MemberAddedMail;
use App\Mail\PasswordResetMail;
use App\Models\Club;
use App\Models\ClubMember;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Mail;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class AuthRbacTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_student_can_login_and_club_mode_is_rejected_without_workspace(): void
    {
        $student = User::create([
            'name' => 'Student',
            'email' => 'student@example.com',
            'password' => 'password123',
            'status' => 'active',
        ]);

        $this->postJson('/api/v1/auth/login', [
            'email' => $student->email,
            'password' => 'password123',
            'login_type' => 'student',
        ])->assertOk()->assertJsonPath('data.user.email', 'student@example.com');

        $this->postJson('/api/v1/auth/login', [
            'email' => $student->email,
            'password' => 'password123',
            'login_type' => 'club',
        ])->assertStatus(422);
    }

    public function test_club_owner_can_login_to_dashboard_session(): void
    {
        [$owner] = $this->makeClubOwner();

        $this->postJson('/api/v1/auth/login', [
            'email' => $owner->email,
            'password' => 'password123',
            'login_type' => 'club',
        ])->assertOk()
            ->assertJsonPath('data.roles.0', PlatformRole::ClubOwner->value);

        $this->assertNotNull(
            $this->postJson('/api/v1/auth/login', [
                'email' => $owner->email,
                'password' => 'password123',
                'login_type' => 'club',
            ])->json('data.club.id')
        );
    }

    public function test_owner_profile_lists_owner_access_not_member(): void
    {
        [$owner, $club] = $this->makeClubOwner();
        $token = $owner->createToken('web:test')->plainTextToken;

        $this->asBearer($token, $club->id)
            ->getJson('/api/v1/me/profile')
            ->assertOk()
            ->assertJsonPath('data.memberships.0.role', PlatformRole::ClubOwner->value)
            ->assertJsonPath('data.memberships.0.workspace_access', true);
    }

    public function test_forgot_and_reset_password_issues_session(): void
    {
        Mail::fake();

        $user = User::create([
            'name' => 'Forgot',
            'email' => 'forgot@example.com',
            'password' => 'old-password',
            'status' => 'active',
        ]);

        $this->postJson('/api/v1/auth/forgot-password', [
            'email' => $user->email,
        ])->assertOk();

        $plain = null;
        Mail::assertSent(PasswordResetMail::class, function (PasswordResetMail $mail) use (&$plain) {
            $plain = $mail->token;

            return $mail->user->email === 'forgot@example.com';
        });
        $this->assertNotEmpty($plain);

        $this->postJson('/api/v1/auth/reset-password', [
            'email' => $user->email,
            'token' => $plain,
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
        ])->assertOk()->assertJsonPath('data.user.email', $user->email);

        $this->postJson('/api/v1/auth/login', [
            'email' => $user->email,
            'password' => 'new-password',
            'login_type' => 'student',
        ])->assertOk();
    }

    public function test_owner_can_add_member_with_role_and_they_can_set_password_then_login(): void
    {
        Mail::fake();
        [$owner, $club] = $this->makeClubOwner();
        $ownerToken = $owner->createToken('web:test')->plainTextToken;

        $this->withHeaders([
            'Authorization' => 'Bearer '.$ownerToken,
            'X-Club-Id' => (string) $club->id,
        ])->postJson("/api/v1/clubs/{$club->id}/members", [
            'name' => 'New Admin',
            'email' => 'admin@example.com',
            'role' => 'club_admin',
            'title' => 'Events lead',
        ])->assertCreated()
            ->assertJsonPath('data.email', 'admin@example.com');

        $plain = null;
        Mail::assertSent(MemberAddedMail::class, function (MemberAddedMail $mail) use (&$plain) {
            $plain = $mail->token;

            return $mail->user->email === 'admin@example.com' && $mail->role === 'club_admin';
        });
        $this->assertNotEmpty($plain);

        $member = User::where('email', 'admin@example.com')->first();
        $this->assertNotNull($member);

        app(PermissionRegistrar::class)->setPermissionsTeamId($club->id);
        $this->assertTrue($member->hasRole(PlatformRole::ClubAdmin->value));

        $this->postJson('/api/v1/auth/reset-password', [
            'email' => $member->email,
            'token' => $plain,
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertOk()->assertJsonPath('data.club.id', $club->id);

        $login = $this->postJson('/api/v1/auth/login', [
            'email' => $member->email,
            'password' => 'password123',
            'login_type' => 'club',
        ]);

        $login->assertOk();
        $this->assertContains(PlatformRole::ClubAdmin->value, $login->json('data.roles'));
    }

    public function test_plain_member_cannot_use_club_login(): void
    {
        [$owner, $club] = $this->makeClubOwner();
        $token = $owner->createToken('web:test')->plainTextToken;

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
            'X-Club-Id' => (string) $club->id,
        ])->postJson("/api/v1/clubs/{$club->id}/members", [
            'name' => 'Plain Member',
            'email' => 'member@example.com',
            'role' => 'club_member',
            'permissions' => [],
        ])->assertCreated();

        User::where('email', 'member@example.com')->first()?->update(['password' => 'password123']);

        $this->postJson('/api/v1/auth/login', [
            'email' => 'member@example.com',
            'password' => 'password123',
            'login_type' => 'club',
        ])->assertStatus(422);

        $this->postJson('/api/v1/auth/login', [
            'email' => 'member@example.com',
            'password' => 'password123',
            'login_type' => 'student',
        ])->assertOk();
    }

    public function test_custom_event_access_can_create_events_but_not_manage_members(): void
    {
        [$owner, $club] = $this->makeClubOwner();
        $token = $owner->createToken('web:test')->plainTextToken;

        $this->withHeaders([
            'Authorization' => 'Bearer '.$token,
            'X-Club-Id' => (string) $club->id,
        ])->postJson("/api/v1/clubs/{$club->id}/members", [
            'name' => 'Event Staff',
            'email' => 'staff@example.com',
            'role' => 'club_member',
            'permissions' => ['events.create'],
        ])->assertCreated()
            ->assertJsonPath('data.access_preset', 'custom');

        $staff = User::where('email', 'staff@example.com')->first();
        $this->assertNotNull($staff);
        $staff->update(['password' => 'password123']);

        $this->flushHeaders();
        Auth::forgetGuards();

        $login = $this->postJson('/api/v1/auth/login', [
            'email' => 'staff@example.com',
            'password' => 'password123',
            'login_type' => 'club',
        ]);
        $login->assertOk();
        $this->assertContains('workspace.access', $login->json('data.permissions'));
        $this->assertContains('events.create', $login->json('data.permissions'));
        $this->assertNotContains('clubs.manage_members', $login->json('data.permissions'));
        $this->assertNotContains('clubs.view', $login->json('data.permissions'));

        $staffToken = $login->json('data.token');
        $this->assertNotEmpty($staffToken);

        $this->asBearer($staffToken, $club->id)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.user.email', 'staff@example.com');

        $this->asBearer($staffToken, $club->id)
            ->postJson("/api/v1/clubs/{$club->id}/events", [
                'title' => 'Hack night',
                'status' => 'draft',
            ])
            ->assertCreated();

        $this->asBearer($staffToken, $club->id)
            ->getJson("/api/v1/clubs/{$club->id}/members")
            ->assertForbidden();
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
