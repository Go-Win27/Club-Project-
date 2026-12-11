<?php

namespace App\Services;

use App\Mail\GenericHtmlMail;
use App\Mail\LetterApprovalMail;
use App\Mail\LetterApprovedFacultyMail;
use App\Models\Club;
use App\Models\Letter;
use App\Models\LetterApproval;
use App\Models\Template;
use App\Models\User;
use App\Support\EmailHtml;
use App\Support\EventEmailFormat;
use App\Support\FrontendUrl;
use App\Support\MediaUrl;
use App\Support\TransactionalMail;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

class LetterService
{
    public function __construct(
        private MediaService $media,
        private MergeTagService $mergeTags,
        private EmailRenderService $emailRenderer,
    ) {}

    public function create(Club $club, User $actor, array $data): Letter
    {
        $event = $club->events()->find($data['event_id'] ?? null);
        $template = $club->templates()->where('type', 'letter')->find($data['template_id'] ?? null);
        $vars = $this->vars($club, $event, $data);

        $bodySource = $data['body_html'] ?? $template?->body_html;
        if (blank($bodySource)) {
            $bodySource = '<p>To,<br><strong>{{faculty_name}}</strong><br>{{faculty_designation}}<br>{{college_name}}</p><p>Respected Sir/Madam,</p><p>I write on behalf of <strong>{{club_name}}</strong> to request permission to organise <strong>{{event_name}}</strong>.</p><p><strong>Proposed details</strong><br>Date &amp; time: {{starts_at}}<br>Venue: {{venue}}</p><p>We request your kind approval.</p><p>Thanking you,</p>';
        }
        $body = $this->mergeTags->render($bodySource, $vars);

        $titleSource = $data['title'] ?? $template?->subject;
        $title = trim((string) $this->mergeTags->render($titleSource, $vars));
        if ($title === '') {
            $title = 'Permission — '.($event?->title ?? $club->name);
        }

        $letter = Letter::create([
            'club_id' => $club->id,
            'event_id' => $event?->id,
            'template_id' => $template?->id,
            'title' => $title,
            'body_html' => $body ?: '<p></p>',
            'faculty_name' => $data['faculty_name'],
            'faculty_email' => $data['faculty_email'],
            'faculty_designation' => $data['faculty_designation'] ?? null,
            'status' => 'draft',
            'created_by' => $actor->id,
        ]);

        $this->writePdf($letter->fresh(['club', 'event']));

        return $letter->fresh(['event']);
    }

    public function update(Letter $letter, array $data): Letter
    {
        if (! in_array($letter->status, ['draft', 'sent', 'expired', 'rejected'], true)) {
            throw ValidationException::withMessages([
                'status' => ['Approved letters cannot be edited. Create a new letter if you need a revision after approval.'],
            ]);
        }

        $club = $letter->club;
        $eventId = array_key_exists('event_id', $data) ? $data['event_id'] : $letter->event_id;
        $event = $eventId ? $club->events()->find($eventId) : null;
        $templateId = array_key_exists('template_id', $data) ? $data['template_id'] : $letter->template_id;
        $template = $templateId ? $club->templates()->where('type', 'letter')->find($templateId) : null;

        $faculty = [
            'faculty_name' => $data['faculty_name'] ?? $letter->faculty_name,
            'faculty_designation' => $data['faculty_designation'] ?? $letter->faculty_designation ?? '',
            'title' => $data['title'] ?? $letter->title,
        ];
        $vars = $this->vars($club, $event, $faculty);

        $bodySource = $data['body_html'] ?? $letter->body_html;
        if (! empty($data['refresh_from_template']) && $template?->body_html) {
            $bodySource = $template->body_html;
        }
        $body = $this->mergeTags->render($bodySource, $vars);

        $titleSource = $data['title'] ?? $letter->title;
        if (! empty($data['refresh_from_template']) && blank($data['title'] ?? null) && $template?->subject) {
            $titleSource = $template->subject;
        }
        $title = trim((string) $this->mergeTags->render($titleSource, $vars));
        if ($title === '') {
            $title = 'Permission — '.($event?->title ?? $club->name);
        }

        $wasSent = $letter->status === 'sent';

        $letter->update([
            'event_id' => $event?->id,
            'template_id' => $template?->id,
            'title' => $title,
            'body_html' => $body ?: '<p></p>',
            'faculty_name' => $faculty['faculty_name'],
            'faculty_email' => $data['faculty_email'] ?? $letter->faculty_email,
            'faculty_designation' => $data['faculty_designation'] ?? $letter->faculty_designation,
            'status' => 'draft',
        ]);

        if ($wasSent) {
            $this->voidOpenApprovals($letter);
        }

        $this->writePdf($letter->fresh(['club', 'event']));

        return $letter->fresh(['event']);
    }

