<?php

use App\Mail\CertificateIssuedMail;
use App\Mail\ClaimProfileMail;
use App\Mail\GenericHtmlMail;
use App\Mail\LetterApprovalMail;
use App\Mail\MemberAddedMail;
use App\Mail\PasswordResetMail;
use App\Mail\RegistrationConfirmedMail;
use App\Mail\RegistrationStatusMail;
use App\Models\Club;
use App\Models\Event;
use App\Models\User;
use App\Services\CertificateService;
use App\Services\ClubDocumentService;
use App\Services\Mail\MailboxSyncService;
use App\Support\FrontendUrl;
use App\Support\TransactionalMail;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('certificates:issue-due', function (CertificateService $certs) {
    $count = $certs->issueDueForEventEnd();
    $this->info("Issued {$count} certificate(s).");
})->purpose('Issue certificates for completed events');

Artisan::command('events:complete-due', function () {
    $count = Event::query()
        ->where('status', 'published')
        ->whereNotNull('ends_at')
        ->where('ends_at', '<=', now()->subHour())
        ->update(['status' => 'completed']);
    $this->info("Completed {$count} event(s).");
})->purpose('Mark past published events as completed');

Artisan::command('mailboxes:sync-light', function (MailboxSyncService $mailboxes) {
    $result = $mailboxes->syncNextLight();
    if (! empty($result['skipped'])) {
        $this->info('Background mailbox sync skipped.');

        return;
    }

    $mailbox = $result['mailbox'] ?? '—';
    $synced = (int) ($result['synced'] ?? 0);
    $this->info($synced > 0
        ? "Light-synced {$mailbox}: {$synced} new message(s)."
        : "Light-synced {$mailbox}: up to date.");
})->purpose('Incrementally sync one platform mailbox (lightweight background fetch)');

Artisan::command('mail:smoke {--send : Actually deliver via SMTP to MAIL_SMOKE_TO or the from address}', function () {
    $send = (bool) $this->option('send');
    $to = env('MAIL_SMOKE_TO') ?: config('mail.from.address');

    $user = User::query()->first();
    if (! $user) {
        $user = new User([
            'name' => 'Smoke Tester',
            'email' => (string) $to,
        ]);
    }

    $club = Club::query()->first();
    $event = $club?->events()->first();
    $registration = $event?->registrations()->first();
    $letter = $club?->letters()->first();

    $cases = [];

    if ($registration) {
        $cases['RegistrationConfirmedMail'] = new RegistrationConfirmedMail($registration->loadMissing(['event.club', 'ticketType']));
        $cases['RegistrationStatusMail(pending)'] = new RegistrationStatusMail($registration, 'email.registration_pending');
        $cert = $registration->certificate;
        if ($cert) {
            $cases['CertificateIssuedMail'] = new CertificateIssuedMail($cert->loadMissing('registration.event.club'));
        }
    }

    if ($letter) {
        $cases['LetterApprovalMail'] = new LetterApprovalMail(
            $letter->loadMissing(['club', 'event']),
            '123456',
            FrontendUrl::approve('smoke-token')
        );
    }

    $cases['PasswordResetMail'] = new PasswordResetMail($user, 'smoke-reset-token');
    $cases['ClaimProfileMail'] = new ClaimProfileMail($user, 'smoke-claim-token');

    if ($club) {
        $cases['MemberAddedMail'] = new MemberAddedMail($user, $club, 'club_member', null, true);
        $cases['GenericHtmlMail'] = new GenericHtmlMail('Smoke test', '<p>Transactional mail smoke body.</p>', $club, $event);
    }

    $ok = 0;
    $fail = 0;
    foreach ($cases as $name => $mailable) {
        try {
            $html = $mailable->render();
            if (strlen($html) < 200) {
                throw new RuntimeException('Rendered HTML too short');
            }
            if ($send) {
                TransactionalMail::send($to, $mailable);
            }
            $this->info(($send ? 'sent' : 'render')." OK  {$name} (".strlen($html).' bytes)');
            $ok++;
        } catch (Throwable $e) {
            $this->error("FAIL {$name}: ".$e->getMessage());
            $fail++;
        }
    }

    $this->line("Done. ok={$ok} fail={$fail}".($send ? " to={$to}" : ' (render only)'));

    return $fail > 0 ? 1 : 0;
})->purpose('Render (and optionally send) platform transactional mailables');

Artisan::command('documents:purge-trash', function (ClubDocumentService $documents) {
    $count = $documents->purgeExpiredTrash();
    $this->info("Permanently deleted {$count} trashed document(s).");
})->purpose('Permanently delete documents left in the trash past the retention window');

Schedule::command('certificates:issue-due')->hourly();
Schedule::command('documents:purge-trash')->dailyAt('03:30')->withoutOverlapping(30);
Schedule::command('events:complete-due')->hourly();

// One mailbox per minute, small UID batch — keeps Hostinger IMAP + PHP load low.
Schedule::command('mailboxes:sync-light')
    ->everyMinute()
    ->withoutOverlapping(3);

// Shared hosting: no long-lived queue worker. Cron runs schedule:run every minute
// and drains the database queue in short bursts.
Schedule::command('queue:work --stop-when-empty --max-time=50 --tries=3')
    ->everyMinute()
    ->withoutOverlapping(5);
