<?php

namespace App\Mail;

use App\Models\Club;
use App\Support\ClubMail;
use Illuminate\Mail\Mailables\Envelope;

/**
 * Club-sent transactional mail: From = platform no-reply, Reply-To = club contact.
 */
trait SendsWithClubReplyTo
{
    protected function clubEnvelope(string $subject, ?Club $club): Envelope
    {
        return new Envelope(
            subject: $subject,
            replyTo: ClubMail::replyToList($club),
        );
    }

    /**
     * View data so the footer can explain where replies go.
     *
     * @param  array<string, mixed>  $extra
     * @return array<string, mixed>
     */
    protected function withClubReplyData(?Club $club, array $extra = []): array
    {
        return array_merge([
            'club' => $club,
            'from_address' => config('mail.from.address'),
            'reply_to_address' => ClubMail::replyAddress($club),
            'reply_to_club_name' => $club?->name,
        ], $extra);
    }
}
