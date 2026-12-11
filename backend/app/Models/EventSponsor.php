<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EventSponsor extends Model
{
    public const TIERS = [
        'title',
        'gold',
        'silver',
        'bronze',
        'partner',
        'media',
        'in_kind',
    ];

    protected $fillable = [
        'event_id',
        'name',
        'tier',
        'logo_path',
        'website',
        'contact_name',
        'contact_email',
        'blurb',
        'show_on_certificate',
        'show_on_public',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'show_on_certificate' => 'boolean',
            'show_on_public' => 'boolean',
        ];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function tierLabel(): string
    {
        return match ($this->tier) {
            'title' => 'Title sponsor',
            'gold' => 'Gold sponsor',
            'silver' => 'Silver sponsor',
            'bronze' => 'Bronze sponsor',
            'media' => 'Media partner',
            'in_kind' => 'In-kind partner',
            default => 'Partner',
        };
    }
}
