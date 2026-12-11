<?php

namespace App\Support;

use App\Models\Certificate;
use App\Models\Club;
use App\Models\Event;
use App\Models\Letter;
use App\Models\Registration;

class EmailBrand
{
    /** @deprecated Use theme()['accent'] — kept for call sites / tests. */
    public const ACCENT = '#3d4fb2';

    /**
     * Platform UI–aligned email palette (env-overridable via config/email_theme.php).
     *
     * @return array{
     *     accent: string,
     *     accent_deep: string,
     *     accent_soft: string,
     *     canvas: string,
     *     surface: string,
     *     ink: string,
     *     body: string,
     *     muted: string,
     *     faint: string,
     *     line: string,
     *     footer_bg: string,
     *     button_radius: string,
     *     card_radius: string,
     *     badge_radius: string
     * }
     */
    public static function theme(): array
    {
        $defaults = [
            'accent' => self::ACCENT,
            'accent_deep' => '#2a378a',
            'accent_soft' => '#eef0fb',
            'canvas' => '#f7f8fc',
            'surface' => '#ffffff',
            'ink' => '#1a1d2e',
            'body' => '#3a3f55',
            'muted' => '#6b7190',
            'faint' => '#8b91a8',
            'line' => '#e6e8f2',
            'footer_bg' => '#f0f2f8',
            'button_radius' => '999px',
            'card_radius' => '16px',
            'badge_radius' => '10px',
        ];

        $configured = config('email_theme', []);
        $theme = [];

        foreach ($defaults as $key => $fallback) {
            $value = is_array($configured) ? ($configured[$key] ?? $fallback) : $fallback;
            $theme[$key] = is_string($value) && trim($value) !== '' ? trim($value) : $fallback;
        }

        $theme['accent'] = self::normalizeHex($theme['accent'], $defaults['accent']);
        $theme['accent_deep'] = self::normalizeHex($theme['accent_deep'], $defaults['accent_deep']);
        $theme['accent_soft'] = self::normalizeHex($theme['accent_soft'], $defaults['accent_soft']);
        $theme['canvas'] = self::normalizeHex($theme['canvas'], $defaults['canvas']);
        $theme['surface'] = self::normalizeHex($theme['surface'], $defaults['surface']);
        $theme['ink'] = self::normalizeHex($theme['ink'], $defaults['ink']);
        $theme['body'] = self::normalizeHex($theme['body'], $defaults['body']);
        $theme['muted'] = self::normalizeHex($theme['muted'], $defaults['muted']);
        $theme['faint'] = self::normalizeHex($theme['faint'], $defaults['faint']);
        $theme['line'] = self::normalizeHex($theme['line'], $defaults['line']);
        $theme['footer_bg'] = self::normalizeHex($theme['footer_bg'], $defaults['footer_bg']);

        return $theme;
    }

    public static function accent(): string
    {
        return self::theme()['accent'];
    }

