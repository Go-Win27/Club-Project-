<?php

namespace App\Services;

use App\Jobs\SendCampaignJob;
use App\Mail\GenericHtmlMail;
use App\Models\Club;
use App\Models\EmailCampaign;
use App\Models\EmailMessage;
use App\Models\Event;
use App\Models\Registration;
use App\Models\Template;
use App\Models\User;
use App\Support\ClubSocials;
use App\Support\EventEmailFormat;
use App\Support\EventIcsInvite;
use App\Support\FrontendUrl;
use App\Support\MediaUrl;
use Carbon\Carbon;
use Illuminate\Support\Facades\Mail;

class CampaignService
{
    public function __construct(
        private MergeTagService $mergeTags,
    ) {}

    public function send(EmailCampaign $campaign): EmailCampaign
    {
        $emails = $this->resolveRecipients($campaign);

        $campaign->update([
            'status' => 'queued',
            'stats' => ['queued' => count($emails), 'sent' => 0, 'failed' => 0],
        ]);

        SendCampaignJob::dispatch($campaign->id);

        return $campaign->fresh();
    }

    public function deliver(EmailCampaign $campaign): void
    {
        $campaign->load(['club', 'event']);
        $campaign->update(['status' => 'sending']);
        $emails = $this->resolveRecipients($campaign);
        $sent = 0;
        $failed = 0;

        foreach ($emails as $row) {
            $message = EmailMessage::create([
                'club_id' => $campaign->club_id,
                'campaign_id' => $campaign->id,
                'kind' => 'campaign',
                'to_email' => $row['email'],
                'subject' => $this->mergeTags->render($campaign->subject, $row['vars']),
                'status' => 'queued',
            ]);

            try {
                $template = $campaign->template_id
                    ? Template::query()->where('club_id', $campaign->club_id)->find($campaign->template_id)
                    : null;

                if ($template) {
                    $html = app(EmailRenderService::class)->bodyFromTemplate($template, $row['vars']);
                } else {
                    $html = app(EmailRenderService::class)->composeBody(null, $campaign->body_html, $row['vars']);
                }

                $accent = is_array($template?->theme) && filled($template->theme['accent'] ?? null)
                    ? (string) $template->theme['accent']
                    : null;

                Mail::to($row['email'])->send(new GenericHtmlMail(
                    $message->subject,
                    $html,
                    $campaign->club,
                    $campaign->event,
                    $row['email'],
                    $row['vars']['participant_name'] ?? null,
                    $accent,
                ));
                $message->update(['status' => 'sent', 'sent_at' => now()]);
                $sent++;
            } catch (\Throwable $e) {
                $message->update(['status' => 'failed', 'error' => $e->getMessage()]);
                $failed++;
            }
        }

        $campaign->update([
            'status' => 'sent',
            'sent_at' => now(),
            'stats' => ['queued' => count($emails), 'sent' => $sent, 'failed' => $failed],
        ]);
    }

    /**
     * @return list<array{email: string, vars: array<string, string>}>
     */
    public function resolveRecipients(EmailCampaign $campaign): array
    {
        $campaign->loadMissing(['club', 'event.club']);
        $event = $campaign->event;
        $club = $campaign->club;

        if ($campaign->audience === 'event_registrants' && $event) {
            return $event->registrations()
                ->whereIn('status', ['confirmed', 'pending', 'waitlisted'])
                ->get()
                ->map(fn (Registration $r) => [
                    'email' => $r->email,
                    'vars' => $this->varsForRegistration($r, $event),
                ])
                ->all();
        }

        $rows = collect();

        if (in_array($campaign->audience, ['club_members', 'selected_members'], true) && $club) {
            $memberQuery = $club->memberships()
                ->where('membership_status', 'active')
                ->with('user');

            if ($campaign->audience === 'selected_members') {
                $userIds = $this->recipientUserIds($campaign);
                if ($userIds === []) {
                    $memberQuery->whereRaw('1 = 0');
                } else {
                    $memberQuery->whereIn('user_id', $userIds);
                }
            }

            $rows = $memberQuery->get()->map(fn ($membership) => [
                'email' => $membership->user?->email ?? '',
                'vars' => $this->varsForMember($membership->user?->name ?? 'there', $event, $club),
            ]);
        }

        $extra = collect($this->recipientEmails($campaign))
            ->map(fn (array $row) => [
                'email' => $row['email'],
                'vars' => $this->varsForMember($row['name'], $event, $club),
            ]);

        return $rows
            ->concat($extra)
            ->filter(fn ($row) => filter_var($row['email'], FILTER_VALIDATE_EMAIL))
            ->unique('email')
            ->values()
            ->all();
    }