    public function sendForApproval(Letter $letter): Letter
    {
        if (! in_array($letter->status, ['draft', 'sent', 'expired', 'rejected'], true)) {
            throw ValidationException::withMessages([
                'status' => ['This letter cannot be sent for approval in its current status.'],
            ]);
        }

        $letter->load(['club', 'event']);

        if (blank($letter->faculty_email)) {
            throw ValidationException::withMessages([
                'faculty_email' => ['Add a faculty email before sending the approval request.'],
            ]);
        }

        if (blank($letter->club?->signature_path)) {
            throw ValidationException::withMessages([
                'signature' => ['Upload the club president or leader signature under Profile → Branding before sending a permission letter.'],
            ]);
        }

        if (blank($letter->club?->signature_name)) {
            throw ValidationException::withMessages([
                'signature_name' => ['Add the president or leader name under Profile → Branding so it appears on the signature line before sending.'],
            ]);
        }

        $this->writePdf($letter->fresh(['club', 'event', 'latestApproval']));

        $this->voidOpenApprovals($letter);
        $otp = (string) random_int(100000, 999999);
        $token = Str::random(40);

        $approval = LetterApproval::create([
            'letter_id' => $letter->id,
            'token' => $token,
            'otp_hash' => Hash::make($otp),
            'expires_at' => now()->addDays(7),
        ]);

        $previousStatus = $letter->status;

        try {
            TransactionalMail::send(
                $letter->faculty_email,
                new LetterApprovalMail(
                    $letter->fresh(['club', 'event']),
                    $otp,
                    FrontendUrl::approve($token)
                )
            );
        } catch (Throwable $e) {
            $approval->update([
                'rejected_at' => now(),
                'expires_at' => now(),
            ]);
            $letter->update(['status' => $previousStatus === 'sent' ? 'draft' : $previousStatus]);
            report($e);

            throw ValidationException::withMessages([
                'email' => ['Could not send the approval email right now. Check the faculty address and try again. If it keeps failing, verify SMTP settings on the server.'],
            ]);
        }

        $letter->update(['status' => 'sent']);

        return $letter->fresh(['latestApproval', 'event']);
    }

