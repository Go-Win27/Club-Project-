<?php

namespace App\Support;

use Illuminate\Support\Facades\Http;

class MapsLocation
{
    /**
     * @return array{lat: float, lng: float, label?: string}|null
     */
    public static function parse(string $input): ?array
    {
        $raw = trim($input);
        if ($raw === '') {
            return null;
        }

        $decoded = urldecode(str_replace('+', ' ', $raw));

        $label = null;
        if (preg_match('#/maps/place/([^/@]+)#', $decoded, $place)) {
            $label = trim($place[1]);
        }

        if (preg_match('/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/', $decoded, $m)) {
            return self::point((float) $m[1], (float) $m[2], $label);
        }

        if (preg_match('/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/', $decoded, $m)) {
            return self::point((float) $m[1], (float) $m[2], $label);
        }

        if (preg_match('/[?&](?:q|query|ll|destination|center)=(-?\d+(?:\.\d+)?)[,+\s]+(-?\d+(?:\.\d+)?)/i', $decoded, $m)) {
            return self::point((float) $m[1], (float) $m[2], $label);
        }

        if (preg_match('/^(-?\d{1,3}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})$/', $decoded, $m)) {
            return self::point((float) $m[1], (float) $m[2], $label);
        }

        return null;
    }

    public static function looksLikeUrl(string $input): bool
    {
        return (bool) preg_match('#https?://#i', trim($input));
    }

    public static function expand(string $url): ?string
    {
        try {
            $response = Http::withHeaders([
                'User-Agent' => 'SkillCrunchCampus/1.0 (https://campus.skillcrunch.in)',
            ])
                ->timeout(8)
                ->withOptions(['allow_redirects' => ['max' => 8]])
                ->get($url);

            $uri = $response->effectiveUri();

            return $uri ? (string) $uri : null;
        } catch (\Throwable) {
            return null;
        }
    }

    /**
     * @return array{lat: float, lng: float, label?: string}|null
     */
    private static function point(float $lat, float $lng, ?string $label): ?array
    {
        if ($lat < -90 || $lat > 90 || $lng < -180 || $lng > 180) {
            return null;
        }

        $point = [
            'lat' => round($lat, 7),
            'lng' => round($lng, 7),
        ];

        if ($label) {
            $point['label'] = $label;
        }

        return $point;
    }
}
