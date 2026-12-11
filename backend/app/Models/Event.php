<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class Event extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'club_id',
        'title',
        'slug',
        'summary',
        'description',
        'cover_path',
        'venue',
        'venue_lat',
        'venue_lng',
        'geofence_radius_m',
        'starts_at',
        'ends_at',
        'registration_opens_at',
        'registration_closes_at',
        'checkin_opens_at',
        'timezone',
        'status',
        'is_public',
        'registration_mode',
        'allow_club_membership_request',
        'capacity',
        'waitlist_enabled',
        'attendance_mode',
        'certificates_enabled',
        'certificate_trigger',
        'certificate_template_id',
        'created_by',
        'location_type',
        'online_url',
        'recording_url',
        'recording_public',
    ];

    public const LOCATION_IN_PERSON = 'in_person';

    public const LOCATION_ONLINE = 'online';

    public const LOCATION_HYBRID = 'hybrid';

    /** Join button states shown on tickets and the online hub. */
    public const JOIN_UPCOMING = 'upcoming';

    public const JOIN_OPEN = 'open';

    public const JOIN_ENDED = 'ended';

    public const JOIN_NO_LINK = 'no_link';

    public const JOIN_CANCELLED = 'cancelled';

    protected function casts(): array
    {
        return [
            'starts_at' => 'datetime',
            'ends_at' => 'datetime',
            'registration_opens_at' => 'datetime',
            'registration_closes_at' => 'datetime',
            'checkin_opens_at' => 'datetime',
            'is_public' => 'boolean',
            'allow_club_membership_request' => 'boolean',
            'waitlist_enabled' => 'boolean',
            'certificates_enabled' => 'boolean',
            'venue_lat' => 'float',
            'venue_lng' => 'float',
            'recording_public' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Event $event): void {
            if (blank($event->slug)) {
                $event->slug = static::uniqueSlug($event->title);
            }
        });
    }

    public static function uniqueSlug(string $title): string
    {
        $base = Str::slug($title) ?: 'event';
        $slug = $base;
        $i = 1;

        while (static::withTrashed()->where('slug', $slug)->exists()) {
            $slug = $base.'-'.$i;
            $i++;
        }

        return $slug;
    }

    public function club(): BelongsTo
    {
        return $this->belongsTo(Club::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function ticketTypes(): HasMany
    {
        return $this->hasMany(TicketType::class)->orderBy('sort_order');
    }

    public function formFields(): HasMany
    {
        return $this->hasMany(EventFormField::class)->orderBy('sort_order');
    }

    public function staff(): HasMany
    {
        return $this->hasMany(EventStaff::class);
    }

    public function registrations(): HasMany
    {
        return $this->hasMany(Registration::class);
    }

    public function people(): HasMany
    {
        return $this->hasMany(EventPerson::class)->orderBy('sort_order')->orderBy('id');
    }

    public function prizes(): HasMany
    {
        return $this->hasMany(EventPrize::class)->orderBy('sort_order')->orderBy('rank')->orderBy('id');
    }

    public function sponsors(): HasMany
    {
        return $this->hasMany(EventSponsor::class)->orderBy('sort_order')->orderBy('id');
    }

    public function winners(): HasMany
    {
        return $this->hasMany(EventWinner::class);
    }

    public function campaigns(): HasMany
    {
        return $this->hasMany(EmailCampaign::class);
    }

    public function confirmedCount(): int
    {
        return $this->registrations()->where('status', 'confirmed')->count();
    }

    public function remainingCapacity(): ?int
    {
        if ($this->capacity === null) {
            return null;
        }

        // Prefer withCount('… as confirmed_count') / setAttribute — avoid an extra COUNT per event.
        $confirmed = array_key_exists('confirmed_count', $this->attributes)
            ? (int) $this->attributes['confirmed_count']
            : $this->confirmedCount();

        return max(0, $this->capacity - $confirmed);
    }

    public function isPublished(): bool
    {
        return $this->status === 'published';
    }

    public function registrationOpen(): bool
    {
        if (! $this->isPublished()) {
            return false;
        }

        if ($this->registration_opens_at && $this->registration_opens_at->isFuture()) {
            return false;
        }

        if ($this->registration_closes_at && $this->registration_closes_at->isPast()) {
            return false;
        }

        return true;
    }

    public function isLive(): bool
    {
        if ($this->status !== 'published') {
            return false;
        }

        $now = now();

        if ($this->starts_at && $now->lt($this->starts_at)) {
            return false;
        }

        if ($this->ends_at && $now->gt($this->ends_at->copy()->addMinutes(60))) {
            return false;
        }

        return true;
    }

    // ── Online / hybrid ─────────────────────────────────────────────────

    public function isOnline(): bool
    {
        return in_array($this->location_type, [self::LOCATION_ONLINE, self::LOCATION_HYBRID], true);
    }

    public function hasPhysicalVenue(): bool
    {
        return $this->location_type !== self::LOCATION_ONLINE;
    }

    /** Human name of the meeting service, guessed from the link. */
    public function onlinePlatform(): ?string
    {
        if (! $this->isOnline()) {
            return null;
        }

        $host = strtolower((string) parse_url((string) $this->online_url, PHP_URL_HOST));

        return match (true) {
            $host === '' => 'Online',
            str_contains($host, 'meet.google.') => 'Google Meet',
            str_contains($host, 'zoom.') => 'Zoom',
            str_contains($host, 'teams.microsoft.') || str_contains($host, 'teams.live.') => 'Microsoft Teams',
            str_contains($host, 'youtube.') || str_contains($host, 'youtu.be') => 'YouTube Live',
            str_contains($host, 'webex.') => 'Webex',
            str_contains($host, 'discord.') => 'Discord',
            str_contains($host, 'jit.si') => 'Jitsi Meet',
            default => 'Online meeting',
        };
    }

    /** "Main Auditorium", "Online · Google Meet", or "Main Auditorium + Online". */
    public function venueLabel(): string
    {
        $venue = trim((string) $this->venue);

        return match ($this->location_type) {
            self::LOCATION_ONLINE => 'Online · '.($this->onlinePlatform() ?? 'Online'),
            self::LOCATION_HYBRID => ($venue !== '' ? $venue : 'Venue TBA').' + Online',
            default => $venue,
        };
    }

    public function joinOpensAt(): ?CarbonInterface
    {
        return $this->starts_at?->copy()->subMinutes(max(0, (int) config('events.online_join_lead_minutes', 15)));
    }

    public function joinClosesAt(): ?CarbonInterface
    {
        if ($this->ends_at) {
            return $this->ends_at->copy()->addMinutes(max(0, (int) config('events.online_join_grace_minutes', 30)));
        }

        return $this->starts_at?->copy()->addHours(max(1, (int) config('events.online_join_default_hours', 4)));
    }

    public function joinState(): ?string
    {
        if (! $this->isOnline()) {
            return null;
        }
        if ($this->status === 'cancelled') {
            return self::JOIN_CANCELLED;
        }

        $closes = $this->joinClosesAt();
        if ($this->status === 'completed' || ($closes && now()->gt($closes))) {
            return self::JOIN_ENDED;
        }
        if (blank($this->online_url)) {
            return self::JOIN_NO_LINK;
        }

        $opens = $this->joinOpensAt();
        if ($opens && now()->lt($opens)) {
            return self::JOIN_UPCOMING;
        }

        return self::JOIN_OPEN;
    }

    public function publishChecklist(): array
    {
        $this->loadMissing(['ticketTypes', 'staff']);

        $hasTicket = $this->ticketTypes->where('is_active', true)->isNotEmpty();
        $capacityOk = $this->registration_mode !== 'fcfs' || filled($this->capacity);
        // Online-only events take attendance from the Join button — no door staff needed.
        $needsStaff = $this->hasPhysicalVenue() && in_array($this->attendance_mode, ['qr', 'both'], true);
        $hasStaff = $this->staff->whereIn('role', ['manager', 'checkin'])->isNotEmpty();
        $hasCertTemplate = ! $this->certificates_enabled || Template::query()
            ->where('club_id', $this->club_id)
            ->where('type', 'certificate')
            ->exists();

        $items = [
            [
                'id' => 'basics',
                'label' => $this->hasPhysicalVenue() ? 'Title, start/end, and venue' : 'Title and start/end',
                'done' => filled($this->title) && filled($this->starts_at) && filled($this->ends_at)
                    && (! $this->hasPhysicalVenue() || filled($this->venue)),
                'required' => true,
            ],
            [
                'id' => 'online_link',
                'label' => 'Meeting link for online attendees',
                'done' => ! $this->isOnline() || filled($this->online_url),
                'required' => $this->isOnline(),
            ],
            [
                'id' => 'tickets',
                'label' => 'At least one active ticket type',
                'done' => $hasTicket,
                'required' => true,
            ],
            [
                'id' => 'capacity',
                'label' => 'Capacity set for first-come registration',
                'done' => $capacityOk,
                'required' => true,
            ],
            [
                'id' => 'cover',
                'label' => 'Cover image',
                'done' => filled($this->cover_path),
                'required' => false,
            ],
            [
                'id' => 'staff',
                'label' => 'Check-in staff assigned',
                'done' => ! $needsStaff || $hasStaff,
                'required' => $needsStaff,
            ],
            [
                'id' => 'certs',
                'label' => 'Certificate template ready',
                'done' => $hasCertTemplate,
                'required' => (bool) $this->certificates_enabled,
            ],
        ];

        $ready = collect($items)->where('required', true)->where('done', false)->isEmpty();

        return [
            'ready' => $ready,
            'items' => $items,
        ];
    }
}
