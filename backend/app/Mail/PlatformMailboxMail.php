<?php

namespace App\Mail;

use App\Support\PlatformMailboxHtml;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Mail\Mailables\Headers;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Str;

class PlatformMailboxMail extends Mailable
{
    use SerializesModels;

    public string $rfcMessageId;

    /**
     * @param  list<string>  $toAddresses
     */
    public function __construct(
        public string $emailSubject,
        public string $bodyText,
        public string $fromAddress,
        public string $fromName,
        public array $toAddresses = [],
        public ?string $inReplyTo = null,
        public ?string $references = null,
        public ?string $ctaLabel = null,
        public ?string $ctaUrl = null,
        ?string $messageId = null,
    ) {
        $id = trim((string) $messageId);
        if ($id === '') {
            $id = Str::uuid()->toString().'@skillcrunch.in';
        }
        $this->rfcMessageId = Str::of($id)->trim('<>')->lower()->value();
    }

    public function envelope(): Envelope
    {
        return new Envelope(
            from: new Address($this->fromAddress, $this->fromName),
            replyTo: [new Address($this->fromAddress, $this->fromName)],
            subject: $this->emailSubject,
        );
    }

    public function headers(): Headers
    {
        $references = [];
        foreach (preg_split('/\s+/', trim((string) $this->references)) ?: [] as $ref) {
            $ref = trim($ref);
            if ($ref !== '') {
                $references[] = $ref;
            }
        }

        $text = [];
        if ($this->inReplyTo) {
            $text['In-Reply-To'] = Str::of($this->inReplyTo)->start('<')->finish('>')->value();
        }

        return new Headers(
            messageId: $this->rfcMessageId,
            references: $references,
            text: $text,
        );
    }

    public function content(): Content
    {
        // Render once via shared helper so Sent copies match the wire email.
        return new Content(
            htmlString: PlatformMailboxHtml::render(
                $this->bodyText,
                $this->fromAddress,
                $this->emailSubject,
                $this->ctaLabel,
                $this->ctaUrl,
            ),
        );
    }

    /** Angle-bracket Message-ID stored on mailbox_messages / used for threading. */
    public function storedMessageId(): string
    {
        return '<'.$this->rfcMessageId.'>';
    }
}
