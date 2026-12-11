<?php

namespace App\Services;

use App\Mail\GenericHtmlMail;
use App\Models\Club;
use App\Models\Event;
use App\Models\Template;
use App\Support\EmailBrand;
use App\Support\EmailHtml;

/**
 * Single path for composing + wrapping email HTML so previews match sends.
 */
class EmailRenderService
{
    public function __construct(
        private DefaultTemplateService $defaults,
        private MergeTagService $mergeTags,
    ) {}

    /**
     * @param  array<string, mixed>|null  $theme
     * @param  array<string, string>  $vars
     */
    public function composeBody(?array $theme, ?string $bodyHtml, array $vars = []): string
    {
        if ($this->defaults->hasInvitationTheme($theme)) {
            $theme = $this->normalizeTheme($theme);
            $html = EmailHtml::compose($theme);
        } else {
            $html = (string) $bodyHtml;
        }

        $html = $this->mergeTags->render($html, $vars);

        if ($this->wantsCalendar($theme, $html)) {
            $html = EmailHtml::ensureCalendarButton(
                $html,
                (string) ($vars['google_calendar_url'] ?? ''),
                is_array($theme) ? EmailHtml::hex((string) ($theme['accent'] ?? EmailBrand::accent())) : EmailBrand::accent(),
            );
        }

        return $html;
    }

    /**
     * Calendar CTA only when the template asks for event details / a calendar link —
     * never inject it into decision or other non-dated mail.
     *
     * @param  array<string, mixed>|null  $theme
     */
    private function wantsCalendar(?array $theme, string $html): bool
    {
        if (is_array($theme)) {
            if (! empty($theme['show_details'])) {
                return true;
            }
            if (filled($theme['google_calendar_url'] ?? null)) {
                return true;
            }
        }

        return str_contains($html, 'data-sc-gcal')
            || str_contains($html, '{{google_calendar_url}}')
            || str_contains($html, 'Add to Google Calendar');
    }

    /**
     * @param  array<string, string>  $vars
     */
    public function bodyFromTemplate(Template $template, array $vars = []): string
    {
        return $this->composeBody($template->theme, $template->body_html, $vars);
    }

    /**
     * Full HTML document identical to what GenericHtmlMail sends.
     *
     * @param  array<string, string>  $vars
     */
    public function renderDocument(
        Club $club,
        string $subject,
        ?array $theme,
        ?string $bodyHtml,
        array $vars = [],
        ?Event $event = null,
    ): string {
        $inner = $this->composeBody($theme, $bodyHtml, $vars);
        $renderedSubject = trim(strip_tags($this->mergeTags->render($subject, $vars)));
        if ($renderedSubject === '') {
            $renderedSubject = 'SkillCrunch Campus';
        }

        $accent = null;
        if (is_array($theme) && filled($theme['accent'] ?? null)) {
            $accent = EmailHtml::hex((string) $theme['accent']);
        }

        return (new GenericHtmlMail(
            $renderedSubject,
            $inner,
            $club,
            $event,
            accent: $accent,
        ))->render();
    }

    /**
     * @param  array<string, string>  $vars
     */
    public function renderTemplate(Template $template, Club $club, array $vars = [], ?Event $event = null): string
    {
        return $this->renderDocument(
            $club,
            (string) ($template->subject ?: 'SkillCrunch Campus'),
            $template->theme,
            $template->body_html,
            $vars,
            $event,
        );
    }

    /**
     * @param  array<string, mixed>  $theme
     * @return array<string, mixed>
     */
    public function normalizeTheme(array $theme): array
    {
        $theme['layout'] = EmailHtml::LAYOUT;
        $theme['accent'] = EmailHtml::hex((string) ($theme['accent'] ?? EmailBrand::accent()));
        $theme['show_details'] = (bool) ($theme['show_details'] ?? false);
        if (! isset($theme['seed_revision'])) {
            $theme['seed_revision'] = DefaultTemplateService::EMAIL_SEED_REVISION;
        }

        return $theme;
    }
}
