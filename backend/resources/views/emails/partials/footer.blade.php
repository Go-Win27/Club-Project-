{!! \App\Support\EmailFooter::render(
    $clubName ?? null,
    $homeUrl ?? null,
    [
        'tone' => $footer_tone ?? 'transactional',
        'from_address' => $from_address ?? null,
        'reply_to_address' => $reply_to_address ?? null,
        'reply_to_club_name' => $reply_to_club_name ?? null,
    ],
) !!}
