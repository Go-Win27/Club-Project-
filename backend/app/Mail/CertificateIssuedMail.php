<?php

namespace App\Mail;

use App\Models\Certificate;
use App\Models\Template;
use App\Services\DefaultTemplateService;
use App\Services\EmailRenderService;
use App\Services\MergeTagService;
use App\Support\FrontendUrl;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Storage;

class CertificateIssuedMail extends Mailable implements ShouldQueue
{
    use Queueable, SendsWithClubReplyTo, SerializesModels;

    public function __construct(
        public Certificate $certificate,
    ) {}

    public function envelope(): Envelope
    {
        $reg = $this->certificate->registration;
        $event = $reg?->event;
        $club = $event?->club;
        $template = $this->template($club?->id);
        $eventTitle = $event?->title ?: 'your event';
        $subject = $template?->subject ?: 'Your certificate for '.$eventTitle;

        $vars = $this->vars();
        $rendered = app(MergeTagService::class)->render($subject, $vars);

        return $this->clubEnvelope(
            trim(strip_tags($rendered)) ?: 'Your certificate for '.$eventTitle,
            $club
        );
    }

    public function content(): Content
    {
        $reg = $this->certificate->registration;
        $club = $reg?->event?->club;
        $template = $this->template($club?->id);
        $vars = $this->vars();
        $defaults = app(DefaultTemplateService::class);
        $renderer = app(EmailRenderService::class);

        if ($template && $defaults->hasInvitationTheme($template->theme)) {
            $html = $renderer->bodyFromTemplate($template, $vars);

            return new Content(
                view: 'emails.html',
                with: $this->withClubReplyData($club, [
                    'html' => $html,
                    'certificate' => $this->certificate,
                ]),
            );
        }

        $eventTitle = $reg?->event?->title ?: 'your event';
        $eventSlug = $reg?->event?->slug;

        return new Content(
            view: 'emails.simple',
            with: $this->withClubReplyData($club, [
                'eyebrow' => 'Certificate ready',
                'title' => $eventTitle,
                'body' => 'Hi '.($reg?->name ?: 'there').', your verified certificate for '.$eventTitle.' is attached. You can also verify it online anytime.',
                'ctaLabel' => 'Verify certificate',
                'ctaUrl' => FrontendUrl::verify($this->certificate->verify_code),
                'secondaryLabel' => $eventSlug ? 'Event page' : null,
                'secondaryUrl' => $eventSlug ? FrontendUrl::event($eventSlug) : null,
                'certificate' => $this->certificate,
            ]),
        );
    }

    public function attachments(): array
    {
        $path = $this->certificate->pdf_path;
        if (! $path || ! Storage::disk('public')->exists($path)) {
            return [];
        }

        return [
            Attachment::fromStorageDisk('public', $path)
                ->as($this->certificate->serial.'.pdf')
                ->withMime('application/pdf'),
        ];
    }

    private function template(?int $clubId): ?Template
    {
        if (! $clubId) {
            return null;
        }

        return Template::query()
            ->where('club_id', $clubId)
            ->where('type', 'email')
            ->where('key', 'email.certificate_issued')
            ->first();
    }

    /**
     * @return array<string, string>
     */
    private function vars(): array
    {
        $reg = $this->certificate->registration;
        $event = $reg?->event;
        $club = $event?->club;

        return app(MergeTagService::class)->eventVars([
            'participant_name' => $reg?->name ?? '',
            'event_name' => $event?->title ?? '',
            'club_name' => $club?->name ?? '',
            'college_name' => $club?->college_name ?? '',
            'venue' => $event?->venue ?? '',
            'starts_at' => $event?->starts_at
                ? $event->starts_at->timezone($event->timezone ?? 'Asia/Kolkata')->format('d M Y')
                : '',
            'verify_url' => FrontendUrl::verify($this->certificate->verify_code),
            'event_url' => $event?->slug ? FrontendUrl::event($event->slug) : '',
            'club_url' => $club?->slug ? FrontendUrl::club($club->slug) : '',
        ]);
    }
}
