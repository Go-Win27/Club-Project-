<?php

namespace App\Services;

use Illuminate\Http\Request;

class ClientContext
{
    public const WEB = 'web';

    public const IOS = 'ios';

    public const ANDROID = 'android';

    public static function fromRequest(Request $request): string
    {
        $client = strtolower((string) (
            $request->input('client')
            ?? $request->header('X-Client')
            ?? self::WEB
        ));

        return in_array($client, [self::WEB, self::IOS, self::ANDROID], true)
            ? $client
            : self::WEB;
    }

    public static function tokenName(Request $request): string
    {
        $client = self::fromRequest($request);
        $device = $request->input('device_name')
            ?? $request->header('X-Device-Name')
            ?? 'unknown';

        return sprintf('%s:%s', $client, substr((string) $device, 0, 60));
    }
}
