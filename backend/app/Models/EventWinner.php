<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EventWinner extends Model
{
    protected $fillable = [
        'event_id',
        'prize_id',
        'registration_id',
        'notes',
        'announced_at',
    ];

    protected function casts(): array
    {
        return [
            'announced_at' => 'datetime',
        ];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function prize(): BelongsTo
    {
        return $this->belongsTo(EventPrize::class, 'prize_id');
    }

    public function registration(): BelongsTo
    {
        return $this->belongsTo(Registration::class);
    }
}
