<?php

namespace App\Support;

class EventCoverPresets
{
    public const IDS = [
        'tech-indigo',
        'tech-midnight',
        'tech-cyan',
        'hack-neon',
        'hack-ember',
        'hack-voltage',
        'work-soft',
        'work-sage',
        'work-amber',
        'meet-sky',
        'meet-lilac',
        'meet-slate',
        'cult-fest',
        'cult-marigold',
        'cult-royale',
        'sport-field',
        'sport-court',
        'sport-track',
        'career-navy',
        'career-clean',
        'career-growth',
        'music-stage',
        'music-vinyl',
        'music-pop',
    ];

    public static function isValid(string $id): bool
    {
        return in_array($id, self::IDS, true);
    }

    public static function path(string $id): string
    {
        return 'preset:'.$id;
    }

    public static function idFromPath(?string $path): ?string
    {
        if (! $path || ! str_starts_with($path, 'preset:')) {
            return null;
        }

        $id = substr($path, 7);

        return self::isValid($id) ? $id : null;
    }
}
