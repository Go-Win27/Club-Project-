<?php

namespace Tests\Feature;

use App\Enums\PlatformRole;
use App\Mail\MemberInviteMail;
use App\Models\Club;
use App\Models\ClubMember;
use App\Models\InviteLink;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Mail;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class MemberInviteTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
    }

    public function test_owner_can_create_invite_email_it_and_new_user_joins_as_member(): void
    {
        Mail::fake();
        [$owner, $club] = $this->makeClubOwner();
        $token = $owner->createToken('web:test')->plainTextToken;

        $created = $this->asBearer($token, $club->id)
            ->postJson("/api/v1/clubs/{$club->id}/invites", [
                'role' => 'club_member',
                'emails' => ['new.member@example.com'],
            ])
            ->assertCreated()
            ->assertJsonPath('data.role', 'club_member')
            ->assertJsonPath('data.emails_sent', 1);

        $code = $created->json('data.code');
        $this->assertNotEmpty($code);
        $this->assertStringContainsString('join?invite=', $created->json('data.url'));

        Mail::assertSent(MemberInviteMail::class, function (MemberInviteMail $mail) use ($club) {
            return $mail->club->id === $club->id
                && $mail->hasTo('new.member@example.com')
                && str_contains($mail->url, 'join?invite=');
        });

        $this->postJson('/api/v1/invites/validate', ['code' => $code])
            ->assertOk()
            ->assertJsonPath('data.type', 'club_member')
            ->assertJsonPath('data.club.id', $club->id);

        $joined = $this->postJson('/api/v1/auth/join-club', [
            'invite_code' => $code,
            'name' => 'New Member',
            'email' => 'join.me@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertCreated();

        $this->assertSame('join.me@example.com', $joined->json('data.user.email'));
        $this->assertSame($club->id, $joined->json('data.club.id'));
        $this->assertContains(PlatformRole::ClubMember->value, $joined->json('data.roles'));
        $this->assertNotContains('workspace.access', $joined->json('data.permissions') ?? []);

        $this->assertTrue(
            ClubMember::query()
                ->where('club_id', $club->id)
                ->where('user_id', User::where('email', 'join.me@example.com')->value('id'))
                ->where('membership_status', 'active')
                ->exists()
        );
    }

    public function test_existing_account_cannot_join_anew_but_can_accept_while_signed_in(): void
    {
        [$owner, $club] = $this->makeClubOwner();
        $token = $owner->createToken('web:test')->plainTextToken;

        $invite = $this->asBearer($token, $club->id)
            ->postJson("/api/v1/clubs/{$club->id}/invites", ['role' => 'club_admin'])
            ->assertCreated();
        $code = $invite->json('data.code');

        $existing = User::create([
            'name' => 'Existing',
            'email' => 'existing@example.com',
            'password' => 'password123',
            'status' => 'active',
        ]);

        $this->postJson('/api/v1/auth/join-club', [
            'invite_code' => $code,
            'name' => 'Existing',
            'email' => 'existing@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])->assertStatus(422)
            ->assertJsonPath('errors.email.0', 'An account with this email already exists. Sign in, then open this invite link again to join.');

        $this->flushHeaders();
        Auth::forgetGuards();

        $userToken = $existing->createToken('web:test')->plainTextToken;
        $accepted = $this->withToken($userToken)
            ->postJson('/api/v1/auth/accept-invite', ['invite_code' => $code])
            ->assertOk();

        $this->assertSame($club->id, $accepted->json('data.club.id'));
        $this->assertContains(PlatformRole::ClubAdmin->value, $accepted->json('data.roles'));
        $this->assertNotEmpty($accepted->json('data.user.email'));
        $this->assertNotEmpty($accepted->json('data.clubs'));
    }

    public function test_already_member_cannot_accept_again_and_duplicate_add_is_rejected(): void
    {
        [$owner, $club] = $this->makeClubOwner();
        $token = $owner->createToken('web:test')->plainTextToken;

        $this->asBearer($token, $club->id)
            ->postJson("/api/v1/clubs/{$club->id}/members", [
                'name' => 'Already In',
                'email' => 'already@example.com',
                'role' => 'club_member',
            ])
            ->assertCreated();

        $this->asBearer($token, $club->id)
            ->postJson("/api/v1/clubs/{$club->id}/members", [
                'name' => 'Already In',
                'email' => 'already@example.com',
                'role' => 'club_member',
            ])
            ->assertStatus(422)
            ->assertJsonPath('code', 'ALREADY_MEMBER');

        $invite = $this->asBearer($token, $club->id)
            ->postJson("/api/v1/clubs/{$club->id}/invites", ['role' => 'club_member'])
            ->assertCreated();

        $member = User::where('email', 'already@example.com')->first();
        $this->assertNotNull($member);
        $memberToken = $member->createToken('web:test')->plainTextToken;

        $this->withToken($memberToken)
            ->postJson('/api/v1/auth/accept-invite', ['invite_code' => $invite->json('data.code')])
            ->assertStatus(422);
    }

    public function test_invite_can_be_revoked_and_invite_permission_can_list(): void
    {
        [$owner, $club] = $this->makeClubOwner();
        $token = $owner->createToken('web:test')->plainTextToken;

        $created = $this->asBearer($token, $club->id)
            ->postJson("/api/v1/clubs/{$club->id}/invites", ['role' => 'club_member'])
            ->assertCreated();
        $inviteId = $created->json('data.id');
        $code = $created->json('data.code');

        $this->asBearer($token, $club->id)
            ->deleteJson("/api/v1/clubs/{$club->id}/invites/{$inviteId}")
            ->assertOk()
            ->assertJsonPath('data.is_active', false);

        $this->postJson('/api/v1/invites/validate', ['code' => $code])
            ->assertStatus(422);

        $this->assertFalse(InviteLink::find($inviteId)?->is_active);

        $this->asBearer($token, $club->id)
            ->postJson("/api/v1/clubs/{$club->id}/members", [
                'name' => 'Inviter',
                'email' => 'inviter@example.com',
                'role' => 'club_member',
                'permissions' => ['members.invite'],
            ])
            ->assertCreated();

        $inviter = User::where('email', 'inviter@example.com')->first();
        $this->assertNotNull($inviter);
        $inviter->update(['password' => 'password123']);
        $inviterToken = $inviter->createToken('web:test')->plainTextToken;

        $this->flushHeaders();
        Auth::forgetGuards();

        $this->asBearer($inviterToken, $club->id)
            ->getJson("/api/v1/clubs/{$club->id}/invites")
            ->assertOk();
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
