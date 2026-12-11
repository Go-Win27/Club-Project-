<?php

namespace App\Http\Resources;

use App\Models\ClubMember;
use App\Support\ClubAccess;
use App\Support\MediaUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Spatie\Permission\PermissionRegistrar;

/** @mixin ClubMember */
class ClubMemberResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $user = $this->user;
        $roles = [];
        $permissions = [];
        $authenticated = $request->user() !== null;
        if ($user && $this->club_id) {
            app(PermissionRegistrar::class)->setPermissionsTeamId($this->club_id);
            $roles = $user->getRoleNames()->values()->all();
            if ($authenticated) {
                $permissions = $user->getAllPermissions()->pluck('name')->values()->all();
            }
        }

        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'name' => $user?->name,
            'email' => $this->when($authenticated, $user?->email),
            'slug' => $user?->slug,
            'membership_status' => $this->membership_status,
            'title' => $this->title,
            'bio' => $this->bio,
            'avatar_url' => MediaUrl::make($this->avatar_path ?: $user?->avatar_path),
            'is_public' => (bool) $this->is_public,
            'display_order' => $this->display_order,
            'roles' => $roles,
            'permissions' => $this->when($authenticated, $permissions),
            'access_preset' => $this->when($authenticated, ClubAccess::presetId($roles, $permissions)),
            'joined_at' => optional($this->joined_at)?->toIso8601String(),
        ];
    }
}
