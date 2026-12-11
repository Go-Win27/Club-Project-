<?php

namespace App\Mail;

use App\Models\PartnershipRequest;
use App\Support\FrontendUrl;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Sent synchronously on ops approve so the invite reaches the club immediately. */
class PartnershipInviteMail extends Mailable
{
    use SendsAsPartnership, SerializesModels;

    /** Dedicated Hostinger mailbox — must match SMTP auth user. */
    public $mailer = 'partnership';

    public function __construct(
        public PartnershipRequest $request,
        public string $inviteCode,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            from: $this->partnershipFrom(),
            to: [new Address($this->request->email, $this->request->name)],
            replyTo: [$this->partnershipFrom()],
            subject: 'Your SkillCrunch Campus invite for '.$this->request->club_name,
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.simple',
            with: [
                'eyebrow' => 'You\'re invited',
                'title' => 'Finish onboarding '.$this->request->club_name,
                'body' => 'Great news — your partnership request was approved. Use this single-use invite to create your Club OS workspace. It only works once, so open it when you are ready.',
                'ctaLabel' => 'Start club onboarding',
                'ctaUrl' => FrontendUrl::make('onboard?invite='.urlencode($this->inviteCode)),
                'secondaryLabel' => 'Questions? Email us',
                'secondaryUrl' => 'mailto:'.$this->partnershipInbox(),
                'from_address' => $this->partnershipInbox(),
            ],
        );
    }
}
