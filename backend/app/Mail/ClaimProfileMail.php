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

class ClaimProfileMail extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public function __construct(
        public User $user,
        public string $token,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Claim your SkillCrunch Campus profile');
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.simple',
            with: [
                'eyebrow' => 'Your profile is ready',
                'title' => 'Set a password',
                'body' => 'Manage tickets, certificates, and your public campus profile.',
                'ctaLabel' => 'Set password',
                'ctaUrl' => FrontendUrl::claim($this->user->email, $this->token),
                'secondaryLabel' => 'Sign in',
                'secondaryUrl' => FrontendUrl::login('student'),
            ],
        );
    }
}
