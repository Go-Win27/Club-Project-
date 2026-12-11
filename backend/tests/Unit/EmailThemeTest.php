<?php

namespace Tests\Unit;

use App\Support\EmailBrand;
use App\Support\EmailHtml;
use Tests\TestCase;

class EmailThemeTest extends TestCase
{
    public function test_default_theme_matches_platform_ui_tokens(): void
    {
        $theme = EmailBrand::theme();

        $this->assertSame('#3d4fb2', $theme['accent']);
        $this->assertSame('#2a378a', $theme['accent_deep']);
        $this->assertSame('#eef0fb', $theme['accent_soft']);
        $this->assertSame('#f7f8fc', $theme['canvas']);
        $this->assertSame('#1a1d2e', $theme['ink']);
        $this->assertSame('#e6e8f2', $theme['line']);
        $this->assertSame('999px', $theme['button_radius']);
        $this->assertSame('16px', $theme['card_radius']);
    }

    public function test_cta_buttons_use_platform_pill_radius(): void
    {
        $html = EmailHtml::notice(
            'Account',
            'Set a password',
            'Finish claiming your profile.',
            'Set password',
            'https://campus.example/claim',
        );

        $this->assertStringContainsString('border-radius:999px', $html);
        $this->assertStringContainsString('#3d4fb2', $html);
        $this->assertStringContainsString('Set password', $html);
    }

    public function test_theme_accent_is_env_overridable(): void
    {
        config(['email_theme.accent' => '#0f766e']);

        $this->assertSame('#0f766e', EmailBrand::accent());
        $this->assertSame('#0f766e', EmailBrand::for(null)['accent']);
    }

    public function test_chip_colors_follow_template_accent(): void
    {
        $html = EmailHtml::compose([
            'accent' => '#0f766e',
            'eyebrow' => 'Faculty decision',
            'heading' => 'Letter approved',
            'intro' => 'Good news.',
            'cta_label' => 'Open letter',
            'cta_url' => 'https://campus.example/letters?letter=1',
            'show_details' => false,
        ]);

        $this->assertStringContainsString('#0f766e', $html);
        $this->assertStringContainsString(EmailBrand::softFor('#0f766e'), $html);
        $this->assertStringContainsString(EmailBrand::deepFor('#0f766e'), $html);
        $this->assertStringNotContainsString(EmailBrand::theme()['accent_soft'], $html);
    }

    public function test_head_styles_embed_theme_tokens_without_blade_markers(): void
    {
        $html = EmailBrand::headStyles('#0f766e');

        $this->assertStringContainsString('color-scheme', $html);
        $this->assertStringContainsString('.email-bg { background-color: #f7f8fc', $html);
        $this->assertStringContainsString('.email-link { color: #0f766e; }', $html);
        $this->assertStringNotContainsString('{{', $html);
    }
}
