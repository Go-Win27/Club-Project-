<?php

namespace App\Support;

class EmailHtml
{
    public const LAYOUT = 'invite-v7';

    private const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

    /**
     * Turn relative app paths into absolute FRONTEND_URL links.
     * Leave merge tags and non-http schemes (mailto:, tel:, …) alone.
     */
    public static function absoluteUrl(string $url): string
    {
        $url = trim($url);
        if ($url === '' || $url === '#') {
            return $url;
        }

        if (str_contains($url, '{{')) {
            return $url;
        }

        // mailto: / tel: / sms: / etc. — never prefix with the site origin.
        if (preg_match('#^[a-z][a-z0-9+.-]*:#i', $url)) {
            return $url;
        }

        if (str_starts_with($url, '//')) {
            return 'https:'.substr($url, 2);
        }

        return FrontendUrl::make(ltrim($url, '/'));
    }

    /**
     * @param  array<string, mixed>  $theme
     */
    public static function compose(array $theme): string
    {
        $palette = EmailBrand::theme();
        $accent = self::hex($theme['accent'] ?? $palette['accent']);
        $chipSoft = EmailBrand::softFor($accent);
        $chipDeep = EmailBrand::deepFor($accent);
        $eyebrow = trim((string) ($theme['eyebrow'] ?? ''));
        $heading = trim((string) ($theme['heading'] ?? ''));
        $intro = trim((string) ($theme['intro'] ?? ''));
        $body = trim((string) ($theme['body'] ?? ''));
        $ctaLabel = trim((string) ($theme['cta_label'] ?? ''));
        $ctaUrl = self::absoluteUrl(trim((string) ($theme['cta_url'] ?? '')));
        $secondaryLabel = trim((string) ($theme['secondary_label'] ?? ''));
        $secondaryUrl = self::absoluteUrl(trim((string) ($theme['secondary_url'] ?? '')));
        $googleCalendarUrl = trim((string) ($theme['google_calendar_url'] ?? ''));
        $showDetails = (bool) ($theme['show_details'] ?? false);

        $font = self::FONT;
        $parts = [];

        if ($eyebrow !== '') {
            $parts[] = '<p class="email-chip" style="display:inline-block;margin:0 0 12px 0;padding:4px 10px;font-size:12px;line-height:1.35;font-weight:600;letter-spacing:0.02em;color:'.e($chipDeep).';background-color:'.e($chipSoft).';border-radius:'.e($palette['button_radius']).';font-family:'.$font.';">'
                .self::inline($eyebrow).'</p>';
        }

        if ($heading !== '') {
            $parts[] = '<h1 class="email-ink email-heading" style="margin:0;padding:0;font-size:20px;line-height:1.35;font-weight:700;color:'.e($palette['ink']).';letter-spacing:-0.015em;font-family:'.$font.';">'
                .self::inline($heading).'</h1>';
        }

        if ($showDetails) {
            $meta = $theme['_meta'] ?? null;
            $parts[] = is_array($meta)
                ? self::metaRows(
                    month: (string) ($meta['starts_month'] ?? ''),
                    day: (string) ($meta['starts_day'] ?? ''),
                    dateLabel: (string) ($meta['starts_date_label'] ?? ''),
                    timeLabel: (string) ($meta['starts_time_label'] ?? ''),
                    venue: (string) ($meta['venue'] ?? ''),
                    extraRows: $meta['extra_rows'] ?? [],
                    escape: (bool) ($meta['escape'] ?? true),
                )
                : self::detailsBlock();

            if ($googleCalendarUrl === '' && ! is_array($meta)) {
                $googleCalendarUrl = '{{google_calendar_url}}';
            }
        }

        if ($googleCalendarUrl !== '') {
            $parts[] = self::calendarButton($googleCalendarUrl, $accent);
        }

        if ($intro !== '') {
            $parts[] = '<p class="email-body" style="margin:'.($heading !== '' || $showDetails ? '18px' : '0').' 0 0 0;font-size:15px;line-height:1.65;color:'.e($palette['body']).';font-family:'.$font.';">'
                .self::inline($intro).'</p>';
        } elseif ($body !== '') {
            $parts[] = '<p class="email-body" style="margin:'.($heading !== '' || $showDetails ? '18px' : '0').' 0 0 0;font-size:15px;line-height:1.65;color:'.e($palette['body']).';font-family:'.$font.';">'
                .self::inline($body).'</p>';
        }

        if ($intro !== '' && $body !== '' && $body !== $intro) {
            $parts[] = '<div class="email-body" style="margin:12px 0 0 0;font-size:15px;line-height:1.65;color:'.e($palette['body']).';font-family:'.$font.';">'
                .self::blocks($body).'</div>';
        }

        if ($ctaLabel !== '' && $ctaUrl !== '') {
            $parts[] = self::ctaButton($ctaLabel, $ctaUrl, $accent);
        }

        if ($secondaryLabel !== '' && $secondaryUrl !== '' && $secondaryUrl !== $ctaUrl) {
            $parts[] = self::secondaryLink($secondaryLabel, $secondaryUrl, $accent);
        }

        return implode("\n", $parts);
    }

