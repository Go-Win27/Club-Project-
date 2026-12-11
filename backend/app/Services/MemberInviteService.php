<?php

namespace App\Services;

use App\Enums\PlatformRole;
use App\Mail\MemberInviteMail;
use App\Models\Club;
use App\Models\ClubMember;
use App\Models\EventStaff;
use App\Models\InviteLink;
use App\Models\User;
use App\Support\FrontendUrl;
use App\Support\TransactionalMail;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class MemberInviteService
{
    public function createInvite(Club $club, User $actor, array $data): InviteLink
    {
        $role = $data['role'] ?? PlatformRole::ClubMember->value;
        $allowed = [
            PlatformRole::ClubAdmin->value,
            PlatformRole::ClubMember->value,
        ];

        if (! in_array($role, $allowed, true)) {
            throw ValidationException::withMessages([
                'role' => ['Role must be club_admin or club_member.'],
            ]);
        }

        return InviteLink::create([
            'code' => Str::lower(Str::random(10)),
            'label' => $data['label'] ?? 'Club member invite',
            'type' => 'club_member',
            'club_id' => $club->id,
            'max_uses' => $data['max_uses'] ?? null,
            'expires_at' => $data['expires_at'] ?? now()->addDays(14),
            'is_active' => true,
            'created_by' => $actor->id,
            'meta' => ['role' => $role],
        ]);
    }

    public function joinWithInvite(array $data, string $tokenName = 'web:unknown'): array
    {
        $invite = $this->validMemberInvite($data['invite_code']);
        $club = $invite->club;
        $role = $invite->meta['role'] ?? PlatformRole::ClubMember->value;

        return DB::transaction(function () use ($data, $invite, $club, $role, $tokenName) {
            $email = strtolower($data['email']);
            $user = User::where('email', $email)->first();

            if ($user) {
                throw ValidationException::withMessages([
                    'email' => ['An account with this email already exists. Sign in, then open this invite link again to join.'],
                ]);
            }

            $user = User::create([
                'name' => $data['name'],
                'email' => $email,
                'password' => $data['password'],
                'phone' => $data['phone'] ?? null,
                'college_name' => $club->college_name,
                'status' => 'active',
            ]);

            $this->attachMember($club, $user, $role);
            $this->attachEventStaff($invite, $user);
            $invite->markUsed();

            $user->forceFill(['last_login_at' => now()])->save();

            return app(PasswordResetService::class)->sessionFor($user->fresh(), $tokenName);
        });
    }

    public function acceptAsExistingUser(User $user, string $code): Club
    {
        $invite = $this->validMemberInvite($code);
        $club = $invite->club;
        $role = $invite->meta['role'] ?? PlatformRole::ClubMember->value;

        $existing = ClubMember::query()
            ->where('club_id', $club->id)
            ->where('user_id', $user->id)
            ->first();

        if ($existing && $existing->membership_status === 'active') {
            throw ValidationException::withMessages([
                'invite_code' => ['You are already a member of this club.'],
            ]);
        }

        $this->attachMember($club, $user, $role);
        $this->attachEventStaff($invite, $user);
        $invite->markUsed();

        return $club->fresh();
    }

    /**
     * @param  list<string>  $emails
     */
    public function emailInvite(InviteLink $invite, array $emails): int
    {
        $invite->loadMissing('club');
        $url = $this->inviteUrl($invite);
        $sent = 0;

        foreach (array_unique(array_map('strtolower', $emails)) as $email) {
            $email = trim($email);
            if ($email === '' || ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
                continue;
            }
            TransactionalMail::send($email, new MemberInviteMail($invite->club, $invite, $url));
            $sent++;
        }

        return $sent;
    }

    public function revoke(InviteLink $invite): InviteLink
    {
        $invite->update(['is_active' => false]);

        return $invite->fresh();
    }

    public function attachMember(Club $club, User $user, string $role, array $profile = []): ClubMember
    {
        $member = ClubMember::firstOrNew([
            'club_id' => $club->id,
            'user_id' => $user->id,
        ]);

        $member->fill([
            'membership_status' => 'active',
            'joined_at' => $member->joined_at ?? now(),
            'title' => $profile['title'] ?? $member->title,
            'bio' => $profile['bio'] ?? $member->bio,
            'is_public' => $profile['is_public'] ?? $member->is_public ?? true,
            'display_order' => $profile['display_order'] ?? $member->display_order ?? 0,
        ]);
        $member->save();

        app(ClubAccessService::class)->grant(
            $user,
            $club,
            $role,
            $profile['permissions'] ?? null
        );

        return $member;
    }

    public function attachEventStaff(InviteLink $invite, User $user): void
    {
        if ($invite->type !== 'event_volunteer') {
            return;
        }

        $eventId = $invite->meta['event_id'] ?? null;
        if (! $eventId) {
            return;
        }

        EventStaff::updateOrCreate(
            ['event_id' => $eventId, 'user_id' => $user->id],
            [
                'role' => $invite->meta['staff_role'] ?? 'volunteer',
                'duty' => $invite->meta['duty'] ?? null,
            ]
        );
    }

    public function validMemberInvite(string $code): InviteLink
    {
        $invite = InviteLink::query()
            ->with('club')
            ->where('code', $code)
            ->whereIn('type', ['club_member', 'event_volunteer'])
            ->first();

        if (! $invite || ! $invite->isValid() || ! $invite->club) {
            throw ValidationException::withMessages([
                'invite_code' => ['This invite link is invalid or has expired.'],
            ]);
        }

        return $invite;
    }

    public function inviteUrl(InviteLink $invite): string
    {
        return FrontendUrl::join($invite->code);
    }
}
