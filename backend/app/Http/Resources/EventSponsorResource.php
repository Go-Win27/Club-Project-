<?php

namespace App\Http\Resources;

use App\Models\EventSponsor;
use App\Support\MediaUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin EventSponsor */
class EventSponsorResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'event_id' => $this->event_id,
            'name' => $this->name,
            'tier' => $this->tier ?: 'partner',
            'tier_label' => $this->tierLabel(),
            'logo_url' => MediaUrl::make($this->logo_path),
            'website' => $this->website,
            'contact_name' => $this->contact_name,
            'contact_email' => $this->contact_email,
            'blurb' => $this->blurb,
            'show_on_certificate' => (bool) $this->show_on_certificate,
            'show_on_public' => (bool) $this->show_on_public,
            'sort_order' => $this->sort_order,
        ];
    }
}
