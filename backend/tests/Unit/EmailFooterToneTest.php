<?php

namespace Tests\Unit;

use App\Mail\PlatformMailboxMail;
use App\Support\EmailFooter;
use Tests\TestCase;

class EmailFooterToneTest extends TestCase
{
    public function test_noreply_transactional_footer_says_replies_not_monitored(): void
    {
        $html = EmailFooter::render('SkillCrunch Campus', null, [
            'tone' => 'transactional',
            'from_address' => 'no-reply@skillcrunch.in',
        ]);

        $this->assertStringContainsString('automated transactional email', $html);
        $this->assertStringContainsString('Replies to this address are not monitored', $html);
    }

    public function test_monitored_transactional_footer_invites_replies(): void
    {
        $html = EmailFooter::render('SkillCrunch Campus', null, [
            'tone' => 'transactional',
            'from_address' => 'partnership@skillcrunch.in',
        ]);

        $this->assertStringContainsString('automated message', $html);
        $this->assertStringContainsString('our team monitors this inbox', $html);
        $this->assertStringNotContainsString('Replies to this address are not monitored', $html);
        $this->assertStringNotContainsString('automated transactional email', $html);
    }

    public function test_conversational_monitored_footer_omits_automated_disclaimer(): void
    {
        $html = EmailFooter::render('SkillCrunch Campus', null, [
            'tone' => 'conversational',
            'from_address' => 'support@skillcrunch.in',
        ]);

        $this->assertStringContainsString('Sent by the SkillCrunch Campus team', $html);
        $this->assertStringNotContainsString('automated', $html);
        $this->assertStringNotContainsString('not monitored', $html);
        $this->assertStringNotContainsString('safely ignore', $html);
    }

    public function test_conversational_noreply_mentions_no_replies(): void
    {
        $html = EmailFooter::render('SkillCrunch Campus', null, [
            'tone' => 'conversational',
            'from_address' => 'no-reply@skillcrunch.in',
        ]);

        $this->assertStringContainsString('does not accept replies', $html);
        $this->assertStringNotContainsString('automated transactional email', $html);
    }

    public function test_club_reply_to_footer_points_replies_at_club_inbox(): void
    {
        $html = EmailFooter::render('GDSC Campus', null, [
            'tone' => 'transactional',
            'from_address' => 'no-reply@skillcrunch.in',
            'reply_to_address' => 'club@college.edu',
            'reply_to_club_name' => 'GDSC Campus',
        ]);

        $this->assertStringContainsString('club@college.edu', $html);
        $this->assertStringContainsString('GDSC Campus', $html);
        $this->assertStringContainsString('Reply directly', $html);
        $this->assertStringNotContainsString('Replies to this address are not monitored', $html);
    }

    public function test_platform_mailbox_mail_uses_conversational_footer(): void
    {
        $html = (new PlatformMailboxMail(
            emailSubject: 'Hello from support',
            bodyText: "Hi there,\n\nThanks for writing in.",
            fromAddress: 'support@skillcrunch.in',
            fromName: 'SkillCrunch Support',
        ))->render();

        $this->assertStringContainsString('Thanks for writing in', $html);
        $this->assertStringContainsString('Sent by the SkillCrunch Campus team', $html);
        $this->assertStringNotContainsString('automated transactional email', $html);
        $this->assertStringNotContainsString('Hello from support</h1>', $html);
    }
}