    /**
     * @param  array{
     *     eyebrow?: string,
     *     title: string,
     *     starts_month?: string,
     *     starts_day?: string,
     *     starts_date_label?: string,
     *     starts_time_label?: string,
     *     venue?: string,
     *     body?: string,
     *     cta_label?: string,
     *     cta_url?: string,
     *     secondary_label?: string,
     *     secondary_url?: string,
     *     google_calendar_url?: string,
     *     accent?: string,
     *     extra_rows?: list<array{label: string, value: string}>
     * }  $opts
     */
    public static function invitation(array $opts): string
    {
        return self::compose([
            'accent' => $opts['accent'] ?? EmailBrand::accent(),
            'eyebrow' => $opts['eyebrow'] ?? '',
            'heading' => $opts['title'] ?? '',
            'intro' => $opts['body'] ?? '',
            'body' => '',
            'cta_label' => $opts['cta_label'] ?? '',
            'cta_url' => $opts['cta_url'] ?? '',
            'secondary_label' => $opts['secondary_label'] ?? '',
            'secondary_url' => $opts['secondary_url'] ?? '',
            'google_calendar_url' => $opts['google_calendar_url'] ?? '',
            'show_details' => true,
            '_meta' => [
                'starts_month' => (string) ($opts['starts_month'] ?? ''),
                'starts_day' => (string) ($opts['starts_day'] ?? ''),
                'starts_date_label' => (string) ($opts['starts_date_label'] ?? ''),
                'starts_time_label' => (string) ($opts['starts_time_label'] ?? ''),
                'venue' => (string) ($opts['venue'] ?? ''),
                'extra_rows' => $opts['extra_rows'] ?? [],
                'escape' => true,
            ],
        ]);
    }

    public static function notice(
        string $eyebrow,
        string $title,
        string $body,
        string $ctaLabel,
        string $ctaUrl,
        ?string $accent = null,
        string $secondaryLabel = '',
        string $secondaryUrl = '',
    ): string {
        return self::compose([
            'accent' => $accent ?? EmailBrand::accent(),
            'eyebrow' => $eyebrow,
            'heading' => $title,
            'intro' => $body,
            'body' => '',
            'cta_label' => $ctaLabel,
            'cta_url' => $ctaUrl,
            'secondary_label' => $secondaryLabel,
            'secondary_url' => $secondaryUrl,
            'show_details' => false,
        ]);
    }

