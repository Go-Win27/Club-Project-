<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class Club extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'name',
        'slug',
        'college_name',
        'description',
        'tagline',
        'logo_path',
        'cover_path',
        'signature_path',
        'signature_name',
        'signature_title',
        'signature_mode',
        'signature_style',
        'website',
        'socials',
        'contact_email',
        'status',
        'is_public',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'socials' => 'array',
            'is_public' => 'boolean',
            'documents_initialized_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Club $club): void {
            if (blank($club->slug)) {
                $club->slug = static::uniqueSlug($club->name);
            }
        });
    }

    public static function uniqueSlug(string $name): string
    {
        $base = Str::slug($name) ?: 'club';
        $slug = $base;
        $i = 1;

        while (static::withTrashed()->where('slug', $slug)->exists()) {
            $slug = $base.'-'.$i;
            $i++;
        }

        return $slug;
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function members(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'club_members')
            ->withPivot(['membership_status', 'joined_at', 'title', 'bio', 'avatar_path', 'is_public', 'display_order'])
            ->withTimestamps();
    }

    public function memberships(): HasMany
    {
        return $this->hasMany(ClubMember::class);
    }

    public function inviteLinks(): HasMany
    {
        return $this->hasMany(InviteLink::class);
    }

    public function media(): HasMany
    {
        return $this->hasMany(ClubMedia::class)->orderBy('sort_order');
    }

    public function events(): HasMany
    {
        return $this->hasMany(Event::class);
    }

    public function templates(): HasMany
    {
        return $this->hasMany(Template::class);
    }

    public function letters(): HasMany
    {
        return $this->hasMany(Letter::class);
    }

    public function documents(): HasMany
    {
        return $this->hasMany(ClubDocument::class);
    }

    public function documentFolders(): HasMany
    {
        return $this->hasMany(DocumentFolder::class);
    }

    public function campaigns(): HasMany
    {
        return $this->hasMany(EmailCampaign::class);
    }

    public function completion(): array
    {
        $checks = [
            'name' => filled($this->name),
            'description' => filled($this->description),
            'contact_email' => filled($this->contact_email),
            'logo' => filled($this->logo_path),
            'cover' => filled($this->cover_path),
            'socials' => filled($this->website) || filled($this->socials),
        ];
        $done = count(array_filter($checks));

        return [
            'percent' => (int) round(($done / max(count($checks), 1)) * 100),
            'checks' => $checks,
        ];
    }
}
