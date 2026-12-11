<?php

use App\Http\Middleware\EnsureMonitorPassword;
use App\Http\Middleware\EnsurePermission;
use App\Http\Middleware\ForceJsonResponse;
use App\Http\Middleware\SetPermissionsClubContext;
use App\Support\ApiResponse;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Routing\Middleware\ThrottleRequestsWithRedis;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
        apiPrefix: 'api',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'permission' => EnsurePermission::class,
            'club.context' => SetPermissionsClubContext::class,
            'monitor.password' => EnsureMonitorPassword::class,
        ]);

        // Campus WiFi / NAT shares IPs — never attach the default API rate limiter.
        // Shared Club OS + Super Admin browsing must not hit "Too many requests".
        $middleware->api(remove: [
            ThrottleRequests::class,
            ThrottleRequestsWithRedis::class,
            'throttle:api',
        ]);

        $middleware->api(prepend: [
            ForceJsonResponse::class,
        ]);

        $middleware->api(append: [
            SetPermissionsClubContext::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->render(function (ValidationException $e, Request $request) {
            if ($request->is('api/*')) {
                return ApiResponse::error(
                    'Validation failed.',
                    422,
                    $e->errors(),
                    'VALIDATION_ERROR'
                );
            }
        });

        $exceptions->render(function (AuthenticationException $e, Request $request) {
            if ($request->is('api/*')) {
                return ApiResponse::error(
                    'Unauthenticated.',
                    401,
                    null,
                    'UNAUTHENTICATED'
                );
            }
        });

        $exceptions->render(function (HttpExceptionInterface $e, Request $request) {
            if ($request->is('api/*')) {
                $status = $e->getStatusCode();
                // Never emit 429 from the app — Hostinger/WAF already throttle; 503 is retryable.
                if ($status === 429) {
                    $status = 503;
                }

                return ApiResponse::error(
                    $e->getMessage() ?: 'Request failed.',
                    $status,
                    null,
                    $status === 503 ? 'TRANSIENT' : 'HTTP_ERROR'
                );
            }
        });

        $exceptions->render(function (QueryException $e, Request $request) {
            if (! $request->is('api/*')) {
                return null;
            }

            $driverCode = (int) ($e->errorInfo[1] ?? 0);
            $haystack = strtolower($e->getMessage());
            $transient = in_array($driverCode, [1205, 1213, 2002, 2003, 2006, 2013, 1040], true)
                || str_contains($haystack, 'too many connections')
                || str_contains($haystack, 'has gone away')
                || str_contains($haystack, 'lock wait timeout')
                || str_contains($haystack, 'deadlock')
                || str_contains($haystack, 'connection refused');

            if ($transient) {
                return ApiResponse::error(
                    'Server is briefly unavailable. Try again.',
                    503,
                    null,
                    'TRANSIENT'
                );
            }

            return null;
        });

        $exceptions->render(function (Throwable $e, Request $request) {
            if (! $request->is('api/*')) {
                return null;
            }

            // Avoid opaque HTML/empty bodies that the web client maps to "Something went wrong".
            $status = method_exists($e, 'getStatusCode') ? (int) $e->getStatusCode() : 500;
            if ($status === 429) {
                $status = 503;
            }
            if ($status < 400 || $status > 599) {
                $status = 500;
            }

            $message = config('app.debug')
                ? ($e->getMessage() ?: class_basename($e))
                : ($status >= 500 ? 'Server is briefly unavailable. Try again.' : 'Request failed.');

            return ApiResponse::error($message, $status, null, class_basename($e));
        });
    })->create();
