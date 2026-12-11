<?php

namespace Tests\Unit;

use App\Support\EmailHtml;
use Tests\TestCase;

class EmailHtmlAbsoluteUrlTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config(['campus.frontend_url' => 'https://campus.skillcrunch.in']);
    }

    public function test_relative_paths_become_frontend_urls(): void
    {
        $this->assertSame(
            'https://campus.skillcrunch.in/ops/partnerships',
            EmailHtml::absoluteUrl('/ops/partnerships'),
        );
        $this->assertSame(
            'https://campus.skillcrunch.in',
            EmailHtml::absoluteUrl('/'),
        );
    }

    public function test_http_urls_are_unchanged(): void
    {
        $this->assertSame(
            'https://calendar.google.com/calendar/render?action=TEMPLATE',
            EmailHtml::absoluteUrl('https://calendar.google.com/calendar/render?action=TEMPLATE'),
        );
    }

    public function test_mailto_and_tel_are_not_prefixed_with_site_origin(): void
    {
        $this->assertSame(
            'mailto:partnership@skillcrunch.in',
            EmailHtml::absoluteUrl('mailto:partnership@skillcrunch.in'),
        );
        $this->assertSame(
            'mailto:honritesh@gmail.com',
            EmailHtml::absoluteUrl('mailto:honritesh@gmail.com'),
        );
        $this->assertSame(
            'tel:+911234567890',
            EmailHtml::absoluteUrl('tel:+911234567890'),
        );
    }

    public function test_compose_keeps_mailto_secondary_href(): void
    {
        $html = EmailHtml::compose([
            'heading' => 'Thanks',
            'body' => 'We got your request.',
            'cta_label' => 'Visit Campus',
            'cta_url' => '/',
            'secondary_label' => 'Email partnerships',
            'secondary_url' => 'mailto:partnership@skillcrunch.in',
        ]);

        $this->assertStringContainsString('href="mailto:partnership@skillcrunch.in"', $html);
        $this->assertStringNotContainsString('campus.skillcrunch.in/mailto:', $html);
        $this->assertStringContainsString('>partnership@skillcrunch.in</a>', $html);
    }
}
