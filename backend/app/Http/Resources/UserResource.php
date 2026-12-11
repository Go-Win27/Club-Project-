<?php

namespace App\Http\Resources;

use App\Models\User;
use App\Support\MediaUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin User */
class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'slug' => $this->slug,
            'bio' => $this->bio,
            'avatar_path' => $this->avatar_path,
            'avatar_url' => MediaUrl::make($this->avatar_path),
            'college_name' => $this->college_name,
            'socials' => $this->socials ?? (object) [],
            'is_profile_public' => (bool) $this->is_profile_public,
            'status' => $this->status,
            'last_login_at' => optional($this->last_login_at)?->toIso8601String(),
            'created_at' => optional($this->created_at)?->toIso8601String(),
        ];
    }
}
