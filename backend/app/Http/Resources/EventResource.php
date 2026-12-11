<?php

namespace App\Http\Resources;

use App\Models\Event;
use App\Support\EventCoverPresets;
use App\Support\FrontendUrl;
use App\Support\MediaUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Event */
class EventResource extends JsonResource
{
    /**
     * Request attribute set only by authorised organiser endpoints (EventController).
     * Without it the private meeting link is never serialised — public pages,
     * tickets and club profiles all reuse this resource.
     */
    public const SECRETS = 'event_resource_secrets';

    public static function allowSecrets(Request $request): void
    {
        $request->attributes->set(self::SECRETS, true);
    }

    public function toArray(Request $request): array
    {
        $secrets = $request->attributes->get(self::SECRETS) === true;
        $online = $this->isOnline();

        return [
            'id' => $this->id,
            'club_id' => $this->club_id,
            'title' => $this->title,
            'slug' => $this->slug,
            'summary' => $this->summary,
            'description' => $this->description,
            'cover_url' => MediaUrl::make($this->cover_path),
            'cover_preset' => EventCoverPresets::idFromPath($this->cover_path),
            'venue' => $this->venue,
            'venue_label' => $this->venueLabel(),
            'location_type' => $this->location_type ?: Event::LOCATION_IN_PERSON,
            'is_online' => $online,
            'online_platform' => $this->onlinePlatform(),
            'has_online_link' => $online && filled($this->online_url),
            'join_state' => $this->joinState(),
            'join_opens_at' => $online ? optional($this->joinOpensAt())?->toIso8601String() : null,
            'join_closes_at' => $online ? optional($this->joinClosesAt())?->toIso8601String() : null,
            // Private: organisers only. Attendees get it via POST /public/tickets/{code}/join.
            'online_url' => $this->when($secrets, $this->online_url),
            'has_recording' => filled($this->recording_url),
            'recording_public' => (bool) $this->recording_public,
            'recording_url' => $this->when($secrets || $this->recording_public, $this->recording_url),
            'venue_lat' => $this->venue_lat,
            'venue_lng' => $this->venue_lng,
            'geofence_radius_m' => $this->geofence_radius_m,
            'starts_at' => optional($this->starts_at)?->toIso8601String(),
            'ends_at' => optional($this->ends_at)?->toIso8601String(),
            'registration_opens_at' => optional($this->registration_opens_at)?->toIso8601String(),
            'registration_closes_at' => optional($this->registration_closes_at)?->toIso8601String(),
            'checkin_opens_at' => optional($this->checkin_opens_at)?->toIso8601String(),
            'timezone' => $this->timezone,
            'status' => $this->status,
            'is_public' => (bool) $this->is_public,
            'registration_mode' => $this->registration_mode,
            'allow_club_membership_request' => (bool) $this->allow_club_membership_request,
            'capacity' => $this->capacity,
            'waitlist_enabled' => (bool) $this->waitlist_enabled,
            'attendance_mode' => $this->attendance_mode,
            'certificates_enabled' => (bool) $this->certificates_enabled,
            'certificate_trigger' => $this->certificate_trigger,
            'certificate_template_id' => $this->certificate_template_id,
            'confirmed_count' => $this->when(isset($this->confirmed_count), $this->confirmed_count),
            'pending_count' => $this->when(isset($this->pending_count), $this->pending_count),
            'checked_in_count' => $this->when(isset($this->checked_in_count), $this->checked_in_count),
            'registrations_count' => $this->when(isset($this->registrations_count), $this->registrations_count),
            'remaining_capacity' => $this->remainingCapacity(),
            'registration_open' => $this->registrationOpen(),
            'is_live' => $this->isLive(),
            'public_url' => FrontendUrl::event($this->slug),
            // Only on full event payloads (show/update) — list endpoints skip this to avoid N checklist queries.
            'checklist' => $this->when(
                $request->user() !== null && $this->relationLoaded('staff'),
                fn () => $this->publishChecklist()
            ),
            'club' => new ClubResource($this->whenLoaded('club')),
            'ticket_types' => TicketTypeResource::collection($this->whenLoaded('ticketTypes')),
            'form_fields' => $this->whenLoaded('formFields', fn () => $this->formFields->map(fn ($f) => [
                'id' => $f->id,
                'label' => $f->label,
                'type' => $f->type,
                'required' => $f->required,
                'options' => $f->options,
                'sort_order' => $f->sort_order,
            ])),
            'staff' => $this->whenLoaded('staff', fn () => $this->staff->map(fn ($s) => [
                'id' => $s->id,
                'user_id' => $s->user_id,
                'name' => $s->user?->name,
                'email' => $s->user?->email,
                'role' => $s->role,
                'duty' => $s->duty,
            ])),
            'people' => EventPersonResource::collection($this->whenLoaded('people')),
            'prizes' => EventPrizeResource::collection($this->whenLoaded('prizes')),
            'sponsors' => EventSponsorResource::collection($this->whenLoaded('sponsors')),
            'created_at' => optional($this->created_at)?->toIso8601String(),
        ];
    }
}
