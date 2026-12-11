<?php

namespace App\Http\Resources;

use App\Models\EventPerson;
use App\Support\MediaUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin EventPerson */
class EventPersonResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $staffView = $request->user() !== null && ! str_contains($request->path(), 'public/');

        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'user_id' => $this->user_id,
            'kind' => $this->kind,
            'name' => $this->name,
            'designation' => $this->designation,
            'organization' => $this->organization,
            'email' => $this->when($staffView, $this->email),
            'socials' => $this->socials ?? (object) [],
            'bio' => $this->bio,
            'photo_url' => MediaUrl::make($this->photo_path),
            'session_title' => $this->session_title,
            'is_public' => (bool) $this->is_public,
            'sort_order' => $this->sort_order,
            'invited_at' => $this->when($staffView, optional($this->invited_at)?->toIso8601String()),
        ];
    }
}
