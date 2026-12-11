<?php

namespace App\Support;

use App\Models\Club;

/**
 * Club social links as email merge tags.
 *
 * Mirrors frontend/src/lib/socials.ts (socialHref / socialHandle) so a value
 * saved as "@handle", "handle" or a full URL resolves to the same link.
 */
class ClubSocials
{
    /** network => merge tag prefix */
    public const NETWORKS = ['instagram', 'linkedin', 'twitter', 'youtube', 'discord', 'whatsapp'];

    private const LABELS = [
        'instagram' => 'Instagram',
        'linkedin' => 'LinkedIn',
        'twitter' => 'X',
        'youtube' => 'YouTube',
        'discord' => 'Discord',
        'whatsapp' => 'WhatsApp',
    ];

    /**
     * Merge tag keys that hold URLs (escaped as attributes, not text).
     *
     * @return list<string>
     */
    public static function urlKeys(): array
    {
        return array_map(fn (string $network) => 'club_'.$network.'_url', self::NETWORKS);
    }

    /**
     * Empty defaults so unknown clubs still render cleanly.
     *
     * @return array<string, string>
     */
    public static function emptyVars(): array
    {
        $vars = [];
        foreach (self::NETWORKS as $network) {
            $vars['club_'.$network.'_url'] = '';
        }
        $vars['club_instagram_handle'] = '';
        $vars['club_socials_line'] = '';

        return $vars;
    }

    /**
     * @return array<string, string>
     */
    public static function vars(?Club $club): array
    {
        $vars = self::emptyVars();
        $socials = is_array($club?->socials) ? $club->socials : [];

        $line = [];
        foreach (self::NETWORKS as $network) {
            $raw = trim((string) ($socials[$network] ?? ''));
            if ($raw === '') {
                continue;
            }
            $vars['club_'.$network.'_url'] = self::href($network, $raw);
            $line[] = self::LABELS[$network].': '.self::handle($raw);
        }

        $instagram = trim((string) ($socials['instagram'] ?? ''));
        // Fall back to the club name so copy like "tag {{club_instagram_handle}}" still reads well.
        $vars['club_instagram_handle'] = $instagram !== '' ? self::handle($instagram) : (string) ($club?->name ?? '');
        $vars['club_socials_line'] = implode(' · ', $line);

        return $vars;
    }

    public static function href(string $network, string $value): string
    {
        $raw = trim($value);
        if ($raw === '') {
            return '';
        }
        if (preg_match('#^(https?://|mailto:)#i', $raw)) {
            return $raw;
        }

        $handle = ltrim(ltrim($raw, '@'), '/');
        $bare = preg_replace('#^https?://#i', '', $handle) ?? $handle;

        return match ($network) {
            'instagram' => 'https://instagram.com/'.$handle,
            'linkedin' => str_contains($handle, 'linkedin.com') ? 'https://'.$bare : 'https://www.linkedin.com/in/'.$handle,
            'twitter' => 'https://x.com/'.$handle,
            'youtube' => str_contains($handle, '.') ? 'https://'.$bare : 'https://www.youtube.com/@'.$handle,
            'discord' => str_contains($handle, '.') ? 'https://'.$bare : 'https://discord.gg/'.$handle,
            'whatsapp' => str_contains($handle, '.')
                ? 'https://'.$bare
                : ((($digits = preg_replace('/\D/', '', $handle)) !== '' && $digits !== null) ? 'https://wa.me/'.$digits : $raw),
            default => $raw,
        };
    }

    public static function handle(string $value): string
    {
        $raw = trim($value);
        if ($raw === '') {
            return '';
        }

        $withoutProtocol = preg_replace('#^www\.#i', '', preg_replace('#^https?://#i', '', $raw) ?? $raw) ?? $raw;
        $path = array_values(array_filter(preg_split('#[/?\#]#', $withoutProtocol) ?: [], fn ($p) => $p !== ''));
        $last = $path === [] ? $withoutProtocol : $path[count($path) - 1];
        $handle = rtrim(ltrim($last, '@'), '/');

        if ($handle === '' || str_contains($handle, '.')) {
            return rtrim($withoutProtocol, '/');
        }

        return '@'.$handle;
    }
}
