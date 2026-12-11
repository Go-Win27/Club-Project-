<?php

namespace Tests\Unit;

use App\Support\MapsLocation;
use PHPUnit\Framework\TestCase;

class MapsLocationTest extends TestCase
{
    public function test_parses_google_maps_at_pin(): void
    {
        $parsed = MapsLocation::parse('https://www.google.com/maps/place/Cubbon+Park/@12.976347,77.592918,17z');

        $this->assertNotNull($parsed);
        $this->assertEqualsWithDelta(12.976347, $parsed['lat'], 0.00001);
        $this->assertEqualsWithDelta(77.592918, $parsed['lng'], 0.00001);
        $this->assertSame('Cubbon Park', $parsed['label']);
    }

    public function test_parses_place_data_coordinates(): void
    {
        $parsed = MapsLocation::parse('https://www.google.com/maps/place/Foo/@12.9,77.5,17z/data=!3d12.9715987!4d77.5945627');

        $this->assertNotNull($parsed);
        $this->assertEqualsWithDelta(12.9715987, $parsed['lat'], 0.00001);
        $this->assertEqualsWithDelta(77.5945627, $parsed['lng'], 0.00001);
    }

    public function test_parses_query_and_raw_pair(): void
    {
        $query = MapsLocation::parse('https://www.google.com/maps?q=13.0827,80.2707');
        $raw = MapsLocation::parse('18.5204, 73.8567');

        $this->assertEqualsWithDelta(13.0827, $query['lat'], 0.00001);
        $this->assertEqualsWithDelta(80.2707, $query['lng'], 0.00001);
        $this->assertEqualsWithDelta(18.5204, $raw['lat'], 0.00001);
        $this->assertEqualsWithDelta(73.8567, $raw['lng'], 0.00001);
    }

    public function test_rejects_invalid_input(): void
    {
        $this->assertNull(MapsLocation::parse('Main auditorium'));
        $this->assertNull(MapsLocation::parse('https://example.com'));
    }
}