    /**
     * Meta + CSS for outbound email &lt;head&gt;.
     * Kept in PHP (not Blade-in-&lt;style&gt;) so editors don't flag valid Blade as invalid CSS.
     */
    public static function headStyles(?string $accent = null): string
    {
        $t = self::theme();
        $linkAccent = self::normalizeHex(
            is_string($accent) && trim($accent) !== '' ? $accent : $t['accent'],
            $t['accent'],
        );

        $css = <<<CSS
:root { color-scheme: light dark; }
body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
img { -ms-interpolation-mode: bicubic; border: 0; outline: none; text-decoration: none; }
a { text-decoration: none; }

.email-bg { background-color: {$t['canvas']} !important; }
.email-card { background-color: {$t['surface']} !important; border: 1px solid {$t['line']} !important; }
.email-ink { color: {$t['ink']} !important; }
.email-body { color: {$t['body']} !important; }
.email-muted { color: {$t['muted']} !important; }
.email-faint { color: {$t['faint']} !important; }
.email-rule { border-color: {$t['line']} !important; }
.email-link { color: {$linkAccent}; }
.email-footer-bg { background-color: {$t['footer_bg']} !important; }

@media (prefers-color-scheme: dark) {
  .email-bg { background-color: #0f1115 !important; }
  .email-card { background-color: #1a1d24 !important; border-color: #2d3139 !important; }
  .email-ink { color: #e8eaed !important; }
  .email-body { color: #c4c7c5 !important; }
  .email-muted { color: #9aa0a6 !important; }
  .email-faint { color: #80868b !important; }
  .email-rule { border-color: #2d3139 !important; }
  .email-footer-bg { background-color: #14171e !important; }
  .email-cta-text { color: #ffffff !important; }
}

@media only screen and (max-width: 620px) {
  .email-shell { padding: 20px 12px 28px 12px !important; }
  .email-pad { padding: 28px 24px !important; }
  .email-footer-pad { padding: 18px 24px 20px 24px !important; }
  .email-heading { font-size: 18px !important; line-height: 1.35 !important; }
}
CSS;

        return '<meta name="color-scheme" content="light dark">'
            .'<meta name="supported-color-schemes" content="light dark">'
            .'<style type="text/css">'.$css.'</style>'
            .'<!--[if mso]><style type="text/css">'
            .'body, table, td, a, p, h1, h2, span { font-family: Arial, Helvetica, sans-serif !important; }'
            .'</style><![endif]-->';
    }

    /** Soft chip fill derived from a CTA accent (or platform soft when accent matches theme). */
    public static function softFor(string $accent): string
    {
        $theme = self::theme();
        $accent = self::normalizeHex($accent, $theme['accent']);
        if (strcasecmp($accent, $theme['accent']) === 0) {
            return $theme['accent_soft'];
        }

        return self::mixHex($accent, '#ffffff', 0.88);
    }

    /** Chip text / deep emphasis derived from a CTA accent. */
    public static function deepFor(string $accent): string
    {
        $theme = self::theme();
        $accent = self::normalizeHex($accent, $theme['accent']);
        if (strcasecmp($accent, $theme['accent']) === 0) {
            return $theme['accent_deep'];
        }

        return self::mixHex($accent, '#000000', 0.28);
    }

    /** Mix two #rrggbb colors; $amount is weight of $toward (0–1). */
    public static function mixHex(string $from, string $toward, float $amount): string
    {
        $from = self::normalizeHex($from, self::ACCENT);
        $toward = self::normalizeHex($toward, '#ffffff');
        $amount = max(0.0, min(1.0, $amount));

        $fr = hexdec(substr($from, 1, 2));
        $fg = hexdec(substr($from, 3, 2));
        $fb = hexdec(substr($from, 5, 2));
        $tr = hexdec(substr($toward, 1, 2));
        $tg = hexdec(substr($toward, 3, 2));
        $tb = hexdec(substr($toward, 5, 2));

        $r = (int) round($fr + ($tr - $fr) * $amount);
        $g = (int) round($fg + ($tg - $fg) * $amount);
        $b = (int) round($fb + ($tb - $fb) * $amount);

        return sprintf('#%02x%02x%02x', $r, $g, $b);
    }

    /**
     * @return array{
     *     club_name: ?string,
     *     club_logo_url: ?string,
     *     club_logo_path: ?string,
     *     club_tagline: ?string,
     *     college_name: ?string,
     *     club_initials: string,
     *     accent: string
     * }
     */
    public static function for(?Club $club): array
    {
        $name = $club?->name;

        return [
            'club_name' => $name,
            // Prefer public CDN URL when reachable; otherwise Blade embeds club_logo_path via CID.
            'club_logo_url' => MediaUrl::forEmail($club?->logo_path),
            'club_logo_path' => MediaUrl::localFile($club?->logo_path),
            'club_tagline' => $club?->tagline,
            'college_name' => $club?->college_name,
            'club_initials' => self::initials($name),
            'accent' => self::accent(),
        ];
    }

    /**
     * @param  array<string, mixed>  $vars
     * @return array<string, mixed>
     */
    public static function resolve(array $vars): array
    {
        if (isset($vars['brand']) && is_array($vars['brand']) && $vars['brand'] !== []) {
            $brand = $vars['brand'] + self::for(null);
            if (! isset($vars['brand']['accent']) || ! is_string($vars['brand']['accent']) || trim($vars['brand']['accent']) === '') {
                $brand['accent'] = self::accent();
            } else {
                $brand['accent'] = self::normalizeHex($vars['brand']['accent'], self::accent());
            }

            return $brand;
        }

        $club = $vars['club'] ?? null;

        if (! $club instanceof Club && isset($vars['letter']) && $vars['letter'] instanceof Letter) {
            $club = $vars['letter']->club;
        }

        if (! $club instanceof Club && isset($vars['event']) && $vars['event'] instanceof Event) {
            $club = $vars['event']->club;
        }

        if (! $club instanceof Club && isset($vars['registration']) && $vars['registration'] instanceof Registration) {
            $club = $vars['registration']->event?->club;
        }

        if (! $club instanceof Club && isset($vars['certificate']) && $vars['certificate'] instanceof Certificate) {
            $club = $vars['certificate']->registration?->event?->club;
        }

        return self::for($club instanceof Club ? $club : null);
    }

    public static function initials(?string $name): string
    {
        $parts = preg_split('/\s+/', trim((string) $name)) ?: [];
        $letters = '';

        foreach (array_slice(array_values(array_filter($parts)), 0, 2) as $part) {
            $letters .= mb_strtoupper(mb_substr($part, 0, 1));
        }

        return $letters !== '' ? $letters : 'SC';
    }

    public static function normalizeHex(string $value, string $fallback): string
    {
        $value = trim($value);
        if (preg_match('/^#?[0-9a-fA-F]{6}$/', $value)) {
            return str_starts_with($value, '#') ? strtolower($value) : '#'.strtolower($value);
        }

        return $fallback;
    }
}