    /**
     * Super Admin compose/reply: paragraphs for the reply, one clean blockquote for history
     * (no literal `>` / `>>` characters in HTML).
     */
    public static function mailboxNotice(
        string $body,
        string $ctaLabel = '',
        string $ctaUrl = '',
        ?string $accent = null,
        string $secondaryLabel = '',
        string $secondaryUrl = '',
    ): string {
        $parts = [self::formatMailboxBody($body)];
        $accentHex = self::hex($accent ?? EmailBrand::accent());

        if (trim($ctaLabel) !== '' && trim($ctaUrl) !== '') {
            $parts[] = self::ctaButton($ctaLabel, self::absoluteUrl($ctaUrl), $accentHex);
        }
        if (trim($secondaryLabel) !== '' && trim($secondaryUrl) !== '' && $secondaryUrl !== $ctaUrl) {
            $parts[] = self::secondaryLink($secondaryLabel, self::absoluteUrl($secondaryUrl), $accentHex);
        }

        return implode("\n", array_filter($parts));
    }

    /** Split plain reply + "On … wrote:" quote into readable HTML. */
    public static function formatMailboxBody(string $text): string
    {
        $text = str_replace(["\r\n", "\r"], "\n", trim($text));
        if ($text === '') {
            return '';
        }

        $font = self::FONT;
        $palette = EmailBrand::theme();
        $reply = $text;
        $quoteHeader = null;
        $quoteBody = null;

        if (preg_match('/^(.*?)\n+(On .+ wrote:)\n([\s\S]*)$/i', $text, $m)) {
            $reply = trim($m[1]);
            $quoteHeader = trim($m[2]);
            $quoteBody = $m[3];
        }

        $parts = [];
        if ($reply !== '') {
            $parts[] = '<div class="email-body" style="margin:0;font-size:15px;line-height:1.65;color:'.e($palette['body']).';font-family:'.$font.';">'
                .self::blocks($reply).'</div>';
        }

        if ($quoteHeader !== null) {
            $cleanLines = [];
            foreach (preg_split("/\n/", (string) $quoteBody) ?: [] as $line) {
                // Drop nested quote markers and stop if deeper history slipped in.
                if (preg_match('/^>>/', $line)) {
                    break;
                }
                $cleanLines[] = preg_replace('/^> ?/', '', $line) ?? $line;
            }
            $clean = trim(implode("\n", $cleanLines));
            // One more pass in case the quoted mail itself had an attribution block.
            $clean = InboundEmailHtml::stripQuotedHistory($clean);

            $parts[] = '<p style="margin:'.($reply !== '' ? '20px' : '0').' 0 8px 0;font-size:13px;line-height:1.5;color:'.e($palette['muted']).';font-family:'.$font.';">'
                .e($quoteHeader).'</p>';
            if ($clean !== '') {
                $parts[] = '<blockquote style="margin:0;padding:10px 0 10px 14px;border-left:3px solid '.e($palette['line']).';color:'.e($palette['muted']).';font-size:14px;line-height:1.55;font-family:'.$font.';">'
                    .self::blocks($clean).'</blockquote>';
            }
        }

        return implode("\n", $parts);
    }

    /**
     * @return list<string>
     */
    public static function mergeFieldsFrom(string $subject, array $theme, string $bodyHtml = ''): array
    {
        $haystack = $subject.' '.($theme['eyebrow'] ?? '').' '.($theme['heading'] ?? '').' '.($theme['intro'] ?? '').' '.($theme['body'] ?? '').' '.($theme['cta_url'] ?? '').' '.($theme['secondary_url'] ?? '').' '.$bodyHtml;
        preg_match_all('/\{\{([a-z0-9_]+)\}\}/i', $haystack, $matches);

        $fields = array_values(array_unique($matches[1] ?? []));

        if (! empty($theme['show_details'])) {
            $fields = array_values(array_unique([
                ...$fields,
                'starts_month',
                'starts_day',
                'starts_date_label',
                'starts_time_label',
                'venue',
                'google_calendar_url',
            ]));
        }

        return $fields;
    }

