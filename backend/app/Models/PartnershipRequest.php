<?php

namespace App\Models;

use Database\Factories\PartnershipRequestFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PartnershipRequest extends Model
{
    /** @use HasFactory<PartnershipRequestFactory> */
    use HasFactory;

    public const STATUS_PENDING = 'pending';

    public const STATUS_INVITE_SENT = 'invite_sent';

    public const STATUS_ONBOARDED = 'onboarded';

    public const STATUS_REJECTED = 'rejected';

    public const STATUS_CLOSED = 'closed';

    protected $fillable = [
        'name',
        'email',
        'phone',
        'club_name',
        'college_name',
        'social_url',
        'status',
        'invite_link_id',
        'notes',
        'ip',
        'user_agent',
    ];

    public function inviteLink(): BelongsTo
    {
        return $this->belongsTo(InviteLink::class);
    }

    public function isPending(): bool
    {
        return $this->status === self::STATUS_PENDING;
    }

    public function toPublicArray(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'club_name' => $this->club_name,
            'college_name' => $this->college_name,
            'social_url' => $this->social_url,
            'status' => $this->status,
            'notes' => $this->notes,
            'invite_link_id' => $this->invite_link_id,
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
