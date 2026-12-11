<?php

return [

    // Filesystem disk holding vault files (see config/filesystems.php).
    'disk' => env('DOCUMENTS_DISK', 'documents'),

    // Largest single file accepted. The effective limit is also capped by PHP's
    // upload_max_filesize / post_max_size (reported to clients in the API meta).
    'max_file_mb' => (int) env('DOCUMENTS_MAX_FILE_MB', 20),

    // Storage allowance per club, trash included (trashed files still use disk).
    'club_quota_mb' => (int) env('DOCUMENTS_CLUB_QUOTA_MB', 1024),

    // Trashed files are purged permanently after this many days.
    'trash_days' => (int) env('DOCUMENTS_TRASH_DAYS', 30),

    // Signed view/download links stay valid this long.
    'link_minutes' => (int) env('DOCUMENTS_LINK_MINUTES', 10),

    'allowed_extensions' => [
        'pdf',
        'jpg', 'jpeg', 'png', 'webp', 'heic', 'heif',
        'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
        'txt', 'csv',
    ],

    // Created for every club the first time the vault is opened.
    'default_folders' => [
        'Permission letters',
        'Bills & receipts',
        'Event reports',
        'MoUs & sponsorship',
        'Meeting minutes',
        'Attendance sheets',
        'Club registration & constitution',
    ],
];