    /**
     * @return list<int>
     */
    private function recipientUserIds(EmailCampaign $campaign): array
    {
        return collect($campaign->recipients ?? [])
            ->map(function ($row) {
                if (is_array($row)) {
                    return (int) ($row['user_id'] ?? 0);
                }

                return 0;
            })
            ->filter()
            ->unique()
            ->values()
            ->all();
    }

    /**
     * @return list<array{email: string, name: string}>
     */
    private function recipientEmails(EmailCampaign $campaign): array
    {
        return collect($campaign->recipients ?? [])
            ->map(function ($row) {
                if (is_array($row)) {
                    if (! empty($row['user_id'])) {
                        return null;
                    }

                    return [
                        'email' => (string) ($row['email'] ?? ''),
                        'name' => (string) ($row['name'] ?? 'there'),
                    ];
                }

                return [
                    'email' => (string) $row,
                    'name' => 'there',
                ];
            })
            ->filter()
            ->values()
            ->all();
    }

    /**
     * @return array<string, string>
     */
    private function varsForMember(string $name, ?Event $event, ?Club $club): array
    {
        $dates = EventEmailFormat::for($event);

        return [
            ...$this->clubVars($club ?? $event?->club),
            'participant_name' => $name !== '' ? $name : 'there',
            'event_name' => $event?->title ?? '',
            'event_url' => $event ? FrontendUrl::event($event->slug) : '',
            'google_calendar_url' => EventIcsInvite::googleUrl($event),
            ...$dates,
        ];
    }

    public function sendOnPublishForEvent(Event $event): void
    {
        $event->campaigns()
            ->where('send_on_publish', true)
            ->where('status', 'draft')
            ->get()
            ->each(fn (EmailCampaign $campaign) => $this->send($campaign));
    }

    public function varsForRegistration(Registration $registration, Event $event): array
    {
        return [
            ...$this->clubVars($event->club),
            'participant_name' => $registration->name,
            'event_name' => $event->title,
            'ticket_code' => $registration->ticket_code ?? '',
            'ticket_url' => $registration->ticket_code ? FrontendUrl::ticket($registration->ticket_code) : '',
            'attend_url' => $registration->attendance_token ? FrontendUrl::attend($registration->attendance_token) : '',
            'event_url' => FrontendUrl::event($event->slug),
            'google_calendar_url' => EventIcsInvite::googleUrl($event),
            ...EventEmailFormat::for($event),
            'qr_url' => $registration->qr_payload ?? '',
        ];
    }

    /**
     * @return array<string, string>
     */
    private function clubVars(?Club $club): array
    {
        return [
            'club_name' => $club?->name ?? '',
            'club_tagline' => $club?->tagline ?? '',
            'college_name' => $club?->college_name ?? '',
            'club_logo_url' => MediaUrl::forEmail($club?->logo_path) ?? '',
            'club_url' => $club?->slug ? FrontendUrl::club($club->slug) : '',
            'club_website' => $club?->website ?? '',
            ...ClubSocials::vars($club),
        ];
    }

