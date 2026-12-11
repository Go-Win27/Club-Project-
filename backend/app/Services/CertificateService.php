<?php

namespace App\Services;

use App\Mail\CertificateIssuedMail;
use App\Models\Certificate;
use App\Models\Event;
use App\Models\Registration;
use App\Models\Template;
use App\Support\FrontendUrl;
use App\Support\MediaUrl;
use App\Support\TransactionalMail;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Support\Str;
use Throwable;

class CertificateService
{
    public function __construct(
        private MediaService $media,
        private MergeTagService $mergeTags,
    ) {}

    public function issueFor(Registration $registration, ?int $templateId = null): Certificate
    {
        $registration->loadMissing(['event.club', 'event.sponsors', 'certificate']);

        if ($registration->certificate) {
            return $registration->certificate;
        }

        if (! $registration->isConfirmed()) {
            abort(422, 'Registration is not confirmed.');
        }

        $event = $registration->event;
        $club = $event?->club;

        if (! $event || ! $club) {
            abort(422, 'Event or club is no longer available.');
        }

        $templateQuery = Template::where('club_id', $club->id)->where('type', 'certificate');
        $template = $templateId
            ? (clone $templateQuery)->where('id', $templateId)->first()
            : ($event->certificate_template_id
                ? (clone $templateQuery)->where('id', $event->certificate_template_id)->first()
                : $templateQuery->orderByDesc('is_default')->first());

        $serial = $this->uniqueSerial();
        $verify = Str::upper(Str::random(10));
        $college = $club->college_name ?? $registration->college ?? '';
        $venue = $event->venue ?? '';
        $startsAtLabel = $event->starts_at
            ? $event->starts_at->timezone($event->timezone ?? 'Asia/Kolkata')->format('d M Y')
            : '';
        $certSponsors = $event->sponsors
            ->where('show_on_certificate', true)
            ->values();
        $sponsorNames = $certSponsors->pluck('name')->filter()->values();
        $sponsorsLine = $this->sponsorsLine($sponsorNames->all());
        $titleSponsor = $certSponsors->firstWhere('tier', 'title') ?? $certSponsors->first();

        $vars = $this->mergeTags->eventVars([
            'participant_name' => $registration->name,
            'event_name' => $event->title,
            'club_name' => $club->name,
            'college_name' => $college,
            'college_clause' => $college !== '' ? ', '.$college : '',
            'starts_at' => $startsAtLabel,
            'venue' => $venue,
            'venue_clause' => $venue !== '' ? ' at '.$venue : '',
            'date_clause' => $startsAtLabel !== '' ? ' on '.$startsAtLabel : '',
            'sponsor_name' => $titleSponsor?->name ?? '',
            'sponsor_names' => $sponsorNames->implode(', '),
            'sponsors_line' => $sponsorsLine,
            'verify_url' => FrontendUrl::verify($verify),
        ]);

        $body = $this->mergeTags->render($template?->body_html, $vars);
        // Drop empty sponsor paragraph if no sponsors were set.
        $body = preg_replace('/<p[^>]*>\s*<\/p>/i', '', $body) ?? $body;
        $title = $this->mergeTags->render($template?->subject ?: 'Certificate of Participation', $vars);

        $sponsorPayload = $certSponsors->map(fn ($s) => [
            'name' => $s->name,
            'tier' => $s->tier,
            'logoPath' => MediaUrl::localFile($s->logo_path),
        ])->all();

        $pdf = Pdf::loadView('pdf.certificate', [
            'club' => $club,
            'event' => $event,
            'registration' => $registration,
            'title' => $title,
            'body' => $body,
            'serial' => $serial,
            'verifyUrl' => FrontendUrl::verify($verify),
            'logoPath' => MediaUrl::localFile($club->logo_path),
            'signaturePath' => MediaUrl::localFile($club->signature_path),
            'issuedAt' => now()->timezone($event->timezone ?? 'Asia/Kolkata')->format('d M Y'),
            'sponsors' => $sponsorPayload,
        ])->setPaper('a4', 'landscape');

        $path = 'certificates/'.$event->id.'/'.$serial.'.pdf';
        $this->media->storeContents($path, $pdf->output());

        $certificate = Certificate::create([
            'registration_id' => $registration->id,
            'template_id' => $template?->id,
            'pdf_path' => $path,
            'serial' => $serial,
            'verify_code' => $verify,
            'issued_at' => now(),
        ]);

        try {
            TransactionalMail::send($registration->email, new CertificateIssuedMail($certificate->load('registration.event.club')));
        } catch (Throwable $e) {
            report($e);
        }

        return $certificate;
    }

    public function issueDueForEventEnd(): int
    {
        $events = Event::query()
            ->where('certificates_enabled', true)
            ->where('certificate_trigger', 'on_event_end')
            ->where('status', '!=', 'cancelled')
            ->where('ends_at', '<=', now())
            ->get();

        $count = 0;

        foreach ($events as $event) {
            $regs = $event->registrations()
                ->checkedIn()
                ->whereDoesntHave('certificate')
                ->get();

            foreach ($regs as $reg) {
                try {
                    $this->issueFor($reg);
                    $count++;
                } catch (Throwable $e) {
                    report($e);
                }
            }
        }

        return $count;
    }

    /**
     * @param  list<string>  $names
     */
    private function sponsorsLine(array $names): string
    {
        $names = array_values(array_filter($names));
        if ($names === []) {
            return '';
        }

        if (count($names) === 1) {
            return 'Proudly supported by '.$names[0].'.';
        }

        $last = array_pop($names);

        return 'Proudly supported by '.implode(', ', $names).' & '.$last.'.';
    }

    private function uniqueSerial(): string
    {
        do {
            $serial = 'CERT-'.now()->format('Y').'-'.strtoupper(Str::random(6));
        } while (Certificate::where('serial', $serial)->exists());

        return $serial;
    }
}
