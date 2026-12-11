<?php

namespace App\Support;

class FrontendUrl
{
    public static function make(string $path = ''): string
    {
        $base = rtrim((string) config('campus.frontend_url'), '/');
        $path = ltrim($path, '/');

        return $path === '' ? $base : $base.'/'.$path;
    }

    public static function club(string $slug): string
    {
        return self::make('club/'.$slug);
    }

    public static function event(string $slug): string
    {
        return self::make('e/'.$slug);
    }

    public static function ticket(string $code): string
    {
        return self::make('t/'.$code);
    }

    public static function student(string $slug): string
    {
        return self::make('u/'.$slug);
    }

    public static function approve(string $token): string
    {
        return self::make('approve/'.$token);
    }

    public static function verify(string $code): string
    {
        return self::make('verify/'.$code);
    }

    public static function login(?string $mode = null): string
    {
        return match ($mode) {
            'club', 'workspace' => self::make('login/club'),
            'student' => self::make('login/student'),
            default => self::make('login'),
        };
    }

    public static function claim(string $email, string $token): string
    {
        return self::make('claim?email='.urlencode($email).'&token='.urlencode($token));
    }

    public static function resetPassword(string $email, string $token): string
    {
        return self::make('reset-password?email='.urlencode($email).'&token='.urlencode($token));
    }

    public static function forgotPassword(): string
    {
        return self::make('forgot-password');
    }

    public static function join(string $code): string
    {
        return self::make('join?invite='.urlencode($code));
    }

    public static function attend(string $token): string
    {
        return self::make('attend/'.$token);
    }

    /** Club OS deep link that opens a specific letter. */
    public static function letter(int $letterId): string
    {
        return self::make('dashboard/letters?letter='.$letterId);
    }
}
