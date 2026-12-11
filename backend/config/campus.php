<?php

return [
    'frontend_url' => rtrim(env('FRONTEND_URL', 'http://localhost:3002'), '/'),
    /**
     * Public base URL for images in outbound email (logos, etc.).
     * Falls back to APP_URL. Local/private hosts are skipped so emails use initials.
     */
    'mail_asset_url' => rtrim((string) env('MAIL_ASSET_URL', env('APP_URL', '')), '/'),
    /** Password for GET /api/v1/monitor and the /monitor web UI. */
    'monitor_password' => (string) env('MONITOR_PASSWORD', '092003'),
    /** Human inbox for partnership intake notifications and Reply-To. */
    'partnership_inbox' => (string) env('PARTNERSHIP_INBOX', 'partnership@skillcrunch.in'),
    /** Display name for partnership@ From header. */
    'partnership_from_name' => (string) env('PARTNERSHIP_FROM_NAME', 'SkillCrunch Partnerships'),

    /** IMAP for Super Admin mailbox sync (Hostinger). */
    'imap' => [
        'host' => env('MAIL_IMAP_HOST', 'imap.hostinger.com'),
        'port' => (int) env('MAIL_IMAP_PORT', 993),
        'encryption' => env('MAIL_IMAP_ENCRYPTION', 'ssl'),
        /** Manual / Fetch-all batch size (incremental UIDs only). */
        'sync_limit' => (int) env('MAIL_IMAP_SYNC_LIMIT', 40),
        /** Cron rotates one mailbox per minute with this small batch. */
        'background_sync' => filter_var(env('MAIL_IMAP_BACKGROUND_SYNC', true), FILTER_VALIDATE_BOOL),
        'background_sync_limit' => (int) env('MAIL_IMAP_BACKGROUND_SYNC_LIMIT', 8),
    ],

    /**
     * Timezone used when inbound Date headers omit an offset (common).
     * Keeps inbox timestamps aligned with outbound `now()` display for India ops.
     */
    'mail_timezone' => env('MAIL_TIMEZONE', 'Asia/Kolkata'),

    /**
     * Platform mailboxes for Super Admin Email.
     * Shared password defaults to MAIL_PASSWORD (Hostinger shared mailbox password).
     * SMTP From must match auth user — each entry uses its own Laravel mailer key.
     */
    'mailboxes' => [
        'noreply' => [
            'id' => 'noreply',
            'address' => env('MAIL_FROM_ADDRESS', 'no-reply@skillcrunch.in'),
            'name' => env('MAIL_FROM_NAME', 'SkillCrunch Campus'),
            'mailer' => 'smtp',
            'username' => env('MAIL_USERNAME', env('MAIL_FROM_ADDRESS', 'no-reply@skillcrunch.in')),
            'password' => env('MAIL_PASSWORD'),
            'can_send' => true,
            'can_receive' => false,
            'label' => 'No-reply',
            'description' => 'Transactional / app send-only',
        ],
        'support' => [
            'id' => 'support',
            'address' => env('SUPPORT_MAIL_ADDRESS', 'support@skillcrunch.in'),
            'name' => env('SUPPORT_MAIL_FROM_NAME', 'SkillCrunch Support'),
            'mailer' => 'support',
            'username' => env('SUPPORT_MAIL_USERNAME', env('SUPPORT_MAIL_ADDRESS', 'support@skillcrunch.in')),
            'password' => env('SUPPORT_MAIL_PASSWORD', env('MAIL_PASSWORD')),
            'can_send' => true,
            'can_receive' => true,
            'label' => 'Support',
            'description' => 'Product support inbox',
        ],
        'clubs' => [
            'id' => 'clubs',
            'address' => env('CLUBS_MAIL_ADDRESS', 'clubs@skillcrunch.in'),
            'name' => env('CLUBS_MAIL_FROM_NAME', 'SkillCrunch Clubs'),
            'mailer' => 'clubs',
            'username' => env('CLUBS_MAIL_USERNAME', env('CLUBS_MAIL_ADDRESS', 'clubs@skillcrunch.in')),
            'password' => env('CLUBS_MAIL_PASSWORD', env('MAIL_PASSWORD')),
            'can_send' => true,
            'can_receive' => true,
            'label' => 'Clubs',
            'description' => 'Club operations',
        ],
        'partnership' => [
            'id' => 'partnership',
            'address' => env('PARTNERSHIP_INBOX', 'partnership@skillcrunch.in'),
            'name' => env('PARTNERSHIP_FROM_NAME', 'SkillCrunch Partnerships'),
            'mailer' => 'partnership',
            'username' => env('PARTNERSHIP_MAIL_USERNAME', env('PARTNERSHIP_INBOX', 'partnership@skillcrunch.in')),
            'password' => env('PARTNERSHIP_MAIL_PASSWORD', env('MAIL_PASSWORD')),
            'can_send' => true,
            'can_receive' => true,
            'label' => 'Partnerships',
            'description' => 'Partnership intake',
        ],
        'privacy' => [
            'id' => 'privacy',
            'address' => env('PRIVACY_MAIL_ADDRESS', 'privacy@skillcrunch.in'),
            'name' => env('PRIVACY_MAIL_FROM_NAME', 'SkillCrunch Privacy'),
            'mailer' => 'privacy',
            'username' => env('PRIVACY_MAIL_USERNAME', env('PRIVACY_MAIL_ADDRESS', 'privacy@skillcrunch.in')),
            'password' => env('PRIVACY_MAIL_PASSWORD', env('MAIL_PASSWORD')),
            'can_send' => true,
            'can_receive' => true,
            'label' => 'Privacy',
            'description' => 'Privacy / data requests',
        ],
        'legal' => [
            'id' => 'legal',
            'address' => env('LEGAL_MAIL_ADDRESS', 'legal@skillcrunch.in'),
            'name' => env('LEGAL_MAIL_FROM_NAME', 'SkillCrunch Legal'),
            'mailer' => 'legal',
            'username' => env('LEGAL_MAIL_USERNAME', env('LEGAL_MAIL_ADDRESS', 'legal@skillcrunch.in')),
            'password' => env('LEGAL_MAIL_PASSWORD', env('MAIL_PASSWORD')),
            'can_send' => true,
            'can_receive' => true,
            'label' => 'Legal',
            'description' => 'Legal correspondence',
        ],
        'grievance' => [
            'id' => 'grievance',
            'address' => env('GRIEVANCE_MAIL_ADDRESS', 'grievance@skillcrunch.in'),
            'name' => env('GRIEVANCE_MAIL_FROM_NAME', 'SkillCrunch Grievance'),
            'mailer' => 'grievance',
            'username' => env('GRIEVANCE_MAIL_USERNAME', env('GRIEVANCE_MAIL_ADDRESS', 'grievance@skillcrunch.in')),
            'password' => env('GRIEVANCE_MAIL_PASSWORD', env('MAIL_PASSWORD')),
            'can_send' => true,
            'can_receive' => true,
            'label' => 'Grievance',
            'description' => 'Grievance officer',
        ],
    ],
];
