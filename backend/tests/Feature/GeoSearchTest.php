<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class GeoSearchTest extends TestCase
{
    use RefreshDatabase;

    public function test_search_returns_nominatim_suggestions(): void
    {
        Sanctum::actingAs(User::factory()->create());

        Http::fake([
            'nominatim.openstreetmap.org/*' => Http::response([
                [
                    'lat' => '12.976347',
                    'lon' => '77.592918',
                    'display_name' => 'Cubbon Park, Bengaluru, Karnataka, India',
                ],
            ], 200),
        ]);

        $this->getJson('/api/v1/geo/search?q=Cubbon%20Park')
            ->assertOk()
            ->assertJsonPath('data.0.label', 'Cubbon Park, Bengaluru, Karnataka, India')
            ->assertJsonPath('data.0.lat', '12.976347')
            ->assertJsonPath('data.0.lng', '77.592918');
    }

    public function test_from_url_parses_google_maps_link(): void
    {
        Sanctum::actingAs(User::factory()->create());

        $this->postJson('/api/v1/geo/from-url', [
            'url' => 'https://www.google.com/maps/place/Cubbon+Park/@12.976347,77.592918,17z',
        ])
            ->assertOk()
            ->assertJsonPath('data.lat', 12.976347)
            ->assertJsonPath('data.lng', 77.592918)
            ->assertJsonPath('data.label', 'Cubbon Park');
    }
}
