<?php

namespace App\Http\Middleware;

use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureMonitorPassword
{
    public function handle(Request $request, Closure $next): Response
    {
        $provided = (string) ($request->header('X-Monitor-Password')
            ?? $request->query('password')
            ?? '');
        $expected = (string) config('campus.monitor_password');

        if ($expected === '' || ! hash_equals($expected, $provided)) {
            return ApiResponse::error('Unauthorized.', 401, null, 'MONITOR_UNAUTHORIZED');
        }

        return $next($request);
    }
}