    public function createDraft(Club $club, User $actor, array $data): EmailCampaign
    {
        $subject = $data['subject'] ?? '';
        $body = $data['body_html'] ?? '';

        if (! empty($data['template_id'])) {
            $template = Template::query()
                ->where('club_id', $club->id)
                ->where('id', $data['template_id'])
                ->first();

            if ($template) {
                if (blank($subject)) {
                    $subject = $template->subject ?? '';
                }
                if (blank($body)) {
                    $body = app(DefaultTemplateService::class)->bodyForTemplate($template);
                }
            }
        }

        $recipients = $this->normalizeRecipientPayload($data);

        if (! empty($data['send_on_publish']) && ! empty($data['event_id'])) {
            EmailCampaign::query()
                ->where('event_id', $data['event_id'])
                ->where('send_on_publish', true)
                ->where('status', 'draft')
                ->delete();
        }

        return EmailCampaign::create([
            'club_id' => $club->id,
            'event_id' => $data['event_id'] ?? null,
            'template_id' => $data['template_id'] ?? null,
            'subject' => $subject,
            'body_html' => $body,
            'audience' => $data['audience'] ?? 'custom_emails',
            'recipients' => $recipients,
            'status' => 'draft',
            'send_on_publish' => (bool) ($data['send_on_publish'] ?? false),
            'created_by' => $actor->id,
        ]);
    }

    /**
     * Send one branded demo email to any address using sample merge tags.
     *
     * @param  array{to_email: string, template_id?: int|null, event_id?: int|null, subject?: string|null, body_html?: string|null}  $data
     */
    public function sendDemo(Club $club, User $actor, array $data): EmailCampaign
    {
        $toEmail = strtolower(trim((string) $data['to_email']));
        $event = null;
        if (! empty($data['event_id'])) {
            $event = Event::query()->where('club_id', $club->id)->find($data['event_id']);
        }

        $subject = trim((string) ($data['subject'] ?? ''));
        $body = (string) ($data['body_html'] ?? '');
        $templateId = $data['template_id'] ?? null;

        if ($templateId) {
            $template = Template::query()
                ->where('club_id', $club->id)
                ->where('id', $templateId)
                ->first();

            if ($template) {
                if ($subject === '') {
                    $subject = (string) ($template->subject ?? '');
                }
                if (trim($body) === '') {
                    $body = app(DefaultTemplateService::class)->bodyForTemplate($template);
                }
            }
        }

        if ($subject === '') {
            $subject = 'Demo: '.$club->name;
        }
        if (trim($body) === '') {
            $body = '<p>This is a demo email from '.$club->name.'.</p>';
        }

        $campaign = EmailCampaign::create([
            'club_id' => $club->id,
            'event_id' => $event?->id,
            'template_id' => $templateId,
            'subject' => $subject,
            'body_html' => $body,
            'audience' => 'custom_emails',
            'recipients' => [['email' => $toEmail, 'name' => 'Demo guest']],
            'status' => 'sending',
            'send_on_publish' => false,
            'created_by' => $actor->id,
        ]);

        $vars = $this->demoVars($club, $event);
        $mergedSubject = $this->mergeTags->render($subject, $vars);

        $template = $templateId
            ? Template::query()->where('club_id', $club->id)->find($templateId)
            : null;
        $renderer = app(EmailRenderService::class);
        $mergedHtml = $template
            ? $renderer->bodyFromTemplate($template, $vars)
            : $renderer->composeBody(null, $body, $vars);
        $calendarEvent = $this->calendarEventForDemo($club, $event);

        $message = EmailMessage::create([
            'club_id' => $club->id,
            'campaign_id' => $campaign->id,
            'kind' => 'campaign',
            'to_email' => $toEmail,
            'subject' => $mergedSubject,
            'status' => 'queued',
        ]);

        try {
            $accent = is_array($template?->theme) && filled($template->theme['accent'] ?? null)
                ? (string) $template->theme['accent']
                : null;

            Mail::to($toEmail)->send(new GenericHtmlMail(
                $mergedSubject,
                $mergedHtml,
                $club,
                $calendarEvent,
                $toEmail,
                'Demo guest',
                $accent,
            ));
            $message->update(['status' => 'sent', 'sent_at' => now()]);
            $campaign->update([
                'status' => 'sent',
                'sent_at' => now(),
                'stats' => ['queued' => 1, 'sent' => 1, 'failed' => 0, 'demo' => true],
            ]);
        } catch (\Throwable $e) {
            $message->update(['status' => 'failed', 'error' => $e->getMessage()]);
            $campaign->update([
                'status' => 'failed',
                'stats' => ['queued' => 1, 'sent' => 0, 'failed' => 1, 'demo' => true],
            ]);

            throw $e;
        }

        return $campaign->fresh(['event:id,title']);
    }

