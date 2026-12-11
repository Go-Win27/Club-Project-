<?php

namespace App\Mail;

use App\Models\Club;
use App\Models\InviteLink;
use App\Support\FrontendUrl;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class MemberInviteMail extends Mailable implements ShouldQueue
{
    use Queueable, SendsWithClubReplyTo, SerializesModels;

    public function __construct(
        public Club $club,
        public InviteLink $invite,
        public string $url,
    ) {}

    public function envelope(): Envelope
    {
        return $this->clubEnvelope('Join '.$this->club->name.' on SkillCrunch Campus', $this->club);
    }

    public function content(): Content
    {
        $role = $this->invite->meta['role'] ?? 'club_member';
        $asAdmin = $role === 'club_admin';

        return new Content(
            view: 'emails.simple',
            with: $this->withClubReplyData($this->club, [
                'eyebrow' => 'You\'re invited to',
                'title' => $this->club->name,
                'body' => $asAdmin
                    ? 'You\'ve been invited to join '.$this->club->name.' with Club OS admin access. Open the link below to accept and set up your account.'
                    : 'You\'ve been invited to join '.$this->club->name.' as a member. Open the link below to create your account and stay updated on events.',
                'ctaLabel' => 'Accept invite',
                'ctaUrl' => $this->url,
                'secondaryLabel' => 'View club page',
                'secondaryUrl' => FrontendUrl::club($this->club->slug),
            ]),
        );
    }
}
