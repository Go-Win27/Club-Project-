<?php

namespace App\Support;

use Illuminate\Contracts\Mail\Mailable as MailableContract;
use Illuminate\Support\Facades\Mail;

/**
 * Deliver transactional mail immediately so Hostinger cron lag cannot
 * leave OTPs / tickets stuck in the jobs table after the API returns success.
 */
class TransactionalMail
{
    /**
     * Send now, bypassing ShouldQueue on the mailable.
     */
    public static function send(string|array $to, MailableContract $mailable, ?string $mailer = null): void
    {
        $pending = $mailer
            ? Mail::mailer($mailer)->to($to)
            : Mail::to($to);

        $pending->sendNow($mailable);
    }

    /**
     * Queue for bulk / non-urgent fan-out (event cancel, schedule updates).
     */
    public static function queue(string|array $to, MailableContract $mailable, ?string $mailer = null): void
    {
        $pending = $mailer
            ? Mail::mailer($mailer)->to($to)
            : Mail::to($to);

        $pending->queue($mailable);
    }
}