    public static function hex(string $value): string
    {
        $value = trim($value);
        if (preg_match('/^#?[0-9a-fA-F]{6}$/', $value)) {
            return str_starts_with($value, '#') ? strtolower($value) : '#'.strtolower($value);
        }

        return EmailBrand::accent();
    }

    private static function detailsBlock(): string
    {
        return self::metaRows(
            month: '{{starts_month}}',
            day: '{{starts_day}}',
            dateLabel: '{{starts_date_label}}',
            timeLabel: '{{starts_time_label}}',
            venue: '{{venue}}',
            escape: false,
        );
    }

    /**
     * @param  list<array{label: string, value: string}>  $extraRows
     */
    private static function metaRows(
        string $month,
        string $day,
        string $dateLabel,
        string $timeLabel,
        string $venue,
        array $extraRows = [],
        bool $escape = true,
    ): string {
        $font = self::FONT;
        $palette = EmailBrand::theme();
        $monthOut = $escape ? e($month !== '' ? $month : '—') : ($month !== '' ? $month : '—');
        $dayOut = $escape ? e($day !== '' ? $day : '–') : ($day !== '' ? $day : '–');
        $dateOut = $escape ? e($dateLabel !== '' ? $dateLabel : 'Date TBA') : ($dateLabel !== '' ? $dateLabel : 'Date TBA');
        $timeOut = $escape ? e($timeLabel) : $timeLabel;
        $venueOut = $escape ? e($venue !== '' ? $venue : 'Venue TBA') : ($venue !== '' ? $venue : 'Venue TBA');

        $calendar = '<td width="44" valign="top" style="width:44px;padding:0 14px 0 0;">'
            .'<table role="presentation" width="40" border="0" cellspacing="0" cellpadding="0" class="email-rule" style="width:40px;border:1px solid '.e($palette['line']).';border-radius:8px;overflow:hidden;">'
            .'<tr><td align="center" bgcolor="'.e($palette['muted']).'" style="background-color:'.e($palette['muted']).';padding:4px 2px;font-size:8px;font-weight:700;letter-spacing:0.6px;color:#ffffff;line-height:1;font-family:'.$font.';">'.$monthOut.'</td></tr>'
            .'<tr><td align="center" class="email-card email-ink" bgcolor="'.e($palette['surface']).'" style="background-color:'.e($palette['surface']).';padding:6px 2px 7px 2px;font-size:16px;font-weight:700;color:'.e($palette['ink']).';line-height:1;font-family:'.$font.';">'.$dayOut.'</td></tr>'
            .'</table></td>';

        $dateCell = '<td valign="middle" style="padding:0;font-family:'.$font.';">'
            .'<div class="email-ink" style="font-size:15px;font-weight:700;color:'.e($palette['ink']).';line-height:1.3;">'.$dateOut.'</div>';
        if ($timeOut !== '') {
            $dateCell .= '<div class="email-muted" style="margin-top:2px;font-size:13px;color:'.e($palette['muted']).';line-height:1.35;">'.$timeOut.'</div>';
        }
        $dateCell .= '</td>';

        $pin = self::locationPinCell();

        $venueCell = '<td valign="middle" style="padding:0;font-family:'.$font.';">'
            .'<div class="email-ink" style="font-size:15px;font-weight:700;color:'.e($palette['ink']).';line-height:1.3;">'.$venueOut.'</div>'
            .'</td>';

        $inner = '<tr>'.$calendar.$dateCell.'</tr>'
            .'<tr><td colspan="2" style="height:14px;line-height:14px;font-size:0;">&nbsp;</td></tr>'
            .'<tr>'.$pin.$venueCell.'</tr>';

        foreach ($extraRows as $row) {
            $label = e((string) ($row['label'] ?? ''));
            $value = e((string) ($row['value'] ?? ''));
            if ($label === '' || $value === '') {
                continue;
            }
            $inner .= '<tr><td colspan="2" style="height:14px;line-height:14px;font-size:0;">&nbsp;</td></tr>';
            $inner .= '<tr><td colspan="2" style="padding:0;font-family:'.$font.';">'
                .'<div class="email-muted" style="font-size:11px;font-weight:600;color:'.e($palette['muted']).';letter-spacing:0.3px;text-transform:uppercase;">'.$label.'</div>'
                .'<div class="email-ink" style="margin-top:2px;font-size:15px;font-weight:600;color:'.e($palette['ink']).';">'.$value.'</div>'
                .'</td></tr>';
        }

        return '<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="margin:0;width:100%;">'
            .'<tr><td class="email-rule" style="padding:20px 0 0 0;border-top:1px solid '.e($palette['line']).';">'
            .'<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0">'.$inner.'</table>'
            .'</td></tr>'
            .'<tr><td class="email-rule" style="padding:20px 0 0 0;border-bottom:1px solid '.e($palette['line']).';font-size:0;line-height:0;">&nbsp;</td></tr>'
            .'</table>';
    }

