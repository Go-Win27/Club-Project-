<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Registration extends Model
{
    protected $fillable = [
        'event_id',
        'ticket_type_id',
        'user_id',
        'name',
        'email',
        'phone',
        'college',
        'custom_answers',
        'requested_club_membership',
        'status',
        'payment_status',
        'ticket_code',
        'qr_payload',
        'attendance_token',
        'checked_in_at',
        'checked_in_by',
    ];

    protected function casts(): array
    {
        return [
            'custom_answers' => 'array',
            'requested_club_membership' => 'boolean',
            'checked_in_at' => 'datetime',
        ];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function ticketType(): BelongsTo
    {
        return $this->belongsTo(TicketType::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function checker(): BelongsTo
    {
        return $this->belongsTo(User::class, 'checked_in_by');
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(Attendance::class);
    }

    public function certificate(): HasOne
    {
        return $this->hasOne(Certificate::class);
    }

    public function isConfirmed(): bool
    {
        return $this->status === 'confirmed';
    }

    /** Active door check-ins: confirmed tickets that have been scanned/marked. */
    public function scopeCheckedIn($query)
    {
        return $query->where('status', 'confirmed')->whereNotNull('checked_in_at');
    }

    /**
     * Clear door/self check-in state and remove attendance proof rows.
     * Keeps registrations.checked_in_* in sync with the attendances table.
     */
    public function clearCheckIn(): void
    {
        $this->attendances()->delete();

        if ($this->checked_in_at === null && $this->checked_in_by === null) {
            return;
        }

        $this->forceFill([
            'checked_in_at' => null,
            'checked_in_by' => null,
        ])->save();
    }
}
