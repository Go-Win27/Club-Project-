<?php

namespace App\Mail;

use App\Models\PartnershipRequest;
use App\Support\FrontendUrl;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Sent synchronously on ops reject so the club gets an immediate update. */
class PartnershipRequestRejectedMail extends Mailable
{
    use SendsAsPartnership, SerializesModels;

    /** Dedicated Hostinger mailbox — must match SMTP auth user. */
    public $mailer = 'partnership';

    public function __construct(public PartnershipRequest $request) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            from: $this->partnershipFrom(),
            to: [new Address($this->request->email, $this->request->name)],
            replyTo: [$this->partnershipFrom()],
            subject: 'Update on your SkillCrunch Campus partnership request',
        );
    }

    public function content(): Content
    {
        $extra = filled($this->request->notes)
            ? "\n\nNote from our team: ".$this->request->notes
            : '';

        return new Content(
            view: 'emails.simple',
            with: [
                'eyebrow' => 'Partnership',
                'title' => 'We cannot onboard '.$this->request->club_name.' right now',
                'body' => 'Thanks for your interest in SkillCrunch Campus. After review we are not able to issue an invite for this request at the moment. You are welcome to reply to this email if you have more context.'.$extra,
                'ctaLabel' => 'Contact partnerships',
                'ctaUrl' => 'mailto:'.$this->partnershipInbox(),
                'secondaryLabel' => 'Visit Campus',
                'secondaryUrl' => FrontendUrl::make('/'),
                'from_address' => $this->partnershipInbox(),
            ],
        );
    }
}
