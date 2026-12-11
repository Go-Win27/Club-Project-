<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Letter extends Model
{
    protected $fillable = [
        'club_id',
        'event_id',
        'template_id',
        'title',
        'body_html',
        'faculty_name',
        'faculty_email',
        'faculty_designation',
        'status',
        'pdf_path',
        'created_by',
    ];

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

    public function approvals(): HasMany
    {
        return $this->hasMany(LetterApproval::class);
    }

    public function latestApproval()
    {
        return $this->hasOne(LetterApproval::class)->latestOfMany();
    }
}
