<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class DocumentFolder extends Model
{
    protected $fillable = [
        'club_id',
        'name',
        'sort_order',
        'created_by',
    ];

    public function club(): BelongsTo
    {
        return $this->belongsTo(Club::class);
    }

    public function documents(): HasMany
    {
        return $this->hasMany(ClubDocument::class, 'folder_id');
    }
}
