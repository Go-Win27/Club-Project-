<?php

namespace App\Support;

use App\Enums\Permission;
use App\Enums\PlatformRole;
use App\Models\Club;
use App\Models\User;
use Illuminate\Support\Collection;
use Spatie\Permission\PermissionRegistrar;

class ClubAccess
{
    public static function groups(): array
    {
        return [
            [
                'id' => 'workspace',
                'label' => 'Club dashboard',
                'description' => 'Required to sign in as Club Leader and open Club OS.',
                'permissions' => [
                    [
                        'key' => Permission::WorkspaceAccess->value,
                        'label' => 'Open club dashboard',
                        'hint' => 'Without this, the person stays on student login (tickets & memberships only).',
                    ],
                ],
            ],
            [
                'id' => 'events',
                'label' => 'Events',
                'description' => 'What they can do with club events.',
                'permissions' => [
                    ['key' => Permission::EventsView->value, 'label' => 'View events', 'hint' => 'See the events list and open an event.'],
                    ['key' => Permission::EventsCreate->value, 'label' => 'Create events', 'hint' => 'Start a new event.'],
                    ['key' => Permission::EventsUpdate->value, 'label' => 'Edit events', 'hint' => 'Change details, tickets, cover, and settings.'],
                    ['key' => Permission::EventsDelete->value, 'label' => 'Delete events', 'hint' => 'Permanently remove an event.'],
                    ['key' => Permission::EventsManageRegistrations->value, 'label' => 'Manage registrations', 'hint' => 'Approve, reject, and export attendees.'],
                    ['key' => Permission::EventsCheckin->value, 'label' => 'Check-in attendees', 'hint' => 'Scan QR passes at the door.'],
                ],
            ],
            [
                'id' => 'members',
                'label' => 'Members',
                'description' => 'Directory, invites, and access control.',
                'permissions' => [
                    ['key' => Permission::ClubsView->value, 'label' => 'View members', 'hint' => 'See the club member directory.'],
                    ['key' => Permission::ClubsManageMembers->value, 'label' => 'Manage members & roles', 'hint' => 'Add people and change their access.'],
                    ['key' => Permission::MembersInvite->value, 'label' => 'Invite members', 'hint' => 'Create invite links and email them.'],
                ],
            ],
            [
                'id' => 'club',
                'label' => 'Club profile',
                'permissions' => [
                    ['key' => Permission::ClubsUpdate->value, 'label' => 'Edit club profile', 'hint' => 'Logo, cover, about, and visibility.'],
                    ['key' => Permission::MediaUpload->value, 'label' => 'Upload media', 'hint' => 'Add photos to the club or events.'],
                ],
            ],
            [
                'id' => 'communications',
                'label' => 'Communications',
                'permissions' => [
                    ['key' => Permission::EmailsSend->value, 'label' => 'Send emails', 'hint' => 'Campaigns to registrants.'],
                    ['key' => Permission::NotificationsSend->value, 'label' => 'Send notifications'],
                    ['key' => Permission::TemplatesManage->value, 'label' => 'Manage templates'],
                    ['key' => Permission::LettersView->value, 'label' => 'View letters'],
                    ['key' => Permission::LettersCreate->value, 'label' => 'Create letters'],
                    ['key' => Permission::LettersSend->value, 'label' => 'Send letters'],
                ],
            ],
            [
                'id' => 'operations',
                'label' => 'Operations',
                'permissions' => [
                    ['key' => Permission::CertificatesIssue->value, 'label' => 'Issue certificates'],
                    ['key' => Permission::AttendanceManage->value, 'label' => 'Manage attendance'],
                    ['key' => Permission::ReportsView->value, 'label' => 'View reports'],
                ],
            ],
            [
                'id' => 'documents',
                'label' => 'Documents',
                'description' => 'Every member can view and upload. This adds full control.',
                'permissions' => [
                    [
                        'key' => Permission::DocumentsManage->value,
                        'label' => 'Manage documents',
                        'hint' => 'Create folders, edit or delete any file, see admin-only files, and empty the trash.',
                    ],
                ],
            ],
        ];
    }

    public static function assignable(): array
    {
        $keys = [];
        foreach (self::groups() as $group) {
            foreach ($group['permissions'] as $permission) {
                $keys[] = $permission['key'];
            }
        }

        return $keys;
    }

    public static function ownerPermissions(): array
    {
        return array_values(array_unique([
            Permission::WorkspaceAccess->value,
            Permission::ClubsView->value,
            Permission::ClubsUpdate->value,
            Permission::ClubsDelete->value,
            Permission::ClubsManageMembers->value,
            Permission::MembersInvite->value,
            Permission::EventsView->value,
            Permission::EventsCreate->value,
            Permission::EventsUpdate->value,
            Permission::EventsDelete->value,
            Permission::EventsManageRegistrations->value,
            Permission::EventsCheckin->value,
            Permission::EmailsSend->value,
            Permission::NotificationsSend->value,
            Permission::TemplatesManage->value,
            Permission::CertificatesIssue->value,
            Permission::AttendanceManage->value,
            Permission::MediaUpload->value,
            Permission::ReportsView->value,
            Permission::LettersView->value,
            Permission::LettersCreate->value,
            Permission::LettersSend->value,
            Permission::DocumentsManage->value,
        ]));
    }

