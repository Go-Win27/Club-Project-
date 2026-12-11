<?php

namespace App\Support;

use App\Models\Club;
use Illuminate\Mail\Mailables\Address;

/**
 * Resolve the club/community inbox used as Reply-To on outbound club mail.
 * From stays on the platform mailbox (Hostinger SMTP); replies go to the club.
 */
class ClubMail
{
    public static function replyAddress(?Club $club): ?string
    {
        if (! $club) {
            return null;
        }

        $email = strtolower(trim((string) ($club->contact_email ?? '')));
        if ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL)) {
            return $email;
        }

        return null;
    }

    public static function replyTo(?Club $club): ?Address
    {
        $email = self::replyAddress($club);
        if (! $email) {
            return null;
        }

        $name = trim((string) ($club?->name ?? ''));

        return new Address($email, $name !== '' ? $name : null);
    }

    /**
     * @return list<Address>
     */
    public static function replyToList(?Club $club): array
    {
        $address = self::replyTo($club);

        return $address ? [$address] : [];
    }
}
