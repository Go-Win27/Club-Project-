<?php

namespace App\Mail;

use App\Models\User;
use App\Support\FrontendUrl;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class PasswordResetMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public User $user,
        public string $token,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Reset your SkillCrunch Campus password');
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.simple',
            with: [
                'eyebrow' => 'Password reset',
                'title' => 'Choose a new password',
                'body' => 'This link expires in 60 minutes. Ignore this email if you did not request it.',
                'ctaLabel' => 'Reset password',
                'ctaUrl' => FrontendUrl::resetPassword($this->user->email, $this->token),
                'secondaryLabel' => 'Back to sign in',
                'secondaryUrl' => FrontendUrl::login(),
            ],
        );
    }
}
