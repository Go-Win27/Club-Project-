<?php

namespace Tests\Unit;

use App\Models\Club;
use App\Models\Event;
use App\Models\User;
use App\Support\EventIcsInvite;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class EventIcsInviteTest extends TestCase
{
    use RefreshDatabase;

    public function test_builds_request_invite_and_google_url(): void
    {
        $user = User::create([
            'name' => 'Owner',
            'email' => 'owner@example.com',
            'password' => 'password',
        ]);
        $club = Club::create([
            'name' => 'GDSC',
            'slug' => 'gdsc',
            'status' => 'active',
            'created_by' => $user->id,
        ]);
        $event = Event::create([
            'club_id' => $club->id,
            'created_by' => $user->id,
            'title' => 'Open house',
            'slug' => 'open-house',
            'venue' => 'Main auditorium',
            'timezone' => 'Asia/Kolkata',
            'starts_at' => '2026-09-15 21:00:00',
            'ends_at' => '2026-09-15 22:00:00',
            'status' => 'published',
        ]);

        $ics = EventIcsInvite::build($event, 'guest@example.com', 'Alex', $club);
        $this->assertNotNull($ics);
        $this->assertStringContainsString('METHOD:REQUEST', $ics);
        $this->assertStringContainsString('ATTENDEE;', $ics);
        $this->assertStringContainsString('mailto:guest@example.com', $ics);
        $this->assertStringContainsString('RSVP=TRUE', $ics);
        $this->assertStringContainsString('SUMMARY:Open house', $ics);
        $this->assertStringContainsString('LOCATION:Main auditorium', $ics);

        $url = EventIcsInvite::googleUrl($event);
        $this->assertStringStartsWith('https://calendar.google.com/calendar/render?', $url);
        $this->assertStringContainsString('action=TEMPLATE', $url);
        $this->assertStringContainsString('Open%20house', $url);

        $this->assertNull(EventIcsInvite::build($event, 'not-an-email'));
        $this->assertSame('', EventIcsInvite::googleUrl(null));
    }
}
