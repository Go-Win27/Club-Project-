<?php

namespace Tests\Feature;

use App\Models\Club;
use App\Models\ClubMember;
use App\Models\Event;
use App\Models\Registration;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Tests\TestCase;

class PublicClubDirectoryTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_clubs_lists_active_public_clubs_ranked_by_activity(): void
    {
        Cache::flush();

        $owner = User::create([
            'name' => 'Owner',
            'email' => 'owner-public-clubs@example.com',
            'password' => 'password',
        ]);

        $quiet = Club::create([
            'name' => 'Quiet Club',
            'slug' => 'quiet-club',
            'college_name' => 'State College',
            'status' => 'active',
            'is_public' => true,
            'created_by' => $owner->id,
        ]);

        $popular = Club::create([
            'name' => 'Popular Robotics',
            'slug' => 'popular-robotics',
            'college_name' => 'NIT Campus',
            'logo_path' => 'clubs/logos/robotics.png',
            'status' => 'active',
            'is_public' => true,
            'created_by' => $owner->id,
        ]);

        Club::create([
            'name' => 'Hidden Club',
            'slug' => 'hidden-club',
            'status' => 'active',
            'is_public' => false,
            'created_by' => $owner->id,
        ]);

        Club::create([
            'name' => 'Suspended Club',
            'slug' => 'suspended-club',
            'status' => 'suspended',
            'is_public' => true,
            'created_by' => $owner->id,
        ]);

        foreach (range(1, 3) as $i) {
            $member = User::create([
                'name' => "Member {$i}",
                'email' => "member{$i}-public-clubs@example.com",
                'password' => 'password',
            ]);
            ClubMember::create([
                'club_id' => $popular->id,
                'user_id' => $member->id,
                'membership_status' => 'active',
                'joined_at' => now(),
            ]);
        }

        ClubMember::create([
            'club_id' => $quiet->id,
            'user_id' => $owner->id,
            'membership_status' => 'active',
            'joined_at' => now(),
        ]);

        $event = Event::create([
            'club_id' => $popular->id,
            'created_by' => $owner->id,
            'title' => 'Robotics Meet',
            'slug' => 'robotics-meet',
            'status' => 'published',
            'is_public' => true,
            'starts_at' => now()->addDay(),
            'ends_at' => now()->addDays(2),
            'registration_mode' => 'auto_accept',
        ]);

        Registration::create([
            'event_id' => $event->id,
            'name' => 'Attendee',
            'email' => 'attendee-public-clubs@example.com',
            'status' => 'confirmed',
            'ticket_code' => 'TCK-PUBLIC-1',
        ]);

        $response = $this->getJson('/api/v1/public/clubs?limit=12');

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('meta.count', 2);

        $slugs = collect($response->json('data'))->pluck('slug')->all();

        $this->assertSame(['popular-robotics', 'quiet-club'], $slugs);
        $this->assertSame('Popular Robotics', $response->json('data.0.name'));
        $this->assertSame('NIT Campus', $response->json('data.0.college_name'));
        $this->assertGreaterThanOrEqual(3, $response->json('data.0.members_count'));
        $this->assertSame(1, $response->json('data.0.events_count'));
        $this->assertSame(1, $response->json('data.0.registrations_count'));
        $this->assertNotEmpty($response->json('data.0.logo_url'));
    }
}
