<?php

namespace App\Support;

use App\Models\Club;
use App\Models\Event;
use Carbon\CarbonInterface;
use Illuminate\Mail\Mailables\Attachment;

class EventIcsInvite
{
    public static function hasSchedule(?Event $event): bool
    {
        return (bool) $event?->starts_at;
    }

    /**
     * Google Calendar “Add event” URL (TEMPLATE action).
     */
    public static function googleUrl(?Event $event): string
    {
        if (! self::hasSchedule($event)) {
            return '';
        }

        [$start, $end] = self::window($event);
        $params = [
            'action' => 'TEMPLATE',
            'text' => (string) $event->title,
            'dates' => $start->utc()->format('Ymd\THis\Z').'/'.$end->utc()->format('Ymd\THis\Z'),
            'details' => self::description($event),
            'location' => trim($event->venueLabel()),
            'ctz' => $event->timezone ?: 'Asia/Kolkata',
        ];

        return 'https://calendar.google.com/calendar/render?'.http_build_query(
            array_filter($params, fn ($v) => $v !== null && $v !== ''),
            '',
            '&',
            PHP_QUERY_RFC3986,
        );
    }

    /**
     * iCalendar METHOD:REQUEST body so Gmail/Outlook can show Yes / No / Maybe.
     */
    public static function build(
        Event $event,
        string $attendeeEmail,
        ?string $attendeeName = null,
        ?Club $club = null,
    ): ?string {
        if (! self::hasSchedule($event)) {
            return null;
        }

        $attendeeEmail = strtolower(trim($attendeeEmail));
        if ($attendeeEmail === '' || ! filter_var($attendeeEmail, FILTER_VALIDATE_EMAIL)) {
            return null;
        }

        $club ??= $event->club;
        [$start, $end] = self::window($event);
        $organizerEmail = self::organizerEmail($club);
        $organizerName = $club?->name ?: (string) config('mail.from.name', 'SkillCrunch Campus');
        $attendeeName = trim((string) $attendeeName) ?: $attendeeEmail;
        $uid = 'sc-event-'.$event->id.'@skillcrunch.in';
        $stamp = now()->utc()->format('Ymd\THis\Z');
        $summary = self::escapeText((string) $event->title);
        $description = self::escapeText(self::description($event));
        $location = self::escapeText(trim($event->venueLabel()));
        $url = FrontendUrl::event($event->slug);
        $orgCn = self::escapeParam($organizerName);
        $attCn = self::escapeParam($attendeeName);

        $lines = [
            'BEGIN:VCALENDAR',
            'PRODID:-//SkillCrunch Campus//EN',
            'VERSION:2.0',
            'CALSCALE:GREGORIAN',
            'METHOD:REQUEST',
            'BEGIN:VEVENT',
            'UID:'.$uid,
            'DTSTAMP:'.$stamp,
            'DTSTART:'.$start->utc()->format('Ymd\THis\Z'),
            'DTEND:'.$end->utc()->format('Ymd\THis\Z'),
            'SUMMARY:'.$summary,
            'DESCRIPTION:'.$description,
            'LOCATION:'.$location,
            'URL:'.$url,
            'ORGANIZER;CN='.$orgCn.':mailto:'.$organizerEmail,
            'ATTENDEE;CUTYPE=INDIVIDUAL;ROLE=REQ-PARTICIPANT;PARTSTAT=NEEDS-ACTION;RSVP=TRUE;CN='.$attCn.':mailto:'.$attendeeEmail,
            'STATUS:CONFIRMED',
            'SEQUENCE:0',
            'TRANSP:OPAQUE',
            'END:VEVENT',
            'END:VCALENDAR',
        ];

        return implode("\r\n", $lines)."\r\n";
    }

    public static function attachment(
        Event $event,
        string $attendeeEmail,
        ?string $attendeeName = null,
        ?Club $club = null,
    ): ?Attachment {
        $ics = self::build($event, $attendeeEmail, $attendeeName, $club);
        if ($ics === null) {
            return null;
        }

        return Attachment::fromData(fn () => $ics, 'invite.ics')
            ->withMime('text/calendar; charset=UTF-8; method=REQUEST');
    }

    /**
     * @return array{0: CarbonInterface, 1: CarbonInterface}
     */
    private static function window(Event $event): array
    {
        $tz = $event->timezone ?: 'Asia/Kolkata';
        $start = $event->starts_at->copy()->timezone($tz);
        $end = $event->ends_at
            ? $event->ends_at->copy()->timezone($tz)
            : $start->copy()->addHour();

        if ($end->lessThanOrEqualTo($start)) {
            $end = $start->copy()->addHour();
        }

        return [$start, $end];
    }

    private static function description(Event $event): string
    {
        $parts = array_filter([
            trim((string) ($event->summary ?? '')),
            'Event page: '.FrontendUrl::event($event->slug),
        ]);

        return implode("\n\n", $parts);
    }

    private static function organizerEmail(?Club $club): string
    {
        $from = (string) config('mail.from.address', 'no-reply@skillcrunch.in');
        $contact = trim((string) ($club?->contact_email ?? ''));

        if ($contact !== '' && filter_var($contact, FILTER_VALIDATE_EMAIL)) {
            // Prefer platform from-address so RSVP replies hit a verified sender domain.
            // Keep club contact only when it matches the same domain as MAIL_FROM.
            $fromDomain = strtolower((string) substr(strrchr($from, '@') ?: '', 1));
            $contactDomain = strtolower((string) substr(strrchr($contact, '@') ?: '', 1));
            if ($fromDomain !== '' && $contactDomain === $fromDomain) {
                return strtolower($contact);
            }
        }

        return strtolower($from);
    }

    private static function escapeText(string $value): string
    {
        return str_replace(
            ['\\', ';', ',', "\r\n", "\n", "\r"],
            ['\\\\', "\;", "\,", '\n', '\n', '\n'],
            $value,
        );
    }

    private static function escapeParam(string $value): string
    {
        return str_replace(
            ['\\', ';', ',', "\r", "\n", '"'],
            ['\\\\', "\;", "\,", '', '', ''],
            $value,
        );
    }
}