    public function decide(string $token, string $otp, string $action, ?string $ip = null, ?string $ua = null): Letter
    {
        $approval = LetterApproval::with('letter.club')->where('token', $token)->first();

        if (! $approval) {
            throw ValidationException::withMessages(['token' => ['Invalid approval link.']]);
        }

        if ($approval->approved_at || $approval->rejected_at) {
            throw ValidationException::withMessages(['token' => ['This request was already processed. Ask the club to send a new approval if the letter was revised.']]);
        }

        if ($approval->expires_at->isPast()) {
            if ($approval->letter->status === 'sent') {
                $approval->letter->update(['status' => 'expired']);
            }
            throw ValidationException::withMessages(['otp' => ['This code has expired. Ask the club to resend.']]);
        }

        if (! Hash::check($otp, $approval->otp_hash)) {
            throw ValidationException::withMessages(['otp' => ['Incorrect approval code.']]);
        }

        if ($action === 'reject') {
            $approval->update([
                'rejected_at' => now(),
                'ip' => $ip,
                'user_agent' => $ua,
            ]);
            $approval->letter->update(['status' => 'rejected']);
            $letter = $approval->letter->fresh(['club', 'event', 'creator']);
            $this->writePdf($letter);
            $this->notifyClubDecision($letter, 'rejected');
        } else {
            $approval->update([
                'approved_at' => now(),
                'ip' => $ip,
                'user_agent' => $ua,
            ]);
            $approval->letter->update(['status' => 'approved']);
            $letter = $approval->letter->fresh(['club', 'event', 'creator', 'latestApproval']);
            $this->writePdf($letter);
            $letter = $letter->fresh(['club', 'event', 'creator', 'latestApproval']);
            $this->notifyClubDecision($letter, 'approved');
            $this->notifyFacultyApproved($letter);
        }

        return $approval->letter->fresh();
    }

    public function preview(string $token): array
    {
        $approval = LetterApproval::with('letter.club', 'letter.event')->where('token', $token)->first();

        if (! $approval) {
            throw ValidationException::withMessages(['token' => ['Invalid approval link.']]);
        }

        $letter = $approval->letter;
        $club = $letter->club;
        $ref = 'SC/'.$club->id.'/'.str_pad((string) $letter->id, 4, '0', STR_PAD_LEFT);

        return [
            'title' => $letter->title,
            'faculty_name' => $letter->faculty_name,
            'faculty_designation' => $letter->faculty_designation,
            'club_name' => $club->name,
            'college_name' => $club->college_name,
            'club_tagline' => $club->tagline,
            'club_logo_url' => MediaUrl::make($club->logo_path),
            'club_signature_url' => MediaUrl::make($club->signature_path),
            'signature_name' => $club->signature_name,
            'signature_title' => $club->signature_title,
            'contact_email' => $club->contact_email,
            'website' => $club->website,
            'socials' => $club->socials ?? (object) [],
            'event_name' => $letter->event?->title,
            'body_html' => $letter->body_html,
            'ref' => $ref,
            'date' => optional($letter->created_at)?->timezone('Asia/Kolkata')?->format('d F Y'),
            'status' => $letter->status,
            'expired' => $approval->expires_at->isPast(),
            'processed' => (bool) ($approval->approved_at || $approval->rejected_at),
        ];
    }

    /**
     * Email faculty a stamped PDF copy after they approve.
     */
    private function notifyFacultyApproved(Letter $letter): void
    {
        if (blank($letter->faculty_email)) {
            return;
        }

        try {
            TransactionalMail::send(
                $letter->faculty_email,
                new LetterApprovedFacultyMail($letter->fresh(['club', 'event', 'latestApproval']))
            );
        } catch (Throwable $e) {
            report($e);
        }
    }

