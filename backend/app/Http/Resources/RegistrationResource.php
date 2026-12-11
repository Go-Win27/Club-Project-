<?php

namespace App\Http\Resources;

use App\Models\Registration;
use App\Support\FrontendUrl;
use App\Support\MediaUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Registration */
class RegistrationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'ticket_type_id' => $this->ticket_type_id,
            'user_id' => $this->user_id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'college' => $this->college,
            'custom_answers' => $this->custom_answers,
            'requested_club_membership' => (bool) $this->requested_club_membership,
            'status' => $this->status,
            'payment_status' => $this->payment_status,
            'ticket_code' => $this->ticket_code,
            'ticket_url' => $this->ticket_code ? FrontendUrl::ticket($this->ticket_code) : null,
            'claim_url' => $this->claim_url ?? null,
            'qr_payload' => $this->qr_payload,
            'checked_in_at' => optional($this->checked_in_at)?->toIso8601String(),
            'ticket_type' => new TicketTypeResource($this->whenLoaded('ticketType')),
            'event' => new EventResource($this->whenLoaded('event')),
            // Ticket holders' view of the online session. The link itself is only
            // handed out by POST /public/tickets/{code}/join inside the window.
            'online' => $this->when(
                $this->relationLoaded('event') && $this->event?->isOnline(),
                fn () => [
                    'platform' => $this->event->onlinePlatform(),
                    'join_state' => $this->event->joinState(),
                    'join_opens_at' => optional($this->event->joinOpensAt())?->toIso8601String(),
                    'join_closes_at' => optional($this->event->joinClosesAt())?->toIso8601String(),
                    'can_join' => $this->status === 'confirmed',
                    'joined_at' => $this->attendances()
                        ->where('source', 'online_join')
                        ->first()?->marked_at?->toIso8601String(),
                    'recording_url' => $this->status === 'confirmed' ? $this->event->recording_url : null,
                ],
            ),
            'certificate' => $this->whenLoaded('certificate', fn () => $this->certificate ? [
                'serial' => $this->certificate->serial,
                'verify_code' => $this->certificate->verify_code,
                'pdf_url' => MediaUrl::make($this->certificate->pdf_path),
                'issued_at' => optional($this->certificate->issued_at)?->toIso8601String(),
            ] : null),
            'created_at' => optional($this->created_at)?->toIso8601String(),
        ];
    }
}
