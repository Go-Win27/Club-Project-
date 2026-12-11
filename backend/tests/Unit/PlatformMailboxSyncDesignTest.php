<?php

namespace Tests\Unit;

use App\Mail\PlatformMailboxMail;
use App\Support\PlatformMailboxHtml;
use Tests\TestCase;

class PlatformMailboxSyncDesignTest extends TestCase
{
    public function test_sent_copy_html_matches_mailable_html(): void
    {
        $body = "Hello team,\n\nThanks for writing in.";
        $from = 'partnership@skillcrunch.in';

        $stored = PlatformMailboxHtml::render($body, $from, 'Hello');
        $mailable = new PlatformMailboxMail(
            emailSubject: 'Hello',
            bodyText: $body,
            fromAddress: $from,
            fromName: 'SkillCrunch Partnerships',
        );
        $sent = $mailable->render();

        $this->assertStringContainsString('Thanks for writing in', $stored);
        $this->assertStringContainsString('Sent by the SkillCrunch Campus team', $stored);
        $this->assertStringNotContainsString('automated transactional email', $stored);
        $this->assertStringNotContainsString('Hello</h1>', $stored);

        $this->assertStringContainsString('Thanks for writing in', $sent);
        $this->assertStringContainsString('Sent by the SkillCrunch Campus team', $sent);
        $this->assertStringNotContainsString('automated transactional email', $sent);
    }

    public function test_mailable_exposes_stable_message_id_for_threading(): void
    {
        $mailable = new PlatformMailboxMail(
            emailSubject: 'Hello',
            bodyText: 'Hi',
            fromAddress: 'support@skillcrunch.in',
            fromName: 'Support',
            messageId: 'AbC-123@skillcrunch.in',
        );

        $this->assertSame('<abc-123@skillcrunch.in>', $mailable->storedMessageId());
        $this->assertSame('abc-123@skillcrunch.in', $mailable->headers()->messageId);
    }
}
