<?php

namespace App\Http\Controllers\Api\Concerns;

use App\Models\Club;
use App\Models\Event;
use App\Support\ApiResponse;
use Illuminate\Http\Request;
use Spatie\Permission\PermissionRegistrar;

trait AuthorizesClubAccess
{
    protected function authorizeClub(Request $request, Club $club, string|array|null $permission = null): mixed
    {
        $isMember = $request->user()
            ->clubs()
            ->where('clubs.id', $club->id)
            ->wherePivot('membership_status', 'active')
            ->exists();

        if (! $isMember) {
            return ApiResponse::error('You are not a member of this club.', 403, null, 'CLUB_FORBIDDEN');
        }

        app(PermissionRegistrar::class)->setPermissionsTeamId($club->id);

        if ($permission) {
            $needed = is_array($permission) ? $permission : [$permission];
            $ok = false;
            foreach ($needed as $item) {
                if ($request->user()->checkPermissionTo($item)) {
                    $ok = true;
                    break;
                }
            }
            if (! $ok) {
                return ApiResponse::error('Forbidden.', 403, null, 'PERMISSION_DENIED');
            }
        }

        return null;
    }

    protected function authorizeEvent(Request $request, Event $event, ?string $permission = null): mixed
    {
        $event->loadMissing('club');

        if (! $event->club) {
            return ApiResponse::error('Event club is no longer available.', 404, null, 'NOT_FOUND');
        }

        return $this->authorizeClub($request, $event->club, $permission);
    }
}
