<?php

namespace App\Services;

use App\Models\Event;
use App\Models\InviteLink;
use App\Models\User;
use App\Support\FrontendUrl;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class EventInviteService
{
    public function create(Event $event, User $actor, array $data): InviteLink
    {
        $type = $data['type'] ?? 'event_registration';

        if (! in_array($type, ['event_registration', 'event_volunteer'], true)) {
            throw ValidationException::withMessages([
                'type' => ['Invite type must be event_registration or event_volunteer.'],
            ]);
        }

        return InviteLink::create([
            'code' => Str::lower(Str::random(10)),
            'label' => $data['label'] ?? ($type === 'event_volunteer' ? 'Volunteer invite' : 'Registration invite'),
            'type' => $type,
            'club_id' => $event->club_id,
            'max_uses' => $data['max_uses'] ?? null,
            'expires_at' => $data['expires_at'] ?? now()->addDays(30),
            'is_active' => true,
            'created_by' => $actor->id,
            'meta' => [
                'event_id' => $event->id,
                'ticket_type_id' => $data['ticket_type_id'] ?? null,
                'staff_role' => $data['role'] ?? 'volunteer',
                'duty' => $data['duty'] ?? null,
            ],
        ]);
    }

    public function revoke(InviteLink $invite): InviteLink
    {
        $invite->update(['is_active' => false]);

        return $invite->fresh();
    }

    public function payload(InviteLink $invite, Event $event): array
    {
        return [
            'id' => $invite->id,
            'code' => $invite->code,
            'label' => $invite->label,
            'type' => $invite->type,
            'url' => $this->url($invite, $event),
            'max_uses' => $invite->max_uses,
            'uses_count' => $invite->uses_count,
            'expires_at' => optional($invite->expires_at)?->toIso8601String(),
            'is_active' => $invite->is_active,
            'ticket_type_id' => $invite->meta['ticket_type_id'] ?? null,
            'role' => $invite->meta['staff_role'] ?? $invite->meta['role'] ?? null,
            'duty' => $invite->meta['duty'] ?? null,
        ];
    }

    public function url(InviteLink $invite, Event $event): string
    {
        if ($invite->type === 'event_volunteer') {
            return FrontendUrl::join($invite->code);
        }

        return FrontendUrl::event($event->slug).'?invite='.urlencode($invite->code);
    }
}
