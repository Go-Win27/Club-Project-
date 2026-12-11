<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class EventPrize extends Model
{
    protected $fillable = [
        'event_id',
        'name',
        'rank',
        'scope',
        'description',
        'prize_label',
        'max_winners',
        'sort_order',
    ];

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function winners(): HasMany
    {
        return $this->hasMany(EventWinner::class, 'prize_id');
    }
}
