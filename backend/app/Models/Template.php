<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Template extends Model
{
    protected $fillable = [
        'club_id',
        'type',
        'key',
        'name',
        'subject',
        'body_html',
        'merge_fields',
        'theme',
        'is_default',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'merge_fields' => 'array',
            'theme' => 'array',
            'is_default' => 'boolean',
        ];
    }

    public function club(): BelongsTo
    {
        return $this->belongsTo(Club::class);
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public static function extractMergeFields(string $html, ?string $subject = null): array
    {
        preg_match_all('/\{\{([a-z0-9_]+)\}\}/i', $html.' '.($subject ?? ''), $matches);

        return array_values(array_unique($matches[1] ?? []));
    }
}
