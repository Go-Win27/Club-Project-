<?php

namespace App\Services;

use App\Support\ClubSocials;

class MergeTagService
{
    /** @var list<string> */
    private const URL_KEYS = [
        'ticket_url',
        'event_url',
        'verify_url',
        'attend_url',
        'google_calendar_url',
        'club_url',
        'club_website',
        'club_logo_url',
        'qr_url',
        'approve_url',
        'letter_url',
    ];

    public function render(?string $html, array $vars): string
    {
        $html = $html ?? '';

        $urlKeys = [...self::URL_KEYS, ...ClubSocials::urlKeys()];

        foreach ($vars as $key => $value) {
            $replacement = in_array((string) $key, $urlKeys, true)
                ? $this->escapeUrl((string) $value)
                : e((string) $value);
            $html = str_replace('{{'.$key.'}}', $replacement, $html);
        }

        $html = preg_replace('/\{\{[a-z0-9_]+\}\}/i', '', $html) ?? $html;

        // Drop Google Calendar CTA when the href never resolved to a Google Calendar link.
        if (! preg_match('/href="[^"]*calendar\.google\.com/i', $html)) {
            $html = preg_replace('/<table\b[^>]*\bdata-sc-gcal="1"[^>]*>.*?<\/table>/is', '', $html) ?? $html;
            $html = preg_replace('/<!--sc-gcal-start-->.*?<!--sc-gcal-end-->/s', '', $html) ?? $html;
        }

        return $this->dropEmptyLinks($html);
    }

    /**
     * Remove composed CTA buttons / secondary links whose URL merged to empty
     * (e.g. {{club_instagram_url}} for a club with no Instagram) instead of
     * sending a dead button.
     */
    private function dropEmptyLinks(string $html): string
    {
        $html = preg_replace(
            '#<table\b[^>]*>\s*<tr><td\b[^>]*>\s*<a class="email-cta-text" href=""[^>]*>.*?</a></td></tr></table>#is',
            '',
            $html,
        ) ?? $html;

        return preg_replace(
            '#<p\b[^>]*><a class="email-link" href=""[^>]*>.*?</a></p><p class="email-faint"[^>]*><a class="email-faint" href=""[^>]*>.*?</a></p>#is',
            '',
            $html,
        ) ?? $html;
    }

    public function eventVars(array $extra = []): array
    {
        return array_merge([
            'participant_name' => '',
            'event_name' => '',
            'club_name' => '',
            'ticket_code' => '',
            'ticket_url' => '',
            'event_url' => '',
            'verify_url' => '',
            'attend_url' => '',
            'google_calendar_url' => '',
            'venue' => '',
            'starts_at' => '',
            'starts_month' => '',
            'starts_day' => '',
            'starts_date_label' => '',
            'starts_time_label' => '',
            'qr_url' => '',
            'college_name' => '',
            'club_tagline' => '',
            'club_logo_url' => '',
            'club_url' => '',
            'club_website' => '',
            'faculty_name' => '',
            'faculty_designation' => '',
            'sponsor_name' => '',
            'sponsor_names' => '',
            'sponsors_line' => '',
            'sponsor_contact_name' => '',
            'approve_url' => '',
            'letter_url' => '',
            'otp' => '',
            'college_clause' => '',
            'venue_clause' => '',
            ...ClubSocials::emptyVars(),
        ], $extra);
    }

    /**
     * Escape URLs for HTML attributes without mangling query strings beyond & → &amp;.
     */
    private function escapeUrl(string $url): string
    {
        return htmlspecialchars($url, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8', false);
    }
}
