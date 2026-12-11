<?php

namespace App\Mail;

use App\Models\Event;
use App\Models\EventPerson;
use App\Support\EmailHtml;
use App\Support\EventEmailFormat;
use App\Support\EventIcsInvite;
use App\Support\FrontendUrl;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class EventPersonInviteMail extends Mailable implements ShouldQueue
{
    use Queueable, SendsWithClubReplyTo, SerializesModels;

    public function __construct(
        public EventPerson $person,
        public Event $event,
    ) {}

    public function envelope(): Envelope
    {
        $this->event->loadMissing('club');

        return $this->clubEnvelope(
            'You\'re invited to '.$this->event->title,
            $this->event->club
        );
    }

    public function content(): Content
    {
        $event = $this->event->loadMissing('club');
        $club = $event->club;
        $clubName = $club?->name ?? 'the organizing club';
        $role = $this->person->kindLabel();
        $dates = EventEmailFormat::for($event);
        $eventUrl = FrontendUrl::event($event->slug);
        $clubUrl = $club?->slug ? FrontendUrl::club($club->slug) : $eventUrl;
        $googleCalendarUrl = EventIcsInvite::googleUrl($event);

        $extra = [
            ['label' => 'Your role', 'value' => ucfirst($role)],
        ];
        if (filled($this->person->session_title)) {
            $extra[] = ['label' => 'Your session', 'value' => (string) $this->person->session_title];
        }

        $html = EmailHtml::invitation([
            'eyebrow' => 'You\'re invited to',
            'title' => $event->title,
            'starts_month' => $dates['starts_month'],
            'starts_day' => $dates['starts_day'],
            'starts_date_label' => $dates['starts_date_label'] ?: 'Date TBA',
            'starts_time_label' => $dates['starts_time_label'],
            'venue' => $dates['venue'],
            'body' => 'Hi '.$this->person->name.', '.$clubName.' has invited you as a '.$role.'.',
            'cta_label' => 'View event',
            'cta_url' => $eventUrl,
            'secondary_label' => 'Club page',
            'secondary_url' => $clubUrl,
            'google_calendar_url' => $googleCalendarUrl,
            'extra_rows' => $extra,
        ]);
        $html = EmailHtml::ensureCalendarButton($html, $googleCalendarUrl);

        return new Content(
            view: 'emails.html',
            with: $this->withClubReplyData($club, [
                'html' => $html,
                'event' => $event,
            ]),
        );
    }

    /**
     * @return array<int, Attachment>
     */
    public function attachments(): array
    {
        $email = (string) ($this->person->email ?? '');
        if ($email === '') {
            return [];
        }

        $attachment = EventIcsInvite::attachment(
            $this->event,
            $email,
            (string) $this->person->name,
            $this->event->club,
        );

        return $attachment ? [$attachment] : [];
    }
}
