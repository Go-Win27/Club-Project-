<?php

namespace App\Services;

use App\Models\Club;
use App\Models\Template;
use App\Models\User;
use App\Support\EmailBrand;
use App\Support\EmailHtml;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Cache;
use Throwable;

class DefaultTemplateService
{
    /** Bump to refresh default letter/certificate HTML for clubs that still use starters. */
    public const SEED_REVISION = 5;

    /**
     * Bump to rewrite default *email* starters (CTA copy, calendar rules, merge tags).
     * Layout alone is not enough once clubs already sit on the latest layout string.
     */
    public const EMAIL_SEED_REVISION = 6;

    public function seedForClub(Club $club, ?User $user = null): void
    {
        // Hot path: Emails / Templates / Letters all call this on every tab open.
        // Skip entirely when defaults are already present and up to date so rapid
        // Super Admin + Club OS navigation does not contend on SQLite/MySQL writes.
        if (! $this->needsSeedOrUpgrade($club)) {
            return;
        }

        $run = function () use ($club, $user): void {
            $this->seedUnlocked($club, $user);
        };

        // SQLite already serializes writers at the file level; cache locks add extra writes.
        if (Template::query()->getConnection()->getDriverName() === 'sqlite') {
            $run();

            return;
        }

        try {
            Cache::lock('club-templates-seed:'.$club->id, 30)->block(20, $run);
        } catch (LockTimeoutException) {
            // Another request is seeding — still attempt a pass so upgrades are not skipped.
            $run();
        } catch (Throwable $e) {
            // Lock store unavailable — still seed with unique-safe creates.
            report($e);
            $run();
        }
    }

    /**
     * True when any default definition is missing or needs a layout/revision upgrade.
     */
    protected function needsSeedOrUpgrade(Club $club): bool
    {
        $definitions = $this->definitions();
        $expectedKeys = [];
        foreach ($definitions as $row) {
            $expectedKeys[$row['key']] = $row;
        }

        $existing = Template::query()
            ->where('club_id', $club->id)
            ->whereIn('key', array_keys($expectedKeys))
            ->get(['key', 'type', 'is_default', 'theme']);

        if ($existing->count() < count($expectedKeys)) {
            return true;
        }

        $byKey = $existing->keyBy('key');
        foreach ($expectedKeys as $key => $row) {
            $template = $byKey->get($key);
            if (! $template || ! $template->is_default) {
                continue;
            }

            if (
                ($row['type'] ?? '') === 'email'
                && (
                    ! $this->hasInvitationTheme($template->theme)
                    || (($template->theme['layout'] ?? null) !== ($row['theme']['layout'] ?? null))
                    || (int) ($template->theme['seed_revision'] ?? 0) < self::EMAIL_SEED_REVISION
                )
            ) {
                return true;
            }

            if (
                in_array($row['type'] ?? '', ['letter', 'certificate'], true)
                && (int) ($template->theme['seed_revision'] ?? 0) < self::SEED_REVISION
            ) {
                return true;
            }
        }

        return false;
    }

    protected function seedUnlocked(Club $club, ?User $user = null): void
    {
        foreach ($this->definitions() as $row) {
            $template = Template::query()
                ->where('club_id', $club->id)
                ->where(function ($query) use ($row) {
                    $query->where('key', $row['key'])
                        ->orWhere(function ($inner) use ($row) {
                            $inner->where('type', $row['type'])->where('name', $row['name']);
                        });
                })
                ->first();

            if (! $template) {
                try {
                    Template::create([
                        'club_id' => $club->id,
                        'type' => $row['type'],
                        'key' => $row['key'],
                        'name' => $row['name'],
                        'subject' => $row['subject'],
                        'body_html' => $row['body_html'],
                        'theme' => $row['theme'] ?? null,
                        'merge_fields' => $row['merge_fields'],
                        'is_default' => true,
                        'updated_by' => $user?->id,
                    ]);
                } catch (QueryException $e) {
                    // Concurrent create won the unique(club_id, key) race — safe to continue.
                    if (! $this->isUniqueConstraint($e)) {
                        throw $e;
                    }
                }

                continue;
            }

            $updates = [];
            if (blank($template->key)) {
                $updates['key'] = $row['key'];
            }

            // Upgrade default emails when layout or email seed revision advances.
            if (
                $template->is_default
                && ($row['type'] ?? '') === 'email'
                && (
                    ! $this->hasInvitationTheme($template->theme)
                    || (($template->theme['layout'] ?? null) !== ($row['theme']['layout'] ?? null))
                    || (int) ($template->theme['seed_revision'] ?? 0) < self::EMAIL_SEED_REVISION
                )
            ) {
                $updates['subject'] = $row['subject'];
                $updates['body_html'] = $row['body_html'];
                $updates['theme'] = $row['theme'] ?? null;
                $updates['merge_fields'] = $row['merge_fields'];
                $updates['updated_by'] = $user?->id;
            }

            // Upgrade default letters/certificates when seed revision advances.
            if (
                $template->is_default
                && in_array($row['type'] ?? '', ['letter', 'certificate'], true)
                && (int) ($template->theme['seed_revision'] ?? 0) < self::SEED_REVISION
            ) {
                $updates['subject'] = $row['subject'];
                $updates['body_html'] = $row['body_html'];
                $updates['theme'] = $row['theme'] ?? ['seed_revision' => self::SEED_REVISION];
                $updates['merge_fields'] = $row['merge_fields'];
                $updates['updated_by'] = $user?->id;
            }

            if ($updates !== []) {
                $template->update($updates);
            }
        }
    }

    protected function isUniqueConstraint(QueryException $e): bool
    {
        $sqlState = (string) ($e->errorInfo[0] ?? '');
        $message = $e->getMessage();

        return $sqlState === '23000'
            || str_contains($message, 'UNIQUE constraint failed')
            || str_contains($message, 'Duplicate entry');
    }

    /**
     * @param  array<string, mixed>|null  $theme
     */
    public function hasInvitationTheme(?array $theme): bool
    {
        if (! is_array($theme) || $theme === []) {
            return false;
        }

        return filled($theme['heading'] ?? null)
            || filled($theme['eyebrow'] ?? null)
            || filled($theme['intro'] ?? null)
            || filled($theme['body'] ?? null);
    }

