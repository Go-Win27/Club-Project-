<?php

/**
 * Cross-Origin Resource Sharing (CORS) Configuration
 *
 * Used by browsers (Next.js web). Flutter iOS/Android native apps
 * do not use CORS — they call the same Bearer-token APIs directly.
 */

return [

    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    'allowed_origins' => array_values(array_filter(array_map(
        'trim',
        explode(',', (string) env('CORS_ALLOWED_ORIGINS', env('FRONTEND_URL', 'http://localhost:3000')))
    ))),

    'allowed_origins_patterns' => [],

    'allowed_headers' => [
        'Accept',
        'Authorization',
        'Content-Type',
        'X-Requested-With',
        'X-Club-Id',
        'X-Client',
        'X-Device-Name',
        'X-App-Version',
        'X-Monitor-Password',
    ],

    'exposed_headers' => [],

    'max_age' => 86400,

    'supports_credentials' => false,

];
