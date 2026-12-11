<?php

namespace App\Mail;

use App\Models\Club;
use App\Models\User;
use App\Support\FrontendUrl;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class MemberAddedMail extends Mailable implements ShouldQueue
{
    use Queueable, SendsWithClubReplyTo, SerializesModels;

    public function __construct(
        public User $user,
        public Club $club,
        public string $role,
        public ?string $token = null,
        public bool $workspace = false,
    ) {}

    public function envelope(): Envelope
    {
        return $this->clubEnvelope('You have been added to '.$this->club->name, $this->club);
    }

    public function content(): Content
    {
        $needsPassword = filled($this->token);

        return new Content(
            view: 'emails.simple',
            with: $this->withClubReplyData($this->club, [
                'eyebrow' => 'Welcome to',
                'title' => $this->club->name,
                'body' => $needsPassword
                    ? 'You were added to '.$this->club->name.'. Set a password to access your account and stay connected with the club.'
                    : ($this->workspace
                        ? 'You now have Club OS access for '.$this->club->name.'. Sign in with Club Leader login to manage events, emails, and letters.'
                        : 'You are now a member of '.$this->club->name.'. Use Student Login for tickets, memberships, and certificates.'),
                'ctaLabel' => $needsPassword ? 'Set password' : 'Sign in',
                'ctaUrl' => $needsPassword
                    ? FrontendUrl::resetPassword($this->user->email, $this->token)
                    : FrontendUrl::login($this->workspace ? 'club' : 'student'),
                'secondaryLabel' => 'View club page',
                'secondaryUrl' => FrontendUrl::club($this->club->slug),
            ]),
        );
    }
}
