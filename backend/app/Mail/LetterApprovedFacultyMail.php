<?php

namespace App\Mail;

use App\Models\Letter;
use App\Models\Template;
use App\Services\DefaultTemplateService;
use App\Services\EmailRenderService;
use App\Services\MergeTagService;
use App\Support\EmailHtml;
use App\Support\EventEmailFormat;
use App\Support\FrontendUrl;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Stamped approved permission letter sent back to faculty. */
class LetterApprovedFacultyMail extends Mailable
{
    use Queueable, SendsWithClubReplyTo, SerializesModels;

    public function __construct(
        public Letter $letter,
    ) {}

    public function envelope(): Envelope
    {
        $this->letter->loadMissing(['club', 'event']);
        $event = $this->letter->event;
        $club = $this->letter->club;
        $template = $this->resolveTemplate($club?->id);
        $label = $event?->title ?: ($this->letter->title ?: 'permission letter');
        $default = 'Approved letter: '.$label;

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
            $title = $this->letter->title ?: (($club?->name ?: 'Club').' permission letter');
            $body = "Dear {$faculty},\n\n"
                .'Thank you for approving the permission letter'
                .($event?->title ? ' for '.$event->title : '')
                .' from '.($club?->name ?: 'the club').'.'
                ."\n\nA stamped PDF copy is attached for your records.";

            $ctaLabel = $event?->slug ? 'Event page' : ($club?->slug ? 'Club page' : '');
            $ctaUrl = $event?->slug
                ? FrontendUrl::event($event->slug)
                : ($club?->slug ? FrontendUrl::club($club->slug) : '');

            $html = EmailHtml::notice(
                'Letter approved',
                $title,
                $body,
                $ctaLabel,
                $ctaUrl,
                '#0f766e',
            );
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
            ->where('key', 'email.letter_approved_faculty')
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
            'letter_url' => FrontendUrl::letter((int) $this->letter->id),
        ]);
    }
}
