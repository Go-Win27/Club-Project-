<?php

namespace App\Mail;

use App\Models\Letter;
use App\Models\Template;
use App\Services\DefaultTemplateService;
use App\Services\EmailRenderService;
use App\Services\MergeTagService;
use App\Support\EmailHtml;
use App\Support\EventEmailFormat;
use App\Support\EventIcsInvite;
use App\Support\FrontendUrl;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class LetterApprovalMail extends Mailable
{
    use Queueable, SendsWithClubReplyTo, SerializesModels;

    public function __construct(
        public Letter $letter,
        public string $otp,
        public string $approveUrl,
    ) {}

    public function envelope(): Envelope
    {
        $this->letter->loadMissing(['club', 'event']);
        $event = $this->letter->event;
        $club = $this->letter->club;
        $template = $this->resolveTemplate($club?->id);
        $default = $event?->title
            ? 'Approval needed: '.$event->title
            : 'Approval needed: '.($this->letter->title ?: 'permission letter');

        $subject = $template?->subject ?: $default;
        $rendered = trim(strip_tags(app(MergeTagService::class)->render($subject, $this->vars())));

        return $this->clubEnvelope($rendered !== '' ? $rendered : $default, $club);
    }

    public function content(): Content
    {
        $this->letter->loadMissing(['club', 'event']);
        $club = $this->letter->club;
        $event = $this->letter->event;
        $vars = $this->vars();
        $template = $this->resolveTemplate($club?->id);
        $renderer = app(EmailRenderService::class);
        $defaults = app(DefaultTemplateService::class);

        if ($template && $defaults->hasInvitationTheme($template->theme)) {
            $html = $renderer->bodyFromTemplate($template, $vars);
        } else {
            $faculty = $this->letter->faculty_name ?: 'there';
            $title = $this->letter->title ?: (($club?->name ?: 'Club').' request');
            $body = "Dear {$faculty},\n\n"
                .($club?->name ?: 'The club').' has submitted an official letter'
                .($event?->title ? ' regarding '.$event->title : '')
                .' for your review.'
                ."\n\nA PDF copy of the letter is attached."
                ."\n\nYour one-time approval code is {$this->otp} (valid for 7 days)."
                ."\n\nOpen the secure link below to read the letter, enter the code, and approve or decline.";

            if ($event) {
                $dates = EventEmailFormat::for($event);
                $html = EmailHtml::invitation([
                    'eyebrow' => 'Faculty approval required',
                    'title' => $title,
                    'starts_month' => $dates['starts_month'],
                    'starts_day' => $dates['starts_day'],
                    'starts_date_label' => $dates['starts_date_label'] ?: 'Date TBA',
                    'starts_time_label' => $dates['starts_time_label'],
                    'venue' => $dates['venue'],
                    'body' => $body,
                    'cta_label' => 'Review letter',
                    'cta_url' => $this->approveUrl,
                    'secondary_label' => $event->slug ? 'Event page' : '',
                    'secondary_url' => $event->slug ? FrontendUrl::event($event->slug) : '',
                    'google_calendar_url' => EventIcsInvite::googleUrl($event),
                ]);
            } else {
                $html = EmailHtml::notice(
                    'Faculty approval required',
                    $title,
                    $body,
                    'Review letter',
                    $this->approveUrl,
                );
            }
        }

        return new Content(
            view: 'emails.html',
            with: $this->withClubReplyData($club, [
                'html' => $html,
                'letter' => $this->letter,
                'event' => $event,
            ]),
        );
    }

    /**
     * @return array<int, Attachment>
     */
    public function attachments(): array
    {
        return LetterPdfAttachment::for($this->letter);
    }

    private function resolveTemplate(?int $clubId): ?Template
    {
        if (! $clubId) {
            return null;
        }

        return Template::query()
            ->where('club_id', $clubId)
            ->where('type', 'email')
            ->where('key', 'email.permission_request')
            ->first();
    }

    /**
     * @return array<string, string>
     */
    private function vars(): array
    {
        $event = $this->letter->event;
        $club = $this->letter->club;
        $dates = EventEmailFormat::for($event);

        return app(MergeTagService::class)->eventVars([
            'faculty_name' => (string) ($this->letter->faculty_name ?? ''),
            'faculty_designation' => (string) ($this->letter->faculty_designation ?? ''),
            'event_name' => $event?->title ?? ($this->letter->title ?: 'Event'),
            'club_name' => $club?->name ?? '',
            'college_name' => $club?->college_name ?? '',
            'venue' => $dates['venue'],
            'starts_at' => $dates['starts_at'],
            'starts_month' => $dates['starts_month'],
            'starts_day' => $dates['starts_day'],
            'starts_date_label' => $dates['starts_date_label'],
            'starts_time_label' => $dates['starts_time_label'],
            'event_url' => $event?->slug ? FrontendUrl::event($event->slug) : '',
            'club_url' => $club?->slug ? FrontendUrl::club($club->slug) : '',
            'approve_url' => $this->approveUrl,
            'otp' => $this->otp,
            'google_calendar_url' => $event ? EventIcsInvite::googleUrl($event) : '',
        ]);
    }
}