    public const LOCATION_PIN_PLACEHOLDER = '__SC_LOCATION_PIN__';

    private static function locationPinCell(): string
    {
        $line = e(EmailBrand::theme()['line']);

        return '<td width="44" valign="top" style="width:44px;padding:0 14px 0 0;">'
            .'<table role="presentation" width="40" border="0" cellspacing="0" cellpadding="0" class="email-rule" style="width:40px;height:40px;border:1px solid '.$line.';border-radius:8px;">'
            .'<tr><td align="center" valign="middle" height="40" style="height:40px;padding:0;">'
            .'<img src="'.self::LOCATION_PIN_PLACEHOLDER.'" width="20" height="20" alt="Location" border="0" style="display:block;width:20px;height:20px;border:0;outline:none;">'
            .'</td></tr></table></td>';
    }

    public static function locationPinPath(): ?string
    {
        $path = resource_path('images/email/location-pin.png');

        return is_file($path) ? $path : null;
    }

    /**
     * Swap the location pin placeholder for a CID-embedded image (inbox-safe).
     */
    public static function resolveLocationPins(string $html, mixed $message = null): string
    {
        if (! str_contains($html, self::LOCATION_PIN_PLACEHOLDER)) {
            return $html;
        }

        $path = self::locationPinPath();
        if (! $path) {
            return str_replace(self::LOCATION_PIN_PLACEHOLDER, '', $html);
        }

        if (is_object($message) && method_exists($message, 'embed')) {
            return str_replace(self::LOCATION_PIN_PLACEHOLDER, $message->embed($path), $html);
        }

        return str_replace(
            self::LOCATION_PIN_PLACEHOLDER,
            'data:image/png;base64,'.base64_encode((string) file_get_contents($path)),
            $html,
        );
    }

    private static function ctaButton(string $label, string $url, string $accent): string
    {
        $href = e(self::absoluteUrl($url));
        $bg = e($accent);
        $radius = e(EmailBrand::theme()['button_radius']);
        $font = self::FONT;
        // Platform pill button — matches --radius-btn / .btn-primary.
        $linkStyle = 'display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;letter-spacing:0.01em;line-height:1.25;color:#ffffff;text-decoration:none;text-align:center;font-family:'.$font.';border-radius:'.$radius.';';

        return '<table role="presentation" border="0" cellspacing="0" cellpadding="0" style="margin:24px 0 0 0;">'
            .'<tr><td align="center" bgcolor="'.$bg.'" style="background-color:'.$bg.';border-radius:'.$radius.';">'
            .'<a class="email-cta-text" href="'.$href.'" target="_blank" rel="noopener noreferrer" style="'.$linkStyle.'">'
            .e($label).'</a></td></tr></table>';
    }

