<?php

namespace App\Mail;

use App\Models\Registration;

/**
 * Confirmed registration ticket email (PDF ticket + calendar invite attached).
 */
class RegistrationConfirmedMail extends RegistrationStatusMail
{
    public function __construct(Registration $registration)
    {
        parent::__construct(
            registration: $registration,
            templateKey: 'email.registration_confirmed',
            attachCalendar: true,
            fallbackSubject: null,
            fallbackEyebrow: 'Registration confirmed',
            fallbackIntro: null,
        );
    }
}