    public static function adminPermissions(): array
    {
        return array_values(array_filter(
            self::ownerPermissions(),
            fn (string $permission) => $permission !== Permission::ClubsDelete->value
        ));
    }

    public static function preset(string $role): array
    {
        return match ($role) {
            PlatformRole::ClubOwner->value => self::ownerPermissions(),
            PlatformRole::ClubAdmin->value => self::adminPermissions(),
            default => [],
        };
    }

    public static function implies(): array
    {
        $workspace = Permission::WorkspaceAccess->value;
        $viewEvents = Permission::EventsView->value;
        $viewMembers = Permission::ClubsView->value;

        return [
            Permission::EventsCreate->value => [$viewEvents, $workspace],
            Permission::EventsUpdate->value => [$viewEvents, $workspace],
            Permission::EventsDelete->value => [$viewEvents, $workspace],
            Permission::EventsManageRegistrations->value => [$viewEvents, $workspace],
            Permission::EventsCheckin->value => [$viewEvents, $workspace],
            Permission::ClubsManageMembers->value => [$viewMembers, $workspace],
            Permission::MembersInvite->value => [$viewMembers, $workspace],
            Permission::ClubsUpdate->value => [$workspace],
            Permission::EmailsSend->value => [$workspace],
            Permission::NotificationsSend->value => [$workspace],
            Permission::TemplatesManage->value => [$workspace],
            Permission::CertificatesIssue->value => [$workspace],
            Permission::AttendanceManage->value => [$workspace],
            Permission::MediaUpload->value => [$workspace],
            Permission::ReportsView->value => [$workspace],
            Permission::LettersView->value => [$workspace],
            Permission::LettersCreate->value => [Permission::LettersView->value, $workspace],
            Permission::LettersSend->value => [Permission::LettersView->value, $workspace],
            Permission::EventsView->value => [$workspace],
            Permission::ClubsView->value => [$workspace],
        ];
    }

    public static function expand(array $keys): array
    {
        $set = [];
        foreach ($keys as $key) {
            if (is_string($key) && $key !== '') {
                $set[$key] = true;
            }
        }

        $implies = self::implies();
        $changed = true;
        while ($changed) {
            $changed = false;
            foreach (array_keys($set) as $key) {
                foreach ($implies[$key] ?? [] as $needed) {
                    if (! isset($set[$needed])) {
                        $set[$needed] = true;
                        $changed = true;
                    }
                }
            }
        }

        return array_values(array_intersect(array_keys($set), self::assignable()));
    }

    public static function catalog(): array
    {
        return [
            'groups' => self::groups(),
            'presets' => [
                [
                    'id' => PlatformRole::ClubMember->value,
                    'label' => 'Member',
                    'description' => 'Listed on the club. Student login only — no Club OS.',
                    'permissions' => [],
                ],
                [
                    'id' => PlatformRole::ClubAdmin->value,
                    'label' => 'Admin',
                    'description' => 'Full Club OS except deleting the club.',
                    'permissions' => self::adminPermissions(),
                ],
                [
                    'id' => 'custom',
                    'label' => 'Custom',
                    'description' => 'Pick modules: create events, check-in, emails, and more.',
                    'permissions' => null,
                ],
            ],
        ];
    }

    public static function presetId(array $roles, array $permissions): string
    {
        if (in_array(PlatformRole::ClubOwner->value, $roles, true)) {
            return PlatformRole::ClubOwner->value;
        }
        if (in_array(PlatformRole::ClubAdmin->value, $roles, true)) {
            return PlatformRole::ClubAdmin->value;
        }

        $ops = array_values(array_intersect($permissions, self::assignable()));

        return $ops === [] ? PlatformRole::ClubMember->value : 'custom';
    }

    public static function hasWorkspaceOnClub(User $user, int $clubId): bool
    {
        app(PermissionRegistrar::class)->setPermissionsTeamId($clubId);

        if ($user->hasAnyRole([
            PlatformRole::ClubOwner->value,
            PlatformRole::ClubAdmin->value,
            PlatformRole::PlatformAdmin->value,
        ])) {
            return true;
        }

        return $user->checkPermissionTo(Permission::WorkspaceAccess->value);
    }

    public static function hasWorkspace(User $user): bool
    {
        $clubIds = $user->clubs()
            ->wherePivot('membership_status', 'active')
            ->pluck('clubs.id');

        foreach ($clubIds as $clubId) {
            if (self::hasWorkspaceOnClub($user, (int) $clubId)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Prefer a club the user can open in Club OS; otherwise the first membership.
     *
     * @param  Collection<int, Club>  $clubs
     */
    public static function preferredClub(User $user, Collection $clubs): ?Club
    {
        foreach ($clubs as $club) {
            if (self::hasWorkspaceOnClub($user, (int) $club->id)) {
                return $club;
            }
        }

        return $clubs->first();
    }
}
