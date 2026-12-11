<?php

namespace Tests\Feature;

use App\Models\Club;
use App\Models\Template;
use App\Models\User;
use App\Services\DefaultTemplateService;
use App\Services\EmailRenderService;
use App\Services\MergeTagService;
use App\Support\ClubSocials;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SocialEmailTemplatesTest extends TestCase
{
    use RefreshDatabase;

    private const SOCIAL_KEYS = [
        'email.social_follow',
        'email.social_share_event',
        'email.social_highlights',
        'email.social_contest',
        'email.story_tag_us',
        'email.story_countdown',
        'email.story_live',
    ];

    private function club(array $socials = []): Club
    {
        $user = User::create([
            'name' => 'Owner',
            'email' => 'owner'.uniqid().'@example.com',
            'password' => 'password',
        ]);

        return Club::create([
            'name' => 'Robotics Club',
            'slug' => 'robotics-'.uniqid(),
            'status' => 'active',
            'created_by' => $user->id,
            'socials' => $socials,
        ]);
    }

    private function render(Club $club, string $key): string
    {
        app(DefaultTemplateService::class)->seedForClub($club);
        $template = Template::query()->where('club_id', $club->id)->where('key', $key)->firstOrFail();

        $vars = app(MergeTagService::class)->eventVars([
            'participant_name' => 'Asha',
            'event_name' => 'RoboWars',
            'club_name' => $club->name,
            'event_url' => 'https://campus.skillcrunch.in/e/robowars',
            ...ClubSocials::vars($club),
        ]);

        return app(EmailRenderService::class)->bodyFromTemplate($template, $vars);
    }

    public function test_social_templates_are_seeded_in_their_groups(): void
    {
        $club = $this->club();
        app(DefaultTemplateService::class)->seedForClub($club);

        $templates = Template::query()->where('club_id', $club->id)->whereIn('key', self::SOCIAL_KEYS)->get();

        $this->assertCount(count(self::SOCIAL_KEYS), $templates);
        $this->assertEqualsCanonicalizing(
            ['Social media', 'Stories & Instagram'],
            $templates->pluck('theme.group')->unique()->values()->all(),
        );
    }

    public function test_instagram_cta_links_to_club_handle(): void
    {
        $club = $this->club(['instagram' => '@robotics_club', 'linkedin' => 'linkedin.com/company/robotics']);

        $html = $this->render($club, 'email.story_tag_us');

        $this->assertStringContainsString('href="https://instagram.com/robotics_club"', $html);
        $this->assertStringContainsString('Tag @robotics_club', $html);
        $this->assertStringNotContainsString('{{', $html);
    }

    public function test_missing_socials_drop_buttons_instead_of_sending_dead_links(): void
    {
        $club = $this->club();

        foreach (self::SOCIAL_KEYS as $key) {
            $html = $this->render($club, $key);

            $this->assertStringNotContainsString('href=""', $html, $key);
            $this->assertStringNotContainsString('{{', $html, $key);
        }

        // Handle falls back to the club name so the copy still reads naturally.
        $this->assertStringContainsString('Tag Robotics Club', $this->render($club, 'email.story_tag_us'));
        // Event link CTA survives when only the social link is missing.
        $this->assertStringContainsString('https://campus.skillcrunch.in/e/robowars', $this->render($club, 'email.social_share_event'));
    }

    public function test_social_href_matches_frontend_rules(): void
    {
        $this->assertSame('https://instagram.com/abc', ClubSocials::href('instagram', '@abc'));
        $this->assertSame('https://www.linkedin.com/company/x', ClubSocials::href('linkedin', 'https://www.linkedin.com/company/x'));
        $this->assertSame('https://www.youtube.com/@chan', ClubSocials::href('youtube', '@chan'));
        $this->assertSame('https://wa.me/919876543210', ClubSocials::href('whatsapp', '+91 98765 43210'));
        $this->assertSame('@abc', ClubSocials::handle('https://instagram.com/abc/'));
    }
}
