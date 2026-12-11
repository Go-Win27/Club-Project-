<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EventPerson extends Model
{
    protected $table = 'event_people';

    public const SOCIAL_KEYS = ['instagram', 'linkedin', 'twitter', 'youtube', 'github', 'website'];

    protected $fillable = [
        'event_id',
        'user_id',
        'kind',
        'name',
        'designation',
        'organization',
        'email',
        'socials',
        'bio',
        'photo_path',
        'session_title',
        'is_public',
        'sort_order',
        'invited_at',
    ];

    protected function casts(): array
    {
        return [
            'is_public' => 'boolean',
            'socials' => 'array',
            'invited_at' => 'datetime',
        ];
    }

    public function kindLabel(): string
    {
        return str_replace('_', ' ', $this->kind ?: 'guest');
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
