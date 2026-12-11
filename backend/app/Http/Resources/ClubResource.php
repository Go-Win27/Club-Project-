<?php

namespace App\Http\Resources;

use App\Models\Club;
use App\Support\MediaUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Club */
class ClubResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'college_name' => $this->college_name,
            'description' => $this->description,
            'tagline' => $this->tagline,
            'logo_path' => $this->logo_path,
            'cover_path' => $this->cover_path,
            'signature_path' => $this->signature_path,
            'signature_name' => $this->signature_name,
            'signature_title' => $this->signature_title,
            'signature_mode' => $this->signature_mode,
            'signature_style' => $this->signature_style,
            'logo_url' => MediaUrl::make($this->logo_path),
            'cover_url' => MediaUrl::make($this->cover_path),
            'signature_url' => MediaUrl::make($this->signature_path),
            'website' => $this->website,
            'socials' => $this->socials ?? (object) [],
            'contact_email' => $this->contact_email,
            'status' => $this->status,
            'is_public' => (bool) $this->is_public,
            'members_count' => $this->when(
                isset($this->memberships_count) || isset($this->members_count),
                $this->memberships_count ?? $this->members_count
            ),
            'events_count' => $this->when(isset($this->events_count), (int) $this->events_count),
            'registrations_count' => $this->when(isset($this->registrations_count), (int) $this->registrations_count),
            'completion' => $this->when($this->relationLoaded('media') || $request->user(), fn () => $this->completion()),
            'gallery' => $this->whenLoaded('media', fn () => $this->media->where('kind', 'gallery')->sortByDesc(fn ($m) => $m->taken_at ?? $m->created_at)->values()->map(fn ($m) => [
                'id' => $m->id,
                'kind' => $m->kind,
                'path' => $m->path,
                'url' => MediaUrl::make($m->path),
                'alt' => $m->alt,
                'sort_order' => $m->sort_order,
                'event_id' => $m->event_id,
                'event' => $m->relationLoaded('event') && $m->event ? [
                    'id' => $m->event->id,
                    'title' => $m->event->title,
                    'slug' => $m->event->slug,
                    'starts_at' => optional($m->event->starts_at)?->toIso8601String(),
                ] : null,
                'taken_at' => optional($m->taken_at)?->toIso8601String(),
                'created_at' => optional($m->created_at)?->toIso8601String(),
            ])),
            'event_covers' => $this->whenLoaded('media', fn () => $this->media->where('kind', 'event_cover')->sortByDesc('id')->values()->map(fn ($m) => [
                'id' => $m->id,
                'kind' => $m->kind,
                'path' => $m->path,
                'url' => MediaUrl::make($m->path),
                'alt' => $m->alt,
                'sort_order' => $m->sort_order,
            ])),
            'members' => ClubMemberResource::collection($this->whenLoaded('memberships')),
            'upcoming_events' => EventResource::collection($this->whenLoaded('events')),
            'created_at' => optional($this->created_at)?->toIso8601String(),
        ];
    }
}
