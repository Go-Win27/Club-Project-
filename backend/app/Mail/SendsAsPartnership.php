<?php

namespace App\Mail;

use Illuminate\Mail\Mailables\Address;

/**
 * Helpers for partnership From / inbox. Each mailable also sets
 * `public ?string $mailer = 'partnership'` so the dedicated SMTP
 * transport survives queue serialization.
 */
trait SendsAsPartnership
{
    protected function partnershipFrom(): Address
    {
        return new Address(
            (string) config('campus.partnership_inbox'),
            (string) config('campus.partnership_from_name', 'SkillCrunch Partnerships'),
        );
    }

    protected function partnershipInbox(): string
    {
        return (string) config('campus.partnership_inbox');
    }
}
