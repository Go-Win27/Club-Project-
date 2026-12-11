<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserCredential extends Model
{
    protected $fillable = [
        'user_id',
        'title',
        'issuer',
        'issued_on',
        'credential_url',
        'file_path',
        'file_mime',
        'is_public',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'issued_on' => 'date',
            'is_public' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
