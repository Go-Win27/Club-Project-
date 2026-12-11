<?php

namespace Tests\Unit;

use App\Support\EmailHtml;
use App\Support\InboundEmailHtml;
use Tests\TestCase;

class InboundEmailQuoteTest extends TestCase
{
    public function test_strip_quoted_history_keeps_only_latest_message(): void
    {
        $text = "Hey buddy\n\n"
            ."On Wed, 16 Sep 2026 at 5:24 AM, SkillCrunch Partnerships <partnership@skillcrunch.in> wrote:\n"
            ."> jkek fekw\n"
            .'> > older';

        $this->assertSame('Hey buddy', InboundEmailHtml::stripQuotedHistory($text));
    }

    public function test_for_reply_quote_does_not_stack_markers(): void
    {
        $text = "Latest reply\n\nOn Mon wrote:\n> Prior\n> > Nested";

        $this->assertSame('Latest reply', InboundEmailHtml::forReplyQuote($text));
    }

    public function test_mailbox_html_renders_blockquote_without_gt_markers(): void
    {
        $body = "Thanks for the note.\n\n"
            ."On Wed, Sep 16, 2026 at 5:29 AM, Hon Ritesh <hon@example.com> wrote:\n"
            .'> Hey buddy';

        $html = EmailHtml::formatMailboxBody($body);

        $this->assertStringContainsString('Thanks for the note.', $html);
        $this->assertStringContainsString('<blockquote', $html);
        $this->assertStringContainsString('Hey buddy', $html);
        $this->assertStringNotContainsString('&gt; Hey buddy', $html);
        $this->assertStringNotContainsString('> Hey buddy', $html);
    }

    public function test_reader_keeps_gmail_quote_visible(): void
    {
        $html = '<html><body><p>Hey buddy</p>'
            .'<div class="gmail_quote">On Wed wrote:<blockquote>Prior full mail</blockquote></div>'
            .'</body></html>';

        $out = InboundEmailHtml::forReader($html);

        $this->assertStringContainsString('Hey buddy', $out);
        $this->assertStringContainsString('Prior full mail', $out);
        $this->assertStringNotContainsString('Previous messages in this thread are hidden', $out);
    }
}
