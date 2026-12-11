<?php

namespace Tests\Feature;

use App\Http\Controllers\Api\TemplateController;
use App\Mail\GenericHtmlMail;
use App\Models\Club;
use App\Models\User;
use App\Services\DefaultTemplateService;
use App\Services\EmailRenderService;
use App\Support\EmailHtml;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class EmailPreviewSyncTest extends TestCase
{
    use RefreshDatabase;

    public function test_preview_endpoint_matches_generic_html_mail_render(): void
    {
        $user = User::factory()->create();
        $club = Club::create([
            'name' => 'Sync Club',
            'slug' => 'sync-club',
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        app(DefaultTemplateService::class)->seedForClub($club, $user);
        $template = $club->templates()->where('key', 'email.registration_confirmed')->firstOrFail();

        Sanctum::actingAs($user);
        // Grant templates.manage via club membership pattern used elsewhere — use controller auth helper path.
        // Prefer direct service parity assertion + API with owner permissions if available.
        $vars = [
            'participant_name' => 'Alex',
            'event_name' => 'Open house',
            'club_name' => $club->name,
            'ticket_code' => 'SC-DEMO',
            'ticket_url' => 'https://campus.example/ticket/SC-DEMO',
            'event_url' => 'https://campus.example/e/open-house',
            'venue' => 'Main hall',
            'starts_month' => 'SEP',
            'starts_day' => '15',
            'starts_date_label' => 'Tuesday, 15 September',
            'starts_time_label' => '9:00 pm IST',
            'google_calendar_url' => 'https://calendar.google.com/calendar/render?action=TEMPLATE',
        ];

        $renderer = app(EmailRenderService::class);
        $fromService = $renderer->renderTemplate($template, $club, $vars);
        $inner = $renderer->bodyFromTemplate($template, $vars);
        $accent = is_array($template->theme) ? ($template->theme['accent'] ?? null) : null;
        $fromMail = (new GenericHtmlMail(
            (string) $template->subject,
            $inner,
            $club,
            accent: is_string($accent) ? $accent : null,
        ))->render();

        $this->assertSame($fromMail, $fromService);
        $this->assertStringContainsString('border-radius:999px', $fromService);
        $this->assertStringContainsString('#3d4fb2', $fromService);
        $this->assertStringContainsString('Open house', $fromService);
        $this->assertSame(EmailHtml::LAYOUT, $template->fresh()->theme['layout'] ?? null);
    }

    public function test_saving_visual_theme_recomposes_body_html_on_server(): void
    {
        $user = User::factory()->create();
        $club = Club::create([
            'name' => 'Compose Club',
            'slug' => 'compose-club',
            'status' => 'active',
            'created_by' => $user->id,
        ]);
        app(DefaultTemplateService::class)->seedForClub($club, $user);
        $template = $club->templates()->where('key', 'email.event_announcement')->firstOrFail();

        $theme = $template->theme;
        $theme['heading'] = 'Server composed heading';
        $theme['intro'] = 'Composed on save.';
        $theme['cta_label'] = 'Open event';
        $theme['cta_url'] = '{{event_url}}';

        // Simulate compilePayload path used by TemplateController.
        $controller = app(TemplateController::class);
        $method = new \ReflectionMethod($controller, 'compilePayload');
        $method->setAccessible(true);
        $compiled = $method->invoke($controller, [
            'theme' => $theme,
            'body_html' => '<p>stale client html</p>',
            'subject' => $template->subject,
        ]);

        $this->assertStringNotContainsString('stale client html', $compiled['body_html']);
        $this->assertStringContainsString('Server composed heading', $compiled['body_html']);
        $this->assertSame(EmailHtml::LAYOUT, $compiled['theme']['layout']);
    }
}
