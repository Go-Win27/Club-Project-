<?php

namespace App\Http\Resources;

use App\Models\TicketType;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin TicketType */
class TicketTypeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'name' => $this->name,
            'description' => $this->description ?? null,
            'capacity' => $this->capacity,
            'price_cents' => $this->price_cents,
            'price' => $this->price_cents ? round($this->price_cents / 100, 2) : 0,
            'currency' => $this->currency,
            'is_active' => (bool) $this->is_active,
            'sort_order' => $this->sort_order,
            'is_free' => (int) $this->price_cents === 0,
        ];
    }
}