    /**
     * Compact outline button that opens Google Calendar’s “add event” template.
     */
    public static function calendarButton(string $url, ?string $accent = null): string
    {
        $href = e(self::absoluteUrl($url));
        $color = e(self::hex($accent ?? EmailBrand::accent()));
        $radius = e(EmailBrand::theme()['button_radius']);
        $font = self::FONT;

        return '<table role="presentation" border="0" cellspacing="0" cellpadding="0" data-sc-gcal="1" style="margin:16px 0 0 0;">'
            .'<tr><td align="center" class="email-rule" style="border-radius:'.$radius.';border:1px solid '.$color.';">'
            .'<a class="email-link" href="'.$href.'" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:10px 20px;font-size:13px;font-weight:600;letter-spacing:0.01em;line-height:1.25;color:'.$color.';text-decoration:none;text-align:center;font-family:'.$font.';border-radius:'.$radius.';">'
            .'Add to Google Calendar</a></td></tr></table>';
    }

    /**
     * Ensure dated emails always include a working Google Calendar CTA when a URL is available.
     */
    public static function ensureCalendarButton(string $html, string $googleCalendarUrl, ?string $accent = null): string
    {
        $googleCalendarUrl = trim($googleCalendarUrl);
        if ($googleCalendarUrl === '' || ! str_contains($googleCalendarUrl, 'calendar.google.com')) {
            return $html;
        }

        if (str_contains($html, 'Add to Google Calendar') && str_contains($html, 'calendar.google.com')) {
            return $html;
        }

        // Prefer placing the button after the details block separator.
        $button = self::calendarButton($googleCalendarUrl, $accent);
        if (str_contains($html, 'data-sc-gcal="1"')) {
            return preg_replace('/<table\b[^>]*\bdata-sc-gcal="1"[^>]*>.*?<\/table>/is', $button, $html, 1) ?? ($html."\n".$button);
        }

        return $html."\n".$button;
    }

    private static function secondaryLink(string $label, string $url, string $accent): string
    {
        $href = e(self::absoluteUrl($url));
        $color = e($accent);
        $faint = e(EmailBrand::theme()['faint']);
        $displayUrl = self::displayUrl(self::absoluteUrl($url));
        $font = self::FONT;

        return '<p style="margin:16px 0 0 0;font-size:14px;line-height:1.45;font-family:'.$font.';">'
            .'<a class="email-link" href="'.$href.'" target="_blank" rel="noopener noreferrer" style="color:'.$color.';text-decoration:none;font-weight:600;">'
            .e($label).'</a></p>'
            .'<p class="email-faint" style="margin:6px 0 0 0;font-size:12px;line-height:1.45;color:'.$faint.';font-family:'.$font.';word-break:break-all;">'
            .'<a class="email-faint" href="'.$href.'" target="_blank" rel="noopener noreferrer" style="color:'.$faint.';text-decoration:underline;">'
            .e($displayUrl).'</a></p>';
    }

    private static function displayUrl(string $url): string
    {
        if (str_contains($url, '{{')) {
            return $url;
        }

        if (preg_match('#^mailto:(.+)$#i', $url, $m)) {
            return rawurldecode(explode('?', $m[1], 2)[0]);
        }

        if (preg_match('#^tel:(.+)$#i', $url, $m)) {
            return rawurldecode($m[1]);
        }

        $stripped = preg_replace('#^https?://#i', '', $url) ?? $url;

        return rtrim($stripped, '/') !== '' ? rtrim($stripped, '/') : $url;
    }

    private static function inline(string $text): string
    {
        return nl2br(e($text), false);
    }

    private static function blocks(string $text): string
    {
        $chunks = preg_split("/\n{2,}/", $text) ?: [$text];
        $html = [];

        foreach ($chunks as $chunk) {
            $chunk = trim($chunk);
            if ($chunk === '') {
                continue;
            }
            $html[] = '<p style="margin:0 0 10px 0;">'.self::inline($chunk).'</p>';
        }

        return implode('', $html);
    }
}
