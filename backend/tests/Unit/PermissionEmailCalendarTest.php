<?php

namespace Tests\Unit;

use App\Services\DefaultTemplateService;
use App\Services\EmailRenderService;
use App\Support\EmailHtml;
use Tests\TestCase;

class PermissionEmailCalendarTest extends TestCase
{
    public function test_request_template_keeps_google_calendar_and_decision_templates_do_not(): void
    {
        $defs = collect(app(DefaultTemplateService::class)->definitions())
            ->where('type', 'email')
            ->keyBy('key');

        $request = $defs['email.permission_request'];
        $approved = $defs['email.letter_approved'];
        $approvedFaculty = $defs['email.letter_approved_faculty'];
        $rejected = $defs['email.letter_rejected'];

        $this->assertTrue($request['theme']['show_details']);
        $this->assertFalse($approved['theme']['show_details']);
        $this->assertFalse($approvedFaculty['theme']['show_details']);
        $this->assertFalse($rejected['theme']['show_details']);
        $this->assertSame('{{letter_url}}', $approved['theme']['cta_url']);
        $this->assertSame('{{letter_url}}', $rejected['theme']['cta_url']);
        $this->assertSame('Open letter', $approved['theme']['cta_label']);
        $this->assertSame('Open letter', $rejected['theme']['cta_label']);
        $this->assertStringContainsString('PDF copy of the letter is attached', $request['theme']['body']);
        $this->assertStringContainsString('stamped PDF copy is attached', $approvedFaculty['theme']['body']);

        $renderer = app(EmailRenderService::class);
        $vars = [
            'faculty_name' => 'Dr. Rao',
            'event_name' => 'Hack Night',
            'club_name' => 'GDG',
            'venue' => 'Hall A',
            'starts_at' => '15 Sep 2026',
            'starts_month' => 'SEP',
            'starts_day' => '15',
            'starts_date_label' => 'Tuesday, 15 September',
            'starts_time_label' => '6:00 pm IST',
            'event_url' => 'https://campus.example/e/hack',
            'letter_url' => 'https://campus.example/dashboard/letters?letter=9',
            'approve_url' => 'https://campus.example/approve/token',
            'google_calendar_url' => 'https://calendar.google.com/calendar/render?action=TEMPLATE',
        ];

        $requestHtml = $renderer->composeBody($request['theme'], null, $vars);
        $approvedHtml = $renderer->composeBody($approved['theme'], null, $vars);
        $rejectedHtml = $renderer->composeBody($rejected['theme'], null, $vars);

        $this->assertStringContainsString('Add to Google Calendar', $requestHtml);
        $this->assertStringContainsString('calendar.google.com', $requestHtml);
        $this->assertStringContainsString('Review letter', $requestHtml);

        $this->assertStringNotContainsString('Add to Google Calendar', $approvedHtml);
        $this->assertStringNotContainsString('Add to Google Calendar', $rejectedHtml);
        $this->assertStringContainsString('Open letter', $approvedHtml);
        $this->assertStringContainsString('letters?letter=9', $approvedHtml);
        $this->assertStringContainsString('Open letter', $rejectedHtml);
        $this->assertSame(EmailHtml::LAYOUT, $approved['theme']['layout']);
    }
}
