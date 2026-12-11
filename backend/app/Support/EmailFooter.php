<?php

namespace App\Support;

class EmailFooter
{
    /**
     * @param  array{
     *     tone?: 'transactional'|'conversational',
     *     from_address?: string|null,
     *     reply_to_address?: string|null,
     *     reply_to_club_name?: string|null,
     * }  $options
     */
    public static function render(?string $clubName = null, ?string $homeUrl = null, array $options = []): string
    {
        $homeUrl = $homeUrl ?: FrontendUrl::make('/');
        $supportUrl = FrontendUrl::make('support');
        $privacyUrl = FrontendUrl::make('privacy');
        $termsUrl = FrontendUrl::make('terms');
        $grievanceUrl = FrontendUrl::make('grievance');
        $clubName = trim((string) $clubName);
        $showClubLine = $clubName !== '' && strcasecmp($clubName, 'SkillCrunch Campus') !== 0;
        $year = date('Y');
        $font = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
        $theme = EmailBrand::theme();

        $tone = ($options['tone'] ?? 'transactional') === 'conversational'
            ? 'conversational'
            : 'transactional';
        $fromAddress = strtolower(trim((string) ($options['from_address'] ?? config('mail.from.address', ''))));
        $replyTo = strtolower(trim((string) ($options['reply_to_address'] ?? '')));
        $replyClub = trim((string) ($options['reply_to_club_name'] ?? $clubName));
        $isNoReply = self::isNoReplyAddress($fromAddress);
        $hasClubReply = $replyTo !== ''
            && filter_var($replyTo, FILTER_VALIDATE_EMAIL)
            && ! self::isNoReplyAddress($replyTo);

        $navLink = 'font-size:12px;font-weight:600;color:'.$theme['accent'].';text-decoration:none;';
        $legalLink = 'font-size:11px;font-weight:500;color:'.$theme['muted'].';text-decoration:none;';
        $navSep = 'color:'.$theme['line'].';font-size:12px;';
        $legalSep = 'color:'.$theme['line'].';font-size:11px;';
        $muted = 'margin:14px 0 0 0;font-size:12px;line-height:1.55;color:'.$theme['muted'].';font-family:'.$font.';';
        $disclaimer = 'margin:8px 0 0 0;font-size:11px;line-height:1.55;color:'.$theme['faint'].';font-family:'.$font.';';
        $legalRow = 'margin:12px 0 0 0;line-height:1.5;font-family:'.$font.';';
        $copy = 'margin:8px 0 0 0;font-size:11px;line-height:1.45;color:'.$theme['faint'].';font-family:'.$font.';';

        $nav = self::navLink($homeUrl, 'Discover events', $navLink)
            .'<span style="'.$navSep.'">&nbsp;&nbsp;·&nbsp;&nbsp;</span>'
            .self::navLink($supportUrl, 'Support', $navLink);

        $legal = self::navLink($privacyUrl, 'Privacy', $legalLink, 'email-muted')
            .'<span style="'.$legalSep.'">&nbsp;&nbsp;·&nbsp;&nbsp;</span>'
            .self::navLink($termsUrl, 'Terms', $legalLink, 'email-muted')
            .'<span style="'.$legalSep.'">&nbsp;&nbsp;·&nbsp;&nbsp;</span>'
            .self::navLink($grievanceUrl, 'Grievance', $legalLink, 'email-muted');

        if ($tone === 'conversational') {
            if ($showClubLine) {
                $attribution = '<p class="email-muted" style="'.$muted.'">Sent on behalf of <span class="email-ink" style="color:'.$theme['body'].';font-weight:600;">'.e($clubName).'</span> by SkillCrunch Campus.</p>';
            } else {
                $attribution = '<p class="email-muted" style="'.$muted.'">Sent by the SkillCrunch Campus team.</p>';
            }

            if ($hasClubReply) {
                $who = $replyClub !== '' ? e($replyClub) : 'the club';
                $note = '<p class="email-faint" style="'.$disclaimer.'">Reply to this email to reach '.$who.' at <span style="color:'.$theme['muted'].';">'.e($replyTo).'</span>.</p>';
            } elseif ($isNoReply) {
                $note = '<p class="email-faint" style="'.$disclaimer.'">This address does not accept replies. For help, visit Support or email support@skillcrunch.in.</p>';
            } else {
                $note = '';
            }
        } else {
            if ($showClubLine) {
                $attribution = '<p class="email-muted" style="'.$muted.'">This message was sent on behalf of <span class="email-ink" style="color:'.$theme['body'].';font-weight:600;">'.e($clubName).'</span> using SkillCrunch Campus.</p>';
            } else {
                $attribution = '<p class="email-muted" style="'.$muted.'">This message was sent by SkillCrunch Campus.</p>';
            }

            if ($hasClubReply) {
                $who = $replyClub !== '' ? e($replyClub) : 'the organising club';
                $note = '<p class="email-faint" style="'.$disclaimer.'">Questions about this email? Reply directly — your message goes to '.$who.' at <span style="color:'.$theme['muted'].';">'.e($replyTo).'</span>.</p>';
            } elseif ($isNoReply) {
                $note = '<p class="email-faint" style="'.$disclaimer.'">This is an automated transactional email. Replies to this address are not monitored. If you were not expecting this message, you can safely ignore it.</p>';
            } else {
                $note = '<p class="email-faint" style="'.$disclaimer.'">This is an automated message from SkillCrunch Campus. You can reply to this email — our team monitors this inbox.</p>';
            }
        }

        return '<tr><td class="email-footer-bg email-rule email-footer-pad" style="padding:20px 44px 22px 44px;background-color:'.$theme['footer_bg'].';border-top:1px solid '.$theme['line'].';">'
            .'<table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="width:100%;">'
            .'<tr><td style="padding:0;font-family:'.$font.';">'
            .'<div class="email-muted" style="font-size:13px;font-weight:700;color:'.$theme['muted'].';letter-spacing:-0.01em;line-height:1.3;">SkillCrunch Campus</div>'
            .'<div style="margin-top:8px;line-height:1.6;">'.$nav.'</div>'
            .$attribution
            .$note
            .'<div class="email-muted" style="'.$legalRow.'">'.$legal.'</div>'
            .'<p class="email-faint" style="'.$copy.'">© '.e($year).' SkillCrunch Campus. All rights reserved.</p>'
            .'</td></tr></table></td></tr>';
    }

    public static function isNoReplyAddress(?string $address): bool
    {
        $address = strtolower(trim((string) $address));
        if ($address === '') {
            return true;
        }

        $local = strstr($address, '@', true) ?: $address;

        return in_array($local, ['no-reply', 'noreply', 'donotreply', 'do-not-reply'], true);
    }

    private static function navLink(string $url, string $label, string $style, string $class = 'email-link'): string
    {
        return '<a class="'.e($class).'" href="'.e($url).'" target="_blank" rel="noopener noreferrer" style="'.$style.'">'.e($label).'</a>';
    }
}
