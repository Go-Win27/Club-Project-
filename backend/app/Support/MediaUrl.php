<?php

namespace App\Support;

use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

class MediaUrl
{
    public static function make(?string $path): ?string
    {
        if (! $path) {
            return null;
        }

        if (str_starts_with($path, 'http://') || str_starts_with($path, 'https://')) {
            return $path;
        }

        if (str_starts_with($path, 'preset:')) {
            return null;
        }

        $relative = self::normalizeRelative($path);
        $driver = config('filesystems.disks.public.driver', 'local');

        if ($driver !== 'local') {
            $disk = Storage::disk('public');

            if (! $disk instanceof FilesystemAdapter) {
                throw new RuntimeException('Public disk does not support URL generation.');
            }

            return $disk->url($relative);
        }

        // Use the current request host so local APP_URL / port drift does not
        // point <img> tags at a server that is not serving the files.
        return asset('storage/'.$relative);
    }

    /**
     * Absolute, publicly reachable media URL for email clients.
     * Returns null for private/local hosts so templates can fall back to initials.
     */
    public static function forEmail(?string $path): ?string
    {
        if (! $path || str_starts_with($path, 'preset:')) {
            return null;
        }

        if (str_starts_with($path, 'http://') || str_starts_with($path, 'https://')) {
            return self::isEmailSafeUrl($path) ? $path : null;
        }

        $relative = self::normalizeRelative($path);
        $base = rtrim((string) (config('campus.mail_asset_url') ?: config('app.url')), '/');
        $url = $base.'/storage/'.$relative;

        return self::isEmailSafeUrl($url) ? $url : null;
    }

    public static function isEmailSafeUrl(?string $url): bool
    {
        if (! $url) {
            return false;
        }

        $parts = parse_url($url);
        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $host = strtolower((string) ($parts['host'] ?? ''));

        if (! in_array($scheme, ['http', 'https'], true) || $host === '') {
            return false;
        }

        if (in_array($host, ['localhost', '127.0.0.1', '0.0.0.0', '::1'], true)) {
            return false;
        }

        if (str_ends_with($host, '.local') || str_ends_with($host, '.test') || str_ends_with($host, '.invalid')) {
            return false;
        }

        // Block typical private network hosts used in local/dev tunnels that phones can't load.
        if (preg_match('/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/', $host)) {
            return false;
        }

        return true;
    }

    /** Absolute filesystem path for DomPDF and other local renderers. */
    public static function localFile(?string $path): ?string
    {
        if (! $path || str_starts_with($path, 'http://') || str_starts_with($path, 'https://') || str_starts_with($path, 'preset:')) {
            return null;
        }

        $relative = self::normalizeRelative($path);

        if (! Storage::disk('public')->exists($relative)) {
            return null;
        }

        return Storage::disk('public')->path($relative);
    }

    private static function normalizeRelative(string $path): string
    {
        $relative = ltrim(str_replace('\\', '/', $path), '/');
        if (str_starts_with($relative, 'storage/')) {
            $relative = substr($relative, strlen('storage/'));
        }

        return $relative;
    }
}
