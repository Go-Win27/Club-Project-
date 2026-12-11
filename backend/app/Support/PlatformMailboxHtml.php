<?php

namespace App\Support;

/**
 * Shared HTML for Super Admin compose/reply — same markup for SMTP send and mailbox Sent copy.
 */
class PlatformMailboxHtml
{
    public static function render(
        string $bodyText,
        string $fromAddress,
        string $subject = '',
        ?string $ctaLabel = null,
        ?string $ctaUrl = null,
    ): string {
        $hasCta = filled($ctaLabel) && filled($ctaUrl);

        return view('emails.simple', [
            'eyebrow' => '',
            'title' => '',
            'body' => $bodyText,
            'body_mode' => 'mailbox',
            'ctaLabel' => $hasCta ? $ctaLabel : null,
            'ctaUrl' => $hasCta ? $ctaUrl : null,
            'preview_text' => $subject !== '' ? $subject : 'SkillCrunch Campus',
            'brand' => EmailBrand::for(null),
            'footer_tone' => 'conversational',
            'from_address' => $fromAddress,
        ])->render();
    }
}
