<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class EmailCampaign extends Model
{
    protected $fillable = [
        'club_id',
        'event_id',
        'template_id',
        'subject',
        'body_html',
        'audience',
        'recipients',
        'status',
        'send_on_publish',
        'sent_at',
        'stats',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'recipients' => 'array',
            'stats' => 'array',
            'send_on_publish' => 'boolean',
            'sent_at' => 'datetime',
        ];
    }

    public function club(): BelongsTo
    {
        return $this->belongsTo(Club::class);
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function template(): BelongsTo
    {
        return $this->belongsTo(Template::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function messages(): HasMany
    {
        return $this->hasMany(EmailMessage::class, 'campaign_id');
    }
}
