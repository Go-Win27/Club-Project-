<?php

namespace Tests\Unit;

use App\Support\MediaUrl;
use Tests\TestCase;

class MediaUrlTest extends TestCase
{
    public function test_local_media_urls_follow_the_request_host_not_stale_app_url(): void
    {
        config(['app.url' => 'http://127.0.0.1:8001']);
        config(['filesystems.disks.public.url' => 'http://127.0.0.1:8001/storage']);

        $this->app['url']->forceRootUrl('http://127.0.0.1:8000');

        $url = MediaUrl::make('clubs/1/event_cover/demo.jpg');

        $this->assertSame(
            'http://127.0.0.1:8000/storage/clubs/1/event_cover/demo.jpg',
            $url,
        );
    }

    public function test_preset_paths_have_no_file_url(): void
    {
        $this->assertNull(MediaUrl::make('preset:tech-indigo'));
        $this->assertNull(MediaUrl::make(null));
    }

    public function test_email_media_skips_private_hosts(): void
    {
        config(['app.url' => 'http://127.0.0.1:8001']);
        config(['campus.mail_asset_url' => 'http://127.0.0.1:8001']);

        $this->assertNull(MediaUrl::forEmail('clubs/1/logo.png'));
        $this->assertNull(MediaUrl::forEmail('http://localhost/storage/clubs/1/logo.png'));
        $this->assertFalse(MediaUrl::isEmailSafeUrl('http://127.0.0.1:8001/storage/x.png'));
    }

    public function test_email_media_uses_public_mail_asset_url(): void
    {
        config(['app.url' => 'http://127.0.0.1:8001']);
        config(['campus.mail_asset_url' => 'https://api.example.com']);

        $this->assertSame(
            'https://api.example.com/storage/clubs/1/logo.png',
            MediaUrl::forEmail('clubs/1/logo.png'),
        );
        $this->assertSame(
            'https://cdn.example.com/logo.png',
            MediaUrl::forEmail('https://cdn.example.com/logo.png'),
        );
    }
}
