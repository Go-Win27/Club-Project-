<?php

namespace App\Mail;

use App\Models\Registration;
use App\Models\Template;
use App\Services\EmailRenderService;
use App\Services\MergeTagService;
use App\Services\TicketPdfService;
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

/**
 * Club-templated registration / event lifecycle mail (confirm, waitlist, cancel, update, etc.).
 */
class RegistrationStatusMail extends Mailable implements ShouldQueue
{
    use Queueable, SendsWithClubReplyTo, SerializesModels;

    /**
     * @param  array<string, string>  $extraVars
     */
    public function __construct(
        public Registration $registration,
        public string $templateKey = 'email.registration_confirmed',
        public bool $attachCalendar = false,
        public array $extraVars = [],
        public ?string $fallbackSubject = null,
        public ?string $fallbackEyebrow = null,
        public ?string $fallbackIntro = null,
    ) {}

    public function envelope(): Envelope
    {
        $event = $this->registration->event;
        $club = $event?->club;
        $template = $this->resolveTemplate($club?->id);
        $default = $this->fallbackSubject
            ?: $this->defaultSubject($event?->title ?: 'the event');

        $subject = $template?->subject ?: $default;
        $rendered = trim(strip_tags(app(MergeTagService::class)->render($subject, $this->vars())));

        return $this->clubEnvelope($rendered !== '' ? $rendered : $default, $club);
    }

    public function content(): Content
    {
        $event = $this->registration->event;
        $club = $event?->club;
        $dates = EventEmailFormat::for($event);
        $vars = $this->vars();
        $template = $this->resolveTemplate($club?->id);
        $renderer = app(EmailRenderService::class);

        if ($template) {
            $html = $renderer->bodyFromTemplate($template, $vars);
        } else {
            $ticketUrl = (string) ($vars['ticket_url'] ?? '');
            $eventUrl = (string) ($vars['event_url'] ?? '');
            $html = $renderer->composeBody([
                'eyebrow' => $this->fallbackEyebrow ?: 'Event update',
                'heading' => $event?->title ?: 'Event',
                'intro' => $this->fallbackIntro
                    ?: ("Hi {$this->registration->name}, here's an update about ".($event?->title ?: 'the event').'.'),
                'body' => '',
                'cta_label' => $ticketUrl !== '' ? 'View your ticket' : 'View event',
                'cta_url' => $ticketUrl !== '' ? $ticketUrl : $eventUrl,
                'secondary_label' => $ticketUrl !== '' ? 'Event details' : null,
                'secondary_url' => $ticketUrl !== '' ? $eventUrl : null,
                'google_calendar_url' => $vars['google_calendar_url'] ?? '',
                'show_details' => $this->attachCalendar,
                '_meta' => [
                    'starts_month' => $dates['starts_month'],
                    'starts_day' => $dates['starts_day'],
                    'starts_date_label' => $dates['starts_date_label'] ?: 'Date TBA',
                    'starts_time_label' => $dates['starts_time_label'],
                    'venue' => $dates['venue'],
                    'escape' => true,
                ],
            ], null, $vars);
        }

        return new Content(
            view: 'emails.html',
            with: $this->withClubReplyData($club, [
                'html' => $html,
                'event' => $event,
                'registration' => $this->registration,
            ]),
        );
    }

    /**
     * @return array<int, Attachment>
     */
    public function attachments(): array
    {
        $attachments = [];

        if ($this->attachCalendar) {
            $event = $this->registration->event;
            if ($event) {
                $ics = EventIcsInvite::attachment(
                    $event,
                    (string) $this->registration->email,
                    (string) $this->registration->name,
                    $event->club,
                );
                if ($ics) {
                    $attachments[] = $ics;
                }
            }
        }

        $ticketPdf = $this->ticketPdfAttachment();
        if ($ticketPdf) {
            $attachments[] = $ticketPdf;
        }

        return $attachments;
    }

    private function ticketPdfAttachment(): ?Attachment
    {
        if (! $this->registration->ticket_code || ! $this->registration->isConfirmed()) {
            return null;
        }

        $tickets = app(TicketPdfService::class);
        $binary = $tickets->output($this->registration);
        if ($binary === null || $binary === '') {
            return null;
        }

        return Attachment::fromData(
            fn () => $binary,
            $tickets->filename($this->registration),
        )->withMime('application/pdf');
    }

    private function resolveTemplate(?int $clubId): ?Template
    {
        if (! $clubId || $this->templateKey === '') {
            return null;
        }

        return Template::query()
            ->where('club_id', $clubId)
            ->where('type', 'email')
            ->where('key', $this->templateKey)
            ->first();
    }

    /**
     * @return array<string, string>
     */
    private function vars(): array
    {
        $event = $this->registration->event;
        $club = $event?->club;
        $dates = EventEmailFormat::for($event);
        $ticketUrl = $this->registration->ticket_code
            ? FrontendUrl::ticket($this->registration->ticket_code)
            : '';
        $eventUrl = $event?->slug ? FrontendUrl::event($event->slug) : '';

        return app(MergeTagService::class)->eventVars(array_merge([
            'participant_name' => $this->registration->name ?? '',
            'event_name' => $event?->title ?? '',
            'club_name' => $club?->name ?? '',
            'college_name' => $club?->college_name ?? '',
            'ticket_code' => $this->registration->ticket_code ?? '',
            'ticket_url' => $ticketUrl,
            'event_url' => $eventUrl,
            'club_url' => $club?->slug ? FrontendUrl::club($club->slug) : '',
            'google_calendar_url' => $event ? EventIcsInvite::googleUrl($event) : '',
            'venue' => $dates['venue'],
            'starts_at' => $dates['starts_at'],
            'starts_month' => $dates['starts_month'],
            'starts_day' => $dates['starts_day'],
            'starts_date_label' => $dates['starts_date_label'],
            'starts_time_label' => $dates['starts_time_label'],
            'qr_url' => $this->registration->qr_payload ?? '',
            'attend_url' => $this->registration->attendance_token
                ? FrontendUrl::attend($this->registration->attendance_token)
                : '',
        ], $this->extraVars));
    }

    private function defaultSubject(string $eventTitle): string
    {
        return match ($this->templateKey) {
            'email.registration_confirmed', 'email.waitlist_promoted' => "You're registered — {$eventTitle}",
            'email.registration_pending' => "Registration received — {$eventTitle}",
            'email.waitlist' => "You're on the waitlist — {$eventTitle}",
            'email.registration_rejected' => "Registration update — {$eventTitle}",
            'email.registration_cancelled' => "Registration cancelled — {$eventTitle}",
            'email.event_cancelled' => "Cancelled: {$eventTitle}",
            'email.event_update' => "Update: {$eventTitle}",
            'email.winner' => "Congratulations — {$eventTitle}",
            default => "Update — {$eventTitle}",
        };
    }
}
