<?php

namespace App\Mail;

use App\Models\Club;
use App\Models\Event;
use App\Support\ClubMail;
use App\Support\EmailBrand;
use App\Support\EventIcsInvite;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class GenericHtmlMail extends Mailable
{
    use Queueable, SendsWithClubReplyTo, SerializesModels;

    public function __construct(
        public string $emailSubject,
        public string $htmlBody,
        public ?Club $club = null,
        public ?Event $event = null,
        public ?string $attendeeEmail = null,
        public ?string $attendeeName = null,
        public ?string $accent = null,
        /** When false (e.g. notifying the club itself), skip club Reply-To. */
        public bool $replyToClub = true,
    ) {}

    public function envelope(): Envelope
    {
        if ($this->replyToClub) {
            return $this->clubEnvelope($this->emailSubject, $this->club);
        }

        return new Envelope(subject: $this->emailSubject);
    }

    public function content(): Content
    {
        $brand = EmailBrand::for($this->club);
        $accent = is_string($this->accent) && trim($this->accent) !== ''
            ? EmailBrand::normalizeHex($this->accent, $brand['accent'])
            : $brand['accent'];

        $view = [
            'html' => $this->htmlBody,
            'club' => $this->club,
            'brand' => $brand,
            'accent' => $accent,
            'from_address' => config('mail.from.address'),
        ];

        if ($this->replyToClub) {
            $view['reply_to_address'] = ClubMail::replyAddress($this->club);
            $view['reply_to_club_name'] = $this->club?->name;
        }

        return new Content(
            view: 'emails.html',
            with: $view,
        );
    }

    /**
     * @return array<int, Attachment>
     */
    public function attachments(): array
    {
        if (! $this->event || ! $this->attendeeEmail) {
            return [];
        }

        $attachment = EventIcsInvite::attachment(
            $this->event,
            $this->attendeeEmail,
            $this->attendeeName,
            $this->club ?? $this->event->club,
        );

        return $attachment ? [$attachment] : [];
    }
}