    /**
     * Prefer composing live HTML from theme so layout upgrades apply immediately.
     * Kept as a thin wrapper over EmailRenderService for call-site compatibility.
     */
    public function bodyForTemplate(Template $template): string
    {
        return app(EmailRenderService::class)->bodyFromTemplate($template);
    }

    /**
     * @return array<string, mixed>|null
     */
    public function definitionFor(Template $template): ?array
    {
        foreach ($this->definitions() as $row) {
            if ($row['key'] === $template->key || ($row['type'] === $template->type && $row['name'] === $template->name)) {
                return $row;
            }
        }

        return null;
    }

    public function applyDefinition(Template $template, array $row, ?User $user = null): Template
    {
        $template->update([
            'key' => $row['key'],
            'name' => $row['name'],
            'subject' => $row['subject'],
            'body_html' => $row['body_html'],
            'theme' => $row['theme'] ?? null,
            'merge_fields' => $row['merge_fields'],
            'is_default' => true,
            'updated_by' => $user?->id,
        ]);

        return $template->fresh();
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function definitions(): array
    {
        $emails = [
            [
                'key' => 'email.registration_confirmed',
                'name' => 'Event registration confirmation',
                'group' => 'Events',
                'subject' => 'You\'re registered — {{event_name}}',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Events',
                    'accent' => EmailBrand::accent(),
                    'eyebrow' => 'Registration confirmed',
                    'heading' => '{{event_name}}',
                    'intro' => 'Hi {{participant_name}}, you\'re all set. Your ticket PDF is attached — save it and add the event to your calendar.',
                    'body' => "Ticket code: {{ticket_code}}\n\nBring the attached PDF or open your ticket at check-in.",
                    'cta_label' => 'View your ticket',
                    'cta_url' => '{{ticket_url}}',
                    'secondary_label' => 'Event details',
                    'secondary_url' => '{{event_url}}',
                    'show_details' => true,
                ],
            ],
            [
                'key' => 'email.registration_pending',
                'name' => 'Registration pending approval',
                'group' => 'Events',
                'subject' => 'Registration received — {{event_name}}',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Events',
                    'accent' => EmailBrand::accent(),
                    'eyebrow' => 'Awaiting approval',
                    'heading' => '{{event_name}}',
                    'intro' => 'Hi {{participant_name}}, we received your registration for {{event_name}}. {{club_name}} will review it shortly — you\'ll get another email once a decision is made.',
                    'body' => '',
                    'cta_label' => 'View event',
                    'cta_url' => '{{event_url}}',
                    'show_details' => true,
                ],
            ],
            [
                'key' => 'email.registration_rejected',
                'name' => 'Registration not approved',
                'group' => 'Events',
                'subject' => 'Registration update — {{event_name}}',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Events',
                    'accent' => '#be123c',
                    'eyebrow' => 'Registration update',
                    'heading' => '{{event_name}}',
                    'intro' => 'Hi {{participant_name}}, unfortunately your registration for {{event_name}} was not approved. Thank you for your interest in {{club_name}}.',
                    'body' => '',
                    'cta_label' => 'Visit club page',
                    'cta_url' => '{{club_url}}',
                    'show_details' => false,
                ],
            ],
            [
                'key' => 'email.registration_cancelled',
                'name' => 'Registration cancelled',
                'group' => 'Events',
                'subject' => 'Registration cancelled — {{event_name}}',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Events',
                    'accent' => '#be123c',
                    'eyebrow' => 'Registration cancelled',
                    'heading' => '{{event_name}}',
                    'intro' => 'Hi {{participant_name}}, your registration for {{event_name}} has been cancelled. If this was unexpected, contact {{club_name}}.',
                    'body' => '',
                    'cta_label' => 'View event',
                    'cta_url' => '{{event_url}}',
                    'show_details' => false,
                ],
            ],
            [
                'key' => 'email.event_announcement',
                'name' => 'Event announcement',
                'group' => 'Events',
                'subject' => 'You\'re invited: {{event_name}}',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Events',
                    'accent' => EmailBrand::accent(),
                    'eyebrow' => 'Invitation from {{club_name}}',
                    'heading' => '{{event_name}}',
                    'intro' => '{{club_name}} invites you to join us. Register early — seats fill quickly.',
                    'body' => '',
                    'cta_label' => 'Register now',
                    'cta_url' => '{{event_url}}',
                    'secondary_label' => 'Visit club page',
                    'secondary_url' => '{{club_url}}',
                    'show_details' => true,
                ],
            ],
            [
                'key' => 'email.event_reminder',
                'name' => 'Event reminder',
                'group' => 'Events',
                'subject' => 'Reminder: {{event_name}} is coming up',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Events',
                    'accent' => EmailBrand::accent(),
                    'eyebrow' => 'See you soon',
                    'heading' => '{{event_name}}',
                    'intro' => 'Hi {{participant_name}}, a quick reminder about your upcoming event. Have ticket {{ticket_code}} ready at check-in.',
                    'body' => '',
                    'cta_label' => 'Open ticket',
                    'cta_url' => '{{ticket_url}}',
                    'secondary_label' => 'Event page',
                    'secondary_url' => '{{event_url}}',
                    'show_details' => true,
                ],
            ],
            [
                'key' => 'email.last_call',
                'name' => 'Last call to register',
                'group' => 'Events',
                'subject' => 'Last call: {{event_name}}',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Events',
                    'accent' => '#be123c',
                    'eyebrow' => 'Seats closing soon',
                    'heading' => '{{event_name}}',
                    'intro' => 'A few places remain for {{event_name}}. Register now before registration closes.',
                    'body' => '',
                    'cta_label' => 'Register now',
                    'cta_url' => '{{event_url}}',
                    'secondary_label' => 'Club page',
                    'secondary_url' => '{{club_url}}',
                    'show_details' => true,
                ],
            ],
            [
                'key' => 'email.waitlist',
                'name' => 'Waitlist update',
                'group' => 'Events',
                'subject' => 'You\'re on the waitlist — {{event_name}}',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Events',
                    'accent' => '#b45309',
                    'eyebrow' => 'Waitlist confirmation',
                    'heading' => '{{event_name}}',
                    'intro' => 'Hi {{participant_name}}, {{event_name}} is currently full. You\'re on the waitlist — we\'ll email you immediately if a seat opens.',
                    'body' => '',
                    'cta_label' => 'View event',
                    'cta_url' => '{{event_url}}',
                    'show_details' => true,
                ],
            ],
            [
                'key' => 'email.waitlist_promoted',
                'name' => 'Waitlist seat available',
                'group' => 'Events',
                'subject' => 'A seat opened for {{event_name}}',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Events',
                    'accent' => '#0f766e',
                    'eyebrow' => 'Good news',
                    'heading' => 'A seat is yours',
                    'intro' => 'Hi {{participant_name}}, a place opened for {{event_name}}. Your ticket PDF is attached.',
                    'body' => "Ticket code: {{ticket_code}}\n\nBring the attached PDF or open your ticket at check-in.",
                    'cta_label' => 'View your ticket',
                    'cta_url' => '{{ticket_url}}',
                    'secondary_label' => 'Event details',
                    'secondary_url' => '{{event_url}}',
                    'show_details' => true,
                ],
            ],
            [
                'key' => 'email.event_update',
                'name' => 'Event update',
                'group' => 'Events',
                'subject' => 'Update: {{event_name}}',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Events',
                    'accent' => EmailBrand::accent(),
                    'eyebrow' => 'Important update',
                    'heading' => '{{event_name}}',
                    'intro' => '{{club_name}} has shared an update for guests of {{event_name}}. Please review the latest details below.',
                    'body' => '',
                    'cta_label' => 'View updated details',
                    'cta_url' => '{{event_url}}',
                    'secondary_label' => 'Open your ticket',
                    'secondary_url' => '{{ticket_url}}',
                    'show_details' => true,
                ],
            ],
            [
                'key' => 'email.event_cancelled',
                'name' => 'Event cancelled',
                'group' => 'Events',
                'subject' => 'Cancelled: {{event_name}}',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Events',
                    'accent' => '#be123c',
                    'eyebrow' => 'Event cancelled',
                    'heading' => '{{event_name}}',
                    'intro' => 'Hi {{participant_name}}, we\'re sorry to share that {{event_name}} has been cancelled. {{club_name}} will follow up if a new date is announced.',
                    'body' => 'Your registration is no longer active. Thank you for your understanding.',
                    'cta_label' => 'Visit club page',
                    'cta_url' => '{{club_url}}',
                    'show_details' => false,
                ],
            ],
            [
                'key' => 'email.thank_you',
                'name' => 'Thank you for attending',
                'group' => 'Events',
                'subject' => 'Thank you for joining {{event_name}}',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Events',
                    'accent' => '#0f766e',
                    'eyebrow' => 'With thanks from {{club_name}}',
                    'heading' => 'Glad you were there',
                    'intro' => 'Hi {{participant_name}}, thank you for being part of {{event_name}}. Certificates and follow-ups will arrive in this inbox when ready.',
                    'body' => '',
                    'cta_label' => 'View event',
                    'cta_url' => '{{event_url}}',
                    'secondary_label' => 'Club page',
                    'secondary_url' => '{{club_url}}',
                    'show_details' => false,
                ],
            ],
            [
                'key' => 'email.feedback',
                'name' => 'Feedback request',
                'group' => 'Events',
                'subject' => 'How was {{event_name}}?',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Events',
                    'accent' => EmailBrand::accent(),
                    'eyebrow' => 'Two minutes of your time',
                    'heading' => 'Share your feedback',
                    'intro' => 'Hi {{participant_name}}, your notes help {{club_name}} improve the next {{event_name}}. A short response means a lot.',
                    'body' => '',
                    'cta_label' => 'Open event page',
                    'cta_url' => '{{event_url}}',
                    'show_details' => false,
                ],
            ],
            [
                'key' => 'email.certificate_issued',
                'name' => 'Certificate issued',
                'group' => 'Recognition',
                'subject' => 'Your certificate — {{event_name}}',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Recognition',
                    'accent' => '#0f766e',
                    'eyebrow' => 'Certificate ready',
                    'heading' => '{{event_name}}',
                    'intro' => 'Hi {{participant_name}}, your verified certificate for {{event_name}} is attached. You can also verify it online anytime.',
                    'body' => 'Add it to your profile or share the verification link with employers and faculty.',
                    'cta_label' => 'Verify certificate',
                    'cta_url' => '{{verify_url}}',
                    'secondary_label' => 'Event page',
                    'secondary_url' => '{{event_url}}',
                    'show_details' => false,
                ],
            ],
            [
                'key' => 'email.winner',
                'name' => 'Winner announcement',
                'group' => 'Recognition',
                'subject' => 'Congratulations — {{event_name}}',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Recognition',
                    'accent' => '#b45309',
                    'eyebrow' => 'Results are in',
                    'heading' => 'You placed at {{event_name}}',
                    'intro' => 'Hi {{participant_name}}, congratulations! {{club_name}} is delighted to recognise your achievement at {{event_name}}.',
                    'body' => "Prize: {{prize_label}}\n\nCertificate details will follow from the organising team when ready.",
                    'cta_label' => 'View event',
                    'cta_url' => '{{event_url}}',
                    'secondary_label' => 'Club page',
                    'secondary_url' => '{{club_url}}',
                    'show_details' => false,
                ],
            ],
            [
                'key' => 'email.member_welcome',
                'name' => 'Member welcome',
                'group' => 'Members',
                'subject' => 'Welcome to {{club_name}}',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Members',
                    'accent' => EmailBrand::accent(),
                    'eyebrow' => 'You\'re in',
                    'heading' => 'Welcome to {{club_name}}',
                    'intro' => 'Hi {{participant_name}}, glad to have you in the community. Event updates, meeting notes, and club announcements will arrive here.',
                    'body' => '',
                    'cta_label' => 'Open club page',
                    'cta_url' => '{{club_url}}',
                    'show_details' => false,
                ],
            ],
            [
                'key' => 'email.meeting_reminder',
                'name' => 'Meeting reminder',
                'group' => 'Members',
                'subject' => '{{club_name}} meeting reminder',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Members',
                    'accent' => EmailBrand::accent(),
                    'eyebrow' => 'Club meeting',
                    'heading' => '{{club_name}}',
                    'intro' => 'Reminder: we meet on {{starts_at}} at {{venue}}. Arrive a few minutes early.',
                    'body' => '',
                    'cta_label' => 'Open club page',
                    'cta_url' => '{{club_url}}',
                    'show_details' => false,
                ],
            ],
            [
                'key' => 'email.volunteer_briefing',
                'name' => 'Volunteer briefing',
                'group' => 'Team',
                'subject' => 'Volunteer briefing — {{event_name}}',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Team',
                    'accent' => EmailBrand::accent(),
                    'eyebrow' => 'Volunteer team',
                    'heading' => '{{event_name}}',
                    'intro' => 'Thanks for volunteering. Please reach {{venue}} early so we can assign stations and brief the team.',
                    'body' => 'Wear comfortable shoes and bring a charged phone. Reply to this email if you cannot make it.',
                    'cta_label' => 'View event',
                    'cta_url' => '{{event_url}}',
                    'show_details' => true,
                ],
            ],
            [
                'key' => 'email.speaker_invite',
                'name' => 'Speaker confirmation',
                'group' => 'Team',
                'subject' => 'Confirmed as speaker — {{event_name}}',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Team',
                    'accent' => EmailBrand::accent(),
                    'eyebrow' => 'Speaker confirmation',
                    'heading' => '{{event_name}}',
                    'intro' => 'Thank you for confirming. Session details are on the event page. Reply if you need AV support or a schedule change.',
                    'body' => '',
                    'cta_label' => 'View event',
                    'cta_url' => '{{event_url}}',
                    'secondary_label' => 'Club page',
                    'secondary_url' => '{{club_url}}',
                    'show_details' => true,
                ],
            ],
            [
                'key' => 'email.sponsor_announcement',
                'name' => 'Sponsor announcement',
                'group' => 'Sponsors',
                'subject' => '{{event_name}} is proudly supported by {{sponsor_name}}',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Sponsors',
                    'accent' => EmailBrand::accent(),
                    'eyebrow' => 'With thanks to our partners',
                    'heading' => '{{sponsor_name}}',
                    'intro' => '{{club_name}} is grateful to {{sponsor_names}} for supporting {{event_name}}. Their partnership helps us deliver a better experience for every participant.',
                    'body' => '',
                    'cta_label' => 'View event',
                    'cta_url' => '{{event_url}}',
                    'secondary_label' => 'Club page',
                    'secondary_url' => '{{club_url}}',
                    'show_details' => true,
                ],
            ],
            [
                'key' => 'email.sponsor_thank_you',
                'name' => 'Sponsor thank you',
                'group' => 'Sponsors',
                'subject' => 'Thank you for sponsoring {{event_name}}',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Sponsors',
                    'accent' => '#0f766e',
                    'eyebrow' => 'With sincere thanks',
                    'heading' => 'Thank you, {{sponsor_name}}',
                    'intro' => 'On behalf of {{club_name}}, thank you for sponsoring {{event_name}}. Your support made the event possible for our community.',
                    'body' => "Highlights and photos will follow shortly. We hope to partner with you again.\n\n{{sponsors_line}}",
                    'cta_label' => 'View event page',
                    'cta_url' => '{{event_url}}',
                    'secondary_label' => 'Club page',
                    'secondary_url' => '{{club_url}}',
                    'show_details' => false,
                ],
            ],
            [
                'key' => 'email.sponsor_outreach',
                'name' => 'Sponsor outreach',
                'group' => 'Sponsors',
                'subject' => 'Partnership opportunity — {{event_name}}',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Sponsors',
                    'accent' => EmailBrand::accent(),
                    'eyebrow' => 'Sponsorship invitation',
                    'heading' => 'Partner with {{club_name}}',
                    'intro' => 'We\'re organising {{event_name}} and would value {{sponsor_name}} as a partner. Sponsorship can include branding on certificates, stage mention, and attendee outreach.',
                    'body' => "Proposed date: {{starts_at}}\nVenue: {{venue}}\n\nReply to this email or open the event page to learn more.",
                    'cta_label' => 'View event',
                    'cta_url' => '{{event_url}}',
                    'secondary_label' => 'Club page',
                    'secondary_url' => '{{club_url}}',
                    'show_details' => true,
                ],
            ],
            [
                'key' => 'email.permission_request',
                'name' => 'Permission request email',
                'group' => 'Permissions',
                'subject' => 'Permission request — {{event_name}}',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Permissions',
                    'accent' => EmailBrand::accent(),
                    'eyebrow' => 'Faculty / admin approval',
                    'heading' => 'Permission for {{event_name}}',
                    'intro' => 'Dear {{faculty_name}}, {{club_name}} requests permission to organise {{event_name}} on {{starts_at}} at {{venue}}.',
                    'body' => "A PDF copy of the letter is attached for your review.\n\nYour one-time approval code is {{otp}} (valid for 7 days).\n\nOpen the secure link below to read the letter, enter the code, and approve or decline.",
                    'cta_label' => 'Review letter',
                    'cta_url' => '{{approve_url}}',
                    'secondary_label' => 'Event page',
                    'secondary_url' => '{{event_url}}',
                    'show_details' => true,
                ],
            ],
            [
                'key' => 'email.letter_approved',
                'name' => 'Letter approved (to club)',
                'group' => 'Permissions',
                'subject' => 'Approved: {{event_name}} permission letter',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Permissions',
                    'accent' => '#0f766e',
                    'eyebrow' => 'Faculty decision',
                    'heading' => 'Letter approved',
                    'intro' => 'Good news — {{faculty_name}} approved the permission letter for {{event_name}}.',
                    'body' => 'Open the letter to download the approved PDF or share it with your team. A stamped copy was also emailed to the faculty.',
                    'cta_label' => 'Open letter',
                    'cta_url' => '{{letter_url}}',
                    'secondary_label' => 'Event page',
                    'secondary_url' => '{{event_url}}',
                    'show_details' => false,
                ],
            ],
            [
                'key' => 'email.letter_approved_faculty',
                'name' => 'Letter approved (to faculty)',
                'group' => 'Permissions',
                'subject' => 'Approved letter: {{event_name}}',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Permissions',
                    'accent' => '#0f766e',
                    'eyebrow' => 'Approved copy',
                    'heading' => 'Thank you for approving',
                    'intro' => 'Dear {{faculty_name}}, thank you for approving the permission letter for {{event_name}} from {{club_name}}.',
                    'body' => 'A stamped PDF copy is attached for your records.',
                    'cta_label' => 'Event page',
                    'cta_url' => '{{event_url}}',
                    'secondary_label' => '',
                    'secondary_url' => '',
                    'show_details' => false,
                ],
            ],
            [
                'key' => 'email.letter_rejected',
                'name' => 'Letter rejected (to club)',
                'group' => 'Permissions',
                'subject' => 'Update on {{event_name}} permission letter',
                'theme' => [
                    'layout' => EmailHtml::LAYOUT,
                    'group' => 'Permissions',
                    'accent' => '#be123c',
                    'eyebrow' => 'Faculty decision',
                    'heading' => 'Letter not approved',
                    'intro' => '{{faculty_name}} did not approve the permission letter for {{event_name}}. Please review feedback and resubmit if needed.',
                    'body' => 'Open the letter to revise and send a new approval request.',
                    'cta_label' => 'Open letter',
                    'cta_url' => '{{letter_url}}',
                    'secondary_label' => 'Event page',
                    'secondary_url' => '{{event_url}}',
                    'show_details' => false,
                ],
            ],

            // ── Social media publicity ───────────────────────────────────
            // Social CTAs use {{club_*_url}}; buttons drop out automatically when a club has not set that link.
            [
                'key' => 'email.social_follow',
                'name' => 'Follow us on social media',
                'group' => 'Social media',
                'subject' => 'Stay in the loop — follow {{club_name}}',
                'theme' => [
                    'group' => 'Social media',
                    'accent' => EmailBrand::accent(),
                    'eyebrow' => 'Let\'s stay connected',
                    'heading' => 'Follow {{club_name}}',
                    'intro' => 'Hi {{participant_name}}, our socials are where event drops, behind-the-scenes moments, and results go live first. Follow along so you never miss what\'s next.',
                    'body' => '{{club_socials_line}}',
                    'cta_label' => 'Follow on Instagram',
                    'cta_url' => '{{club_instagram_url}}',
                    'secondary_label' => 'Connect on LinkedIn',
                    'secondary_url' => '{{club_linkedin_url}}',
                    'show_details' => false,
                ],
            ],
            [
                'key' => 'email.social_share_event',
                'name' => 'Help spread the word',
                'group' => 'Social media',
                'subject' => 'Help us spread the word about {{event_name}}',
                'theme' => [
                    'group' => 'Social media',
                    'accent' => EmailBrand::accent(),
                    'eyebrow' => 'Share the news',
                    'heading' => '{{event_name}}',
                    'intro' => 'Hi {{participant_name}}, {{event_name}} is coming up and we want the whole campus there. A quick share from you goes a long way.',
                    'body' => "Three easy ways to help:\n1. Share the event link in your class and hostel groups.\n2. Repost our announcement post on your story.\n3. Tag {{club_instagram_handle}} so we can see it and say thanks.",
                    'cta_label' => 'Get the event link',
                    'cta_url' => '{{event_url}}',
                    'secondary_label' => 'See our post on Instagram',
                    'secondary_url' => '{{club_instagram_url}}',
                    'show_details' => true,
                ],
            ],
            [
                'key' => 'email.social_highlights',
                'name' => 'Event highlights are live',
                'group' => 'Social media',
                'subject' => 'Photos & highlights from {{event_name}} are up',
                'theme' => [
                    'group' => 'Social media',
                    'accent' => '#0f766e',
                    'eyebrow' => 'Highlights are live',
                    'heading' => 'Relive {{event_name}}',
                    'intro' => 'Hi {{participant_name}}, thank you for being part of {{event_name}}. The photos, reels, and highlights are now live on our socials.',
                    'body' => "Spot yourself? Tag yourself and your friends, and share your favourite moment with {{club_instagram_handle}}.\n\n{{club_socials_line}}",
                    'cta_label' => 'View highlights on Instagram',
                    'cta_url' => '{{club_instagram_url}}',
                    'secondary_label' => 'Watch on YouTube',
                    'secondary_url' => '{{club_youtube_url}}',
                    'show_details' => false,
                ],
            ],
            [
                'key' => 'email.social_contest',
                'name' => 'Social media contest',
                'group' => 'Social media',
                'subject' => 'Post, tag & win — {{event_name}} social contest',
                'theme' => [
                    'group' => 'Social media',
                    'accent' => '#b45309',
                    'eyebrow' => 'Social contest',
                    'heading' => 'Post it. Tag us. Win.',
                    'intro' => 'Hi {{participant_name}}, we\'re running a social media contest for {{event_name}}. The most creative post wins a prize from {{club_name}}.',
                    'body' => "How to enter:\n1. Post a photo, reel, or story from {{event_name}}.\n2. Tag {{club_instagram_handle}} and keep your account public so we can see it.\n3. Follow us so we can reach you if you win.\n\nWinners will be announced on our page.",
                    'cta_label' => 'Follow on Instagram',
                    'cta_url' => '{{club_instagram_url}}',
                    'secondary_label' => 'Event details',
                    'secondary_url' => '{{event_url}}',
                    'show_details' => false,
                ],
            ],

            // ── Stories & Instagram ──────────────────────────────────────
            [
                'key' => 'email.story_tag_us',
                'name' => 'Tag us in your story',
                'group' => 'Stories & Instagram',
                'subject' => 'Going to {{event_name}}? Tag us in your story',
                'theme' => [
                    'group' => 'Stories & Instagram',
                    'accent' => '#c13584',
                    'eyebrow' => 'Story time',
                    'heading' => 'Tag {{club_instagram_handle}}',
                    'intro' => 'Hi {{participant_name}}, sharing {{event_name}} on your story? Tag {{club_instagram_handle}} — we repost our favourite stories on the club page.',
                    'body' => 'Tip: use a location or mention sticker, and keep your account public so our tag notification comes through.',
                    'cta_label' => 'Open our Instagram',
                    'cta_url' => '{{club_instagram_url}}',
                    'secondary_label' => 'Event details',
                    'secondary_url' => '{{event_url}}',
                    'show_details' => true,
                ],
            ],
            [
                'key' => 'email.story_countdown',
                'name' => 'Countdown on our stories',
                'group' => 'Stories & Instagram',
                'subject' => 'The countdown to {{event_name}} is live on our stories',
                'theme' => [
                    'group' => 'Stories & Instagram',
                    'accent' => '#c13584',
                    'eyebrow' => 'Countdown is on',
                    'heading' => '{{event_name}}',
                    'intro' => 'Hi {{participant_name}}, our story countdown for {{event_name}} is live. Tap "Remind me" on the countdown sticker and Instagram will notify you when it starts.',
                    'body' => 'We\'ll also be dropping speaker reveals and sneak peeks in our stories every day until the event.',
                    'cta_label' => 'Watch our stories',
                    'cta_url' => '{{club_instagram_url}}',
                    'secondary_label' => 'Event details',
                    'secondary_url' => '{{event_url}}',
                    'show_details' => true,
                ],
            ],
            [
                'key' => 'email.story_live',
                'name' => 'We\'re live on Instagram',
                'group' => 'Stories & Instagram',
                'subject' => 'We\'re live now — {{event_name}}',
                'theme' => [
                    'group' => 'Stories & Instagram',
                    'accent' => '#be123c',
                    'eyebrow' => 'Live now',
                    'heading' => '{{event_name}} is live',
                    'intro' => 'Hi {{participant_name}}, couldn\'t make it in person? We\'re covering {{event_name}} live on Instagram right now, plus behind-the-scenes clips in our stories.',
                    'body' => 'Drop your questions in the live comments — we\'ll take a few on stage.',
                    'cta_label' => 'Watch live',
                    'cta_url' => '{{club_instagram_url}}',
                    'secondary_label' => 'Watch on YouTube',
                    'secondary_url' => '{{club_youtube_url}}',
                    'show_details' => false,
                ],
            ],
        ];

        $rows = [];
        foreach ($emails as $email) {
            $theme = $email['theme'];
            $theme['layout'] = EmailHtml::LAYOUT;
            $theme['seed_revision'] = self::EMAIL_SEED_REVISION;
            $bodyHtml = EmailHtml::compose($theme);
            $rows[] = [
                'type' => 'email',
                'key' => $email['key'],
                'name' => $email['name'],
                'subject' => $email['subject'],
                'theme' => $theme,
                'body_html' => $bodyHtml,
                'merge_fields' => EmailHtml::mergeFieldsFrom($email['subject'], $theme, $bodyHtml),
            ];
        }

        $letterTheme = ['seed_revision' => self::SEED_REVISION];

        $letters = [
            [
                'key' => 'letter.permission_request',
                'name' => 'Event permission request',
                'subject' => 'Permission to organise {{event_name}}',
                'body_html' => '<p>To,<br><strong>{{faculty_name}}</strong><br>{{faculty_designation}}<br>{{college_name}}</p>'
                    .'<p>Respected Sir/Madam,</p>'
                    .'<p>I write on behalf of <strong>{{club_name}}</strong> to seek kind permission to organise <strong>{{event_name}}</strong>.</p>'
                    .'<p><strong>Proposed details</strong><br>'
                    .'Date &amp; time: {{starts_at}}<br>'
                    .'Venue: {{venue}}</p>'
                    .'<p>The event will be conducted under the club code of conduct and all applicable campus guidelines. Faculty advisors and the organising committee will remain present throughout.</p>'
                    .'<p>We request your kind approval at the earliest convenience so that we may proceed with venue booking and outreach.</p>'
                    .'<p>Thanking you,</p>',
                'merge_fields' => ['faculty_name', 'faculty_designation', 'college_name', 'event_name', 'club_name', 'venue', 'starts_at'],
            ],
            [
                'key' => 'letter.faculty_invitation',
                'name' => 'Faculty invitation',
                'subject' => 'Invitation to grace {{event_name}}',
                'body_html' => '<p>To,<br><strong>{{faculty_name}}</strong><br>{{faculty_designation}}<br>{{college_name}}</p>'
                    .'<p>Respected Sir/Madam,</p>'
                    .'<p><strong>{{club_name}}</strong> cordially invites you to <strong>{{event_name}}</strong> as our guest of honour.</p>'
                    .'<p><strong>Event details</strong><br>'
                    .'Date &amp; time: {{starts_at}}<br>'
                    .'Venue: {{venue}}</p>'
                    .'<p>Your presence would greatly inspire our members and participants. We request you to kindly grace the occasion and share a few words with the gathering.</p>'
                    .'<p>Thanking you,</p>',
                'merge_fields' => ['faculty_name', 'faculty_designation', 'college_name', 'club_name', 'event_name', 'venue', 'starts_at'],
            ],
            [
                'key' => 'letter.appreciation',
                'name' => 'Appreciation letter',
                'subject' => 'Letter of appreciation — {{event_name}}',
                'body_html' => '<p>To,<br><strong>{{faculty_name}}</strong><br>{{faculty_designation}}<br>{{college_name}}</p>'
                    .'<p>Respected Sir/Madam,</p>'
                    .'<p>On behalf of <strong>{{club_name}}</strong>, we express our sincere gratitude for your support of <strong>{{event_name}}</strong>.</p>'
                    .'<p>Your guidance helped us host the event with care for students, guests, and campus protocols. We look forward to collaborating again.</p>'
                    .'<p>With sincere thanks,</p>',
                'merge_fields' => ['faculty_name', 'faculty_designation', 'college_name', 'club_name', 'event_name'],
            ],
            [
                'key' => 'letter.venue_request',
                'name' => 'Venue booking request',
                'subject' => 'Request for venue — {{event_name}}',
                'body_html' => '<p>To,<br><strong>{{faculty_name}}</strong><br>{{faculty_designation}}<br>{{college_name}}</p>'
                    .'<p>Respected Sir/Madam,</p>'
                    .'<p><strong>{{club_name}}</strong> requests permission to use <strong>{{venue}}</strong> for <strong>{{event_name}}</strong>.</p>'
                    .'<p><strong>Booking details</strong><br>'
                    .'Date &amp; time: {{starts_at}}<br>'
                    .'Venue: {{venue}}</p>'
                    .'<p>We undertake to restore the space after the event, manage crowd and noise responsibly, and follow all campus guidelines. Kindly confirm availability at your earliest convenience.</p>'
                    .'<p>Thanking you,</p>',
                'merge_fields' => ['faculty_name', 'faculty_designation', 'college_name', 'club_name', 'venue', 'starts_at', 'event_name'],
            ],
            [
                'key' => 'letter.budget_approval',
                'name' => 'Budget / expense approval',
                'subject' => 'Budget approval request — {{event_name}}',
                'body_html' => '<p>To,<br><strong>{{faculty_name}}</strong><br>{{faculty_designation}}<br>{{college_name}}</p>'
                    .'<p>Respected Sir/Madam,</p>'
                    .'<p><strong>{{club_name}}</strong> seeks approval of the proposed budget for <strong>{{event_name}}</strong> scheduled on {{starts_at}} at {{venue}}.</p>'
                    .'<p>All expenses will be incurred as per college norms, with receipts retained for audit. We request your kind sanction to proceed with procurement and vendor payments.</p>'
                    .'<p>Thanking you,</p>',
                'merge_fields' => ['faculty_name', 'faculty_designation', 'college_name', 'club_name', 'event_name', 'starts_at', 'venue'],
            ],
            [
                'key' => 'letter.equipment_request',
                'name' => 'Equipment / AV request',
                'subject' => 'Request for equipment — {{event_name}}',
                'body_html' => '<p>To,<br><strong>{{faculty_name}}</strong><br>{{faculty_designation}}<br>{{college_name}}</p>'
                    .'<p>Respected Sir/Madam,</p>'
                    .'<p><strong>{{club_name}}</strong> requests audio-visual and related equipment support for <strong>{{event_name}}</strong> on {{starts_at}} at {{venue}}.</p>'
                    .'<p>We will return all equipment in good condition and coordinate with the technical team for setup and teardown. Kindly approve the request.</p>'
                    .'<p>Thanking you,</p>',
                'merge_fields' => ['faculty_name', 'faculty_designation', 'college_name', 'club_name', 'event_name', 'starts_at', 'venue'],
            ],
            [
                'key' => 'letter.community_collaboration',
                'name' => 'Inter-club collaboration',
                'subject' => 'Collaboration proposal — {{event_name}}',
                'body_html' => '<p>To,<br><strong>{{faculty_name}}</strong><br>{{faculty_designation}}<br>{{college_name}}</p>'
                    .'<p>Respected Sir/Madam,</p>'
                    .'<p><strong>{{club_name}}</strong> proposes a collaboration for <strong>{{event_name}}</strong> on {{starts_at}} at {{venue}}.</p>'
                    .'<p>We believe a joint effort will enrich student learning and strengthen our campus community. We welcome a brief discussion on roles, branding, and shared responsibilities.</p>'
                    .'<p>Thanking you,</p>',
                'merge_fields' => ['faculty_name', 'faculty_designation', 'college_name', 'club_name', 'event_name', 'starts_at', 'venue'],
            ],
            [
                'key' => 'letter.sponsor_outreach',
                'name' => 'Sponsor outreach proposal',
                'subject' => 'Sponsorship proposal — {{event_name}}',
                'body_html' => '<p>To,<br><strong>{{sponsor_contact_name}}</strong><br>{{sponsor_name}}</p>'
                    .'<p>Dear Sir/Madam,</p>'
                    .'<p>On behalf of <strong>{{club_name}}</strong> at {{college_name}}, we invite <strong>{{sponsor_name}}</strong> to partner with us for <strong>{{event_name}}</strong>.</p>'
                    .'<p><strong>Event overview</strong><br>'
                    .'Date &amp; time: {{starts_at}}<br>'
                    .'Venue: {{venue}}</p>'
                    .'<p><strong>Partnership benefits may include</strong></p>'
                    .'<ul>'
                    .'<li>Logo placement on certificates and event materials</li>'
                    .'<li>Stage mention and acknowledgement during the programme</li>'
                    .'<li>Presence on the public event page and attendee communications</li>'
                    .'</ul>'
                    .'<p>We would be glad to share a detailed deck and customise a package that fits your goals. We look forward to partnering with you.</p>'
                    .'<p>Thanking you,</p>',
                'merge_fields' => ['sponsor_contact_name', 'sponsor_name', 'club_name', 'college_name', 'event_name', 'starts_at', 'venue'],
            ],
            [
                'key' => 'letter.sponsor_confirmation',
                'name' => 'Sponsor confirmation / MoU',
                'subject' => 'Sponsorship confirmation — {{event_name}}',
                'body_html' => '<p>To,<br><strong>{{sponsor_contact_name}}</strong><br>{{sponsor_name}}</p>'
                    .'<p>Dear Sir/Madam,</p>'
                    .'<p>This letter confirms that <strong>{{sponsor_name}}</strong> will support <strong>{{event_name}}</strong>, organised by <strong>{{club_name}}</strong> at {{college_name}}.</p>'
                    .'<p><strong>Confirmed details</strong><br>'
                    .'Date &amp; time: {{starts_at}}<br>'
                    .'Venue: {{venue}}<br>'
                    .'Acknowledgement: {{sponsors_line}}</p>'
                    .'<p>We will feature your brand on certificates (where applicable), event communications, and on-site acknowledgements as agreed. Kindly share your logo (PNG/SVG) and brand guidelines at your earliest convenience.</p>'
                    .'<p>We look forward to a successful partnership.</p>'
                    .'<p>Thanking you,</p>',
                'merge_fields' => ['sponsor_contact_name', 'sponsor_name', 'event_name', 'club_name', 'college_name', 'starts_at', 'venue', 'sponsors_line'],
            ],
            [
                'key' => 'letter.sponsor_thank_you',
                'name' => 'Sponsor thank-you letter',
                'subject' => 'Thank you for sponsoring {{event_name}}',
                'body_html' => '<p>To,<br><strong>{{sponsor_contact_name}}</strong><br>{{sponsor_name}}</p>'
                    .'<p>Dear Sir/Madam,</p>'
                    .'<p>On behalf of <strong>{{club_name}}</strong>, we thank <strong>{{sponsor_name}}</strong> for supporting <strong>{{event_name}}</strong>.</p>'
                    .'<p>Your partnership helped us deliver a meaningful experience for students and guests. We hope to continue this association for future campus programmes.</p>'
                    .'<p>{{sponsors_line}}</p>'
                    .'<p>With sincere appreciation,</p>',
                'merge_fields' => ['sponsor_contact_name', 'sponsor_name', 'club_name', 'event_name', 'sponsors_line'],
            ],
            [
                'key' => 'letter.noc_request',
                'name' => 'NOC / gate pass request',
                'subject' => 'NOC request — {{event_name}}',
                'body_html' => '<p>To,<br><strong>{{faculty_name}}</strong><br>{{faculty_designation}}<br>{{college_name}}</p>'
                    .'<p>Respected Sir/Madam,</p>'
                    .'<p><strong>{{club_name}}</strong> requests a No Objection Certificate / gate pass facilitation for guests and participants attending <strong>{{event_name}}</strong> on {{starts_at}} at {{venue}}.</p>'
                    .'<p>We will share the guest list in advance and ensure compliance with campus security protocols.</p>'
                    .'<p>Thanking you,</p>',
                'merge_fields' => ['faculty_name', 'faculty_designation', 'college_name', 'club_name', 'event_name', 'starts_at', 'venue'],
            ],
        ];

        foreach ($letters as $letter) {
            $rows[] = [
                'type' => 'letter',
                'key' => $letter['key'],
                'name' => $letter['name'],
                'subject' => $letter['subject'],
                'theme' => $letterTheme,
                'body_html' => $letter['body_html'],
                'merge_fields' => $letter['merge_fields'],
            ];
        }

        $certTheme = ['seed_revision' => self::SEED_REVISION];

        $certs = [
            [
                'key' => 'certificate.participation',
                'name' => 'Participation certificate',
                'subject' => 'Certificate of Participation',
                'body_html' => '<p style="margin:0 0 8px 0;font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#6b7190;font-weight:700;">This is to certify that</p>'
                    .'<p style="margin:0 0 12px 0;font-size:36px;line-height:1.12;font-weight:800;color:#2a378a;letter-spacing:-0.02em;">{{participant_name}}</p>'
                    .'<p style="margin:0 auto;max-width:40rem;font-size:15px;line-height:1.55;color:#1a1d2e;">has successfully participated in <strong>{{event_name}}</strong>, organised by <strong>{{club_name}}</strong>{{college_clause}}{{date_clause}}{{venue_clause}}.</p>',
                'merge_fields' => ['participant_name', 'event_name', 'club_name', 'college_name', 'college_clause', 'starts_at', 'date_clause', 'venue', 'venue_clause', 'sponsors_line', 'sponsor_names'],
            ],
            [
                'key' => 'certificate.achievement',
                'name' => 'Achievement certificate',
                'subject' => 'Certificate of Achievement',
                'body_html' => '<p style="margin:0 0 8px 0;font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#6b7190;font-weight:700;">This is to certify that</p>'
                    .'<p style="margin:0 0 12px 0;font-size:36px;line-height:1.12;font-weight:800;color:#2a378a;letter-spacing:-0.02em;">{{participant_name}}</p>'
                    .'<p style="margin:0 auto;max-width:40rem;font-size:15px;line-height:1.55;color:#1a1d2e;">is recognised for outstanding performance at <strong>{{event_name}}</strong>, organised by <strong>{{club_name}}</strong>{{college_clause}}{{date_clause}}.</p>',
                'merge_fields' => ['participant_name', 'event_name', 'club_name', 'college_name', 'college_clause', 'starts_at', 'date_clause', 'sponsors_line', 'sponsor_names'],
            ],
            [
                'key' => 'certificate.volunteer',
                'name' => 'Volunteer certificate',
                'subject' => 'Certificate of Appreciation',
                'body_html' => '<p style="margin:0 0 8px 0;font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#6b7190;font-weight:700;">With sincere appreciation to</p>'
                    .'<p style="margin:0 0 12px 0;font-size:36px;line-height:1.12;font-weight:800;color:#2a378a;letter-spacing:-0.02em;">{{participant_name}}</p>'
                    .'<p style="margin:0 auto;max-width:40rem;font-size:15px;line-height:1.55;color:#1a1d2e;">for dedicated voluntary service at <strong>{{event_name}}</strong> with <strong>{{club_name}}</strong>{{date_clause}}.</p>',
                'merge_fields' => ['participant_name', 'event_name', 'club_name', 'starts_at', 'date_clause', 'sponsors_line', 'sponsor_names'],
            ],
            [
                'key' => 'certificate.winner',
                'name' => 'Winner certificate',
                'subject' => 'Certificate of Merit',
                'body_html' => '<p style="margin:0 0 8px 0;font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#6b7190;font-weight:700;">This is to certify that</p>'
                    .'<p style="margin:0 0 12px 0;font-size:36px;line-height:1.12;font-weight:800;color:#2a378a;letter-spacing:-0.02em;">{{participant_name}}</p>'
                    .'<p style="margin:0 auto;max-width:40rem;font-size:15px;line-height:1.55;color:#1a1d2e;">has been awarded for excellence at <strong>{{event_name}}</strong>, organised by <strong>{{club_name}}</strong>{{date_clause}}.</p>',
                'merge_fields' => ['participant_name', 'event_name', 'club_name', 'starts_at', 'date_clause', 'sponsors_line', 'sponsor_names'],
            ],
            [
                'key' => 'certificate.speaker',
                'name' => 'Speaker appreciation certificate',
                'subject' => 'Certificate of Appreciation',
                'body_html' => '<p style="margin:0 0 8px 0;font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#6b7190;font-weight:700;">Presented with gratitude to</p>'
                    .'<p style="margin:0 0 12px 0;font-size:36px;line-height:1.12;font-weight:800;color:#2a378a;letter-spacing:-0.02em;">{{participant_name}}</p>'
                    .'<p style="margin:0 auto;max-width:40rem;font-size:15px;line-height:1.55;color:#1a1d2e;">for contributing as a speaker at <strong>{{event_name}}</strong>, organised by <strong>{{club_name}}</strong>{{date_clause}}.</p>',
                'merge_fields' => ['participant_name', 'event_name', 'club_name', 'starts_at', 'date_clause', 'sponsors_line', 'sponsor_names'],
            ],
        ];

        foreach ($certs as $cert) {
            $rows[] = [
                'type' => 'certificate',
                'key' => $cert['key'],
                'name' => $cert['name'],
                'subject' => $cert['subject'],
                'theme' => $certTheme,
                'body_html' => $cert['body_html'],
                'merge_fields' => $cert['merge_fields'],
            ];
        }

        return $rows;
    }
}
