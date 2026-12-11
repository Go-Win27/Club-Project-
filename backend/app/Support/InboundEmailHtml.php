<?php

namespace App\Support;

/**
 * Prepare inbound HTML email for safe reading in Super Admin.
 * Keeps layout/CSS (needed for marketing mail) but strips scripts and handlers.
 */
class InboundEmailHtml
{
    public static function forReader(string $html): string
    {
        if (trim($html) === '') {
            return '';
        }

        $html = preg_replace('#<script\b[^>]*>.*?</script>#is', '', $html) ?? $html;
        $html = preg_replace('#<iframe\b[^>]*>.*?</iframe>#is', '', $html) ?? $html;
        $html = preg_replace('#<object\b[^>]*>.*?</object>#is', '', $html) ?? $html;
        $html = preg_replace('#<embed\b[^>]*/?>#is', '', $html) ?? $html;
        $html = preg_replace('#<form\b[^>]*>.*?</form>#is', '', $html) ?? $html;
        $html = preg_replace('/\son\w+\s*=\s*("|\').*?\1/iu', '', $html) ?? $html;
        $html = preg_replace('/\son\w+\s*=\s*[^\s>]+/iu', '', $html) ?? $html;
        $html = preg_replace('/javascript\s*:/i', '', $html) ?? $html;
        $html = preg_replace('/(href|src)\s*=\s*("|\')\s*data:/i', '$1=$2#blocked-', $html) ?? $html;

        if (! preg_match('/<base\b/i', $html)) {
            $base = '<base target="_blank" rel="noopener noreferrer">';
            if (preg_match('/<head[^>]*>/i', $html)) {
                $html = preg_replace('/<head[^>]*>/i', '$0'.$base, $html, 1) ?? ($base.$html);
            } else {
                $html = $base.$html;
            }
        }

        if (! preg_match('/<html[\s>]/i', $html)) {
            $html = '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>'.$html.'</body></html>';
        }

        $chrome = '<style data-sc-reader>'
            .'html{margin:0!important;padding:0!important;height:auto!important;min-height:0!important;background:#f8f9fb!important;}'
            .'body{margin:0!important;padding:28px 28px 32px 28px!important;height:auto!important;min-height:0!important;overflow:hidden!important;'
            .'background:transparent!important;color:#202124!important;'
            ."font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif!important;"
            .'font-size:15px!important;line-height:1.65!important;-webkit-text-size-adjust:100%;}'
            .'img{max-width:100%;height:auto;}'
            .'blockquote{margin:16px 0!important;padding:12px 0 12px 16px!important;border-left:3px solid #dadce0!important;color:#5f6368!important;}'
            .'@media only screen and (max-width:620px){body{padding:20px 18px 24px 18px!important;}}'
            .'</style>';
        if (preg_match('/<\/head>/i', $html)) {
            $html = preg_replace('/<\/head>/i', $chrome.'</head>', $html, 1) ?? ($html.$chrome);
        } else {
            $html = $chrome.$html;
        }

        return $html;
    }

    /**
     * Plain text of only the latest message — strips prior quote history so replies
     * don't stack as > >> >>>.
     */
    public static function forReplyQuote(?string $bodyText, ?string $bodyHtml = null): string
    {
        $text = trim((string) $bodyText);
        if ($text === '' && filled($bodyHtml)) {
            $html = (string) $bodyHtml;
            $html = preg_replace('#<div[^>]*class="[^"]*(?:gmail_quote|gmail_extra|yahoo_quoted)[^"]*"[^>]*>[\s\S]*$#iu', '', $html) ?? $html;
            $html = preg_replace('#<blockquote\b[^>]*>[\s\S]*?</blockquote>#iu', '', $html) ?? $html;
            $text = self::toPlainText($html);
        }

        return self::stripQuotedHistory($text);
    }

    /** Cut attribution / quoted lines so only the writer's own words remain. */
    public static function stripQuotedHistory(string $text): string
    {
        $text = str_replace(["\r\n", "\r"], "\n", $text);
        $text = trim($text);
        if ($text === '') {
            return '';
        }

        // "On Mon, … wrote:" / "-----Original Message-----"
        if (preg_match('/^(.*?)(?:\n[ \t]*\n|\n)(On .+ wrote:|From:\s.+|-{2,}\s*Original Message\s*-{2,}).*$/is', $text, $m)) {
            $text = rtrim($m[1]);
        }

        $lines = explode("\n", $text);
        $keep = [];
        foreach ($lines as $line) {
            if (preg_match('/^>+\s?/', $line)) {
                break;
            }
            if (preg_match('/^-{2,}\s*$/', trim($line))) {
                break;
            }
            if (preg_match('/^On .+ wrote:\s*$/i', trim($line))) {
                break;
            }
            $keep[] = $line;
        }

        $out = trim(implode("\n", $keep));

        // Drop trailing footer noise from our own branded sends (plain-text extract).
        $out = preg_replace('/\nSkillCrunch Campus\s*\nDiscover events.*$/is', '', $out) ?? $out;
        $out = preg_replace('/\nSent by the SkillCrunch Campus team\..*$/is', '', $out) ?? $out;

        return trim($out);
    }

    /** Plain text for quotes / previews — never leaks CSS from style blocks. */
    public static function toPlainText(string $html): string
    {
        if (trim($html) === '') {
            return '';
        }

        $html = preg_replace('#<style\b[^>]*>.*?</style>#is', '', $html) ?? $html;
        $html = preg_replace('#<script\b[^>]*>.*?</script>#is', '', $html) ?? $html;
        $html = preg_replace('#<head\b[^>]*>.*?</head>#is', '', $html) ?? $html;
        $html = preg_replace('#<br\s*/?>#i', "\n", $html) ?? $html;
        $html = preg_replace('#</p>#i', "\n\n", $html) ?? $html;
        $html = preg_replace('#</div>#i', "\n", $html) ?? $html;
        $text = html_entity_decode(strip_tags($html), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $text = preg_replace("/[ \t]+/", ' ', $text) ?? $text;
        $text = preg_replace("/\n{3,}/", "\n\n", $text) ?? $text;

        return trim($text);
    }
}
