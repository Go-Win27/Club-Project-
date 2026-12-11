<?php

namespace App\Http\Resources;

use App\Models\EventPrize;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin EventPrize */
class EventPrizeResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'name' => $this->name,
            'rank' => $this->rank,
            'scope' => $this->scope ?: 'individual',
            'description' => $this->description,
            'prize_label' => $this->prize_label,
            'max_winners' => $this->max_winners,
            'sort_order' => $this->sort_order,
            'winners' => $this->whenLoaded('winners', fn () => $this->winners->map(fn ($w) => [
                'id' => $w->id,
                'registration_id' => $w->registration_id,
                'name' => $w->registration?->name,
                'email' => $w->registration?->email,
                'notes' => $w->notes,
                'announced_at' => optional($w->announced_at)?->toIso8601String(),
            ])),
        ];
    }
}