    /**
     * Email the club when faculty approves or rejects — uses permission templates.
     */
    private function notifyClubDecision(Letter $letter, string $outcome): void
    {
        $club = $letter->club;
        if (! $club) {
            return;
        }

        $to = $letter->creator?->email ?: $club->contact_email;
        if (! $to) {
            return;
        }

        $key = $outcome === 'approved' ? 'email.letter_approved' : 'email.letter_rejected';
        app(DefaultTemplateService::class)->seedForClub($club);
        $template = Template::query()
            ->where('club_id', $club->id)
            ->where('type', 'email')
            ->where('key', $key)
            ->first();

        $event = $letter->event;
        $dates = $event ? EventEmailFormat::for($event) : null;
        $vars = $this->mergeTags->eventVars([
            'faculty_name' => (string) $letter->faculty_name,
            'faculty_designation' => (string) ($letter->faculty_designation ?? ''),
            'event_name' => $event?->title ?? $letter->title,
            'club_name' => $club->name,
            'college_name' => $club->college_name ?? '',
            'venue' => $dates['venue'] ?? ($event?->venue ?? ''),
            'starts_at' => $dates['starts_at'] ?? '',
            'starts_month' => $dates['starts_month'] ?? '',
            'starts_day' => $dates['starts_day'] ?? '',
            'starts_date_label' => $dates['starts_date_label'] ?? '',
            'starts_time_label' => $dates['starts_time_label'] ?? '',
            'event_url' => $event?->slug ? FrontendUrl::event($event->slug) : '',
            'club_url' => FrontendUrl::club($club->slug),
            'letter_url' => FrontendUrl::letter((int) $letter->id),
        ]);

        try {
            if ($template) {
                $subject = trim(strip_tags($this->mergeTags->render((string) $template->subject, $vars)));
                $html = $this->emailRenderer->bodyFromTemplate($template, $vars);
            } else {
                $subject = $outcome === 'approved'
                    ? 'Approved: '.($event?->title ?? $letter->title)
                    : 'Update on '.($event?->title ?? $letter->title).' permission letter';
                $html = EmailHtml::notice(
                    'Faculty decision',
                    $outcome === 'approved' ? 'Letter approved' : 'Letter not approved',
                    $outcome === 'approved'
                        ? "Good news — {$letter->faculty_name} approved the permission letter for ".($event?->title ?? $letter->title).'.'
                        : "{$letter->faculty_name} did not approve the permission letter for ".($event?->title ?? $letter->title).'. Please review and resubmit if needed.',
                    'Open letter',
                    FrontendUrl::letter((int) $letter->id),
                    $outcome === 'approved' ? '#0f766e' : '#be123c',
                    $event?->slug ? 'Event page' : '',
                    $event?->slug ? FrontendUrl::event($event->slug) : '',
                );
            }

            if ($subject === '') {
                $subject = $outcome === 'approved' ? 'Letter approved' : 'Letter not approved';
            }

            $accent = is_array($template?->theme) && filled($template->theme['accent'] ?? null)
                ? (string) $template->theme['accent']
                : ($outcome === 'approved' ? '#0f766e' : '#be123c');

            TransactionalMail::send($to, new GenericHtmlMail(
                $subject,
                $html,
                $club,
                $event,
                accent: $accent,
                replyToClub: false,
            ));
        } catch (Throwable $e) {
            report($e);
        }
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, string>
     */
    private function vars(Club $club, mixed $event, array $data): array
    {
        return $this->mergeTags->eventVars([
            'faculty_name' => (string) ($data['faculty_name'] ?? ''),
            'faculty_designation' => (string) ($data['faculty_designation'] ?? ''),
            'college_name' => $club->college_name ?? '',
            'event_name' => $event?->title ?? ($data['title'] ?? 'Event'),
            'club_name' => $club->name,
            'venue' => $event?->venue ?? '',
            'starts_at' => $event?->starts_at
                ? $event->starts_at->timezone($event->timezone ?? 'Asia/Kolkata')->format('d M Y, h:i A')
                : '',
            'letter_url' => '',
        ]);
    }

    private function voidOpenApprovals(Letter $letter): void
    {
        $letter->approvals()
            ->whereNull('approved_at')
            ->whereNull('rejected_at')
            ->update([
                'rejected_at' => now(),
                'expires_at' => now(),
            ]);
    }

    private function writePdf(Letter $letter): void
    {
        $letter->loadMissing(['club', 'latestApproval']);

        $pdf = Pdf::loadView('pdf.letter', [
            'letter' => $letter,
            'club' => $letter->club,
            'logoPath' => MediaUrl::localFile($letter->club->logo_path),
            'signaturePath' => MediaUrl::localFile($letter->club->signature_path),
        ])->setPaper('a4');

        $path = 'letters/'.$letter->club_id.'/letter-'.$letter->id.'.pdf';
        $this->media->storeContents($path, $pdf->output());
        $letter->update(['pdf_path' => $path]);
    }
}