    /**
     * @return array<string, string>
     */
    public function demoVars(Club $club, ?Event $event): array
    {
        $dates = EventEmailFormat::forDemo($event);
        $calendarEvent = $this->calendarEventForDemo($club, $event);

        return [
            ...$this->clubVars($club),
            'participant_name' => 'Alex',
            'event_name' => $event?->title ?? 'Open house',
            'event_url' => $event ? FrontendUrl::event($event->slug) : FrontendUrl::club($club->slug),
            'ticket_code' => 'SC-DEMO',
            'ticket_url' => FrontendUrl::ticket('SC-DEMO'),
            'attend_url' => FrontendUrl::make('attend/demo'),
            'verify_url' => FrontendUrl::verify('SC-VERIFY-DEMO'),
            'qr_url' => '',
            'approve_url' => FrontendUrl::approve('demo-token'),
            'letter_url' => FrontendUrl::letter(1),
            'faculty_name' => 'Dr. Asha Rao',
            ...$dates,
            'google_calendar_url' => EventIcsInvite::googleUrl($calendarEvent),
        ];
    }

    /**
     * Prefer the real event schedule; otherwise synthesize dates that match the demo email badges.
     */
    private function calendarEventForDemo(Club $club, ?Event $event): Event
    {
        if (EventIcsInvite::hasSchedule($event)) {
            return $event;
        }

        return $this->demoCalendarEvent($club, EventEmailFormat::forDemo($event), $event);
    }

    /**
     * Synthetic event for demo Google Calendar links / ICS when no dated event is available.
     *
     * @param  array<string, string>  $dates
     */
    private function demoCalendarEvent(Club $club, array $dates, ?Event $source = null): Event
    {
        $event = new Event([
            'club_id' => $club->id,
            'title' => $source?->title ?: 'Open house',
            'slug' => $source?->slug ?: 'open-house-demo',
            'venue' => $source?->venue ?: ($dates['venue'] ?? 'Main auditorium'),
            'timezone' => $source?->timezone ?: 'Asia/Kolkata',
            'starts_at' => Carbon::parse('2026-09-15 21:00:00', 'Asia/Kolkata'),
            'ends_at' => Carbon::parse('2026-09-15 22:00:00', 'Asia/Kolkata'),
        ]);
        $event->id = $source?->id ?: 0;
        $event->setRelation('club', $club);

        return $event;
    }

    /**
     * @param  array<string, mixed>  $data
     * @return list<array{user_id?: int, email?: string, name?: string}|string>
     */
    private function normalizeRecipientPayload(array $data): array
    {
        $rows = collect($data['recipients'] ?? [])->map(function ($row) {
            if (is_array($row)) {
                $payload = [];
                if (! empty($row['user_id'])) {
                    $payload['user_id'] = (int) $row['user_id'];
                }
                if (! empty($row['email'])) {
                    $payload['email'] = (string) $row['email'];
                }
                if (! empty($row['name'])) {
                    $payload['name'] = (string) $row['name'];
                }

                return $payload === [] ? null : $payload;
            }

            $email = trim((string) $row);

            return $email !== '' ? $email : null;
        });

        foreach ($data['recipient_user_ids'] ?? [] as $userId) {
            $rows->push(['user_id' => (int) $userId]);
        }

        return $rows->filter()->values()->all();
    }
}
