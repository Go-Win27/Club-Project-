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

class PartnershipRequestOpsMail extends Mailable implements ShouldQueue
{
    use Queueable, SendsAsPartnership, SerializesModels;

    /** Dedicated Hostinger mailbox — must match SMTP auth user. */
    public $mailer = 'partnership';

    public function __construct(public PartnershipRequest $request) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            from: $this->partnershipFrom(),
            to: [new Address($this->partnershipInbox())],
            replyTo: [new Address($this->request->email, $this->request->name)],
            subject: 'New club partnership request: '.$this->request->club_name,
        );
    }

    public function content(): Content
    {
        $lines = [
            'Name: '.$this->request->name,
            'Email: '.$this->request->email,
            'Phone: '.$this->request->phone,
            'Club: '.$this->request->club_name,
            'College: '.$this->request->college_name,
            'Social: '.($this->request->social_url ?: '—'),
            'Submitted: '.($this->request->created_at?->toDayDateTimeString() ?? 'now'),
        ];

        return new Content(
            view: 'emails.simple',
            with: [
                'eyebrow' => 'Partnership intake',
                'title' => $this->request->club_name.' wants to join Campus',
                'body' => implode("\n", $lines),
                'ctaLabel' => 'Open partnership queue',
                'ctaUrl' => FrontendUrl::make('ops/partnerships'),
                'secondaryLabel' => 'Reply to applicant',
                'secondaryUrl' => 'mailto:'.$this->request->email,
                'from_address' => $this->partnershipInbox(),
            ],
        );
    }
}
