<?php

namespace App\Mail;

use App\Support\EmailBrand;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class PlatformCustomMail extends Mailable
{
    use SerializesModels;

    public function __construct(
        public string $emailSubject,
        public string $bodyText,
        public ?string $ctaLabel = null,
        public ?string $ctaUrl = null,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->emailSubject);
    }

    public function content(): Content
    {
        $from = (string) config('mail.from.address', '');

        return new Content(
            view: 'emails.simple',
            with: [
                'eyebrow' => '',
                'title' => '',
                'body' => $this->bodyText,
                'ctaLabel' => $this->ctaLabel,
                'ctaUrl' => $this->ctaUrl,
                'preview_text' => $this->emailSubject,
                'brand' => EmailBrand::for(null),
                'footer_tone' => 'conversational',
                'from_address' => $from,
            ],
        );
    }
}
