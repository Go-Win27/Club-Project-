<?php

namespace App\Mail;

use App\Models\PartnershipRequest;
use App\Support\FrontendUrl;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class PartnershipRequestReceivedMail extends Mailable implements ShouldQueue
{
    use Queueable, SendsAsPartnership, SerializesModels;

    /** Dedicated Hostinger mailbox — must match SMTP auth user. */
    public $mailer = 'partnership';

    public function __construct(public PartnershipRequest $request) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            from: $this->partnershipFrom(),
            to: [new Address($this->request->email, $this->request->name)],
            replyTo: [$this->partnershipFrom()],
            subject: 'We received your SkillCrunch Campus partnership request',
        );
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.simple',
            with: [
                'eyebrow' => 'Partnership',
                'title' => 'Thanks, '.$this->request->name,
                'body' => 'We received the request for '.$this->request->club_name.' at '.$this->request->college_name.'. Our partnerships team will review it and email you next steps — usually an invite link to finish Club OS onboarding.',
                'ctaLabel' => 'Visit Campus',
                'ctaUrl' => FrontendUrl::make('/'),
                'secondaryLabel' => 'Email partnerships',
                'secondaryUrl' => 'mailto:'.$this->partnershipInbox(),
                'from_address' => $this->partnershipInbox(),
            ],
        );
    }
}
