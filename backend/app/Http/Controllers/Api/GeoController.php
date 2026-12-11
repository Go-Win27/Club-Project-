<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\ApiResponse;
use App\Support\MapsLocation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class GeoController extends Controller
{
    public function search(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));
        if (mb_strlen($q) < 2) {
            return ApiResponse::success([]);
        }

        $fromLink = MapsLocation::parse($q);
        if ($fromLink) {
            return ApiResponse::success([[
                'label' => $fromLink['label'] ?? $q,
                'lat' => (string) $fromLink['lat'],
                'lng' => (string) $fromLink['lng'],
            ]]);
        }

        $response = Http::withHeaders([
            'User-Agent' => 'SkillCrunchCampus/1.0 (https://campus.skillcrunch.in)',
            'Accept-Language' => 'en',
        ])
            ->timeout(8)
            ->get('https://nominatim.openstreetmap.org/search', [
                'format' => 'jsonv2',
                'q' => $q,
                'limit' => 6,
                'addressdetails' => 0,
            ]);

        if (! $response->ok()) {
            return ApiResponse::error('Location search is unavailable right now.', 502);
        }

        $items = collect($response->json() ?? [])
            ->filter(fn ($row) => is_array($row) && isset($row['lat'], $row['lon']))
            ->map(fn (array $row) => [
                'label' => (string) ($row['display_name'] ?? $q),
                'lat' => (string) $row['lat'],
                'lng' => (string) $row['lon'],
            ])
            ->values();

        return ApiResponse::success($items);
    }

    public function fromUrl(Request $request): JsonResponse
    {
        $data = $request->validate([
            'url' => ['required', 'string', 'max:2048'],
        ]);

        $parsed = MapsLocation::parse($data['url']);
        if (! $parsed && MapsLocation::looksLikeUrl($data['url'])) {
            $expanded = MapsLocation::expand($data['url']);
            $parsed = $expanded ? MapsLocation::parse($expanded) : null;
        }

        if (! $parsed) {
            return ApiResponse::error('Could not read a location from that Maps link. Open it in Google Maps, then copy the full URL.', 422);
        }

        return ApiResponse::success($parsed);
    }
}
