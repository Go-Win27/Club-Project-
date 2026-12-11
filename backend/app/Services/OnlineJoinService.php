<?php

namespace App\Services;

use App\Models\Attendance;
use App\Models\Event;
use App\Models\Registration;
use Throwable;

/**
 * "Join online" for online / hybrid events.
 *
 * The meeting link is never public: a confirmed ticket holder asks for it with
 * their (unguessable) ticket code, only inside the join window. Asking for it
 * marks online attendance, so certificates and attendance reports work exactly
 * like QR check-in.
 */
class OnlineJoinService
{
    public const SOURCE = 'online_join';

    public function __construct(private CertificateService $certificates) {}

    public function findRegistration(string $ticketCode): ?Registration
    {
        return Registration::query()
            ->where('ticket_code', strtoupper(trim($ticketCode)))
            ->with('event.club')
            ->first();
    }

    /**
     * @return array{ok: true, url: string, platform: ?string, first_join: bool}|array{ok: false, code: string, message: string, opens_at?: ?string}
     */
    public function join(Registration $registration): array
    {
        $event = $registration->event;

        if (! $event || ! $event->isOnline()) {
            return $this->fail('NOT_ONLINE', 'This event does not have an online session.');
        }
        if (! $registration->isConfirmed()) {
            return $this->fail('NOT_CONFIRMED', $registration->status === 'pending'
                ? 'Your registration is still waiting for approval.'
                : 'This ticket is not confirmed, so it cannot join the session.');
        }

        return match ($event->joinState()) {
            Event::JOIN_CANCELLED => $this->fail('CANCELLED', 'This event has been cancelled.'),
            Event::JOIN_ENDED => $this->fail('ENDED', 'This session has ended.'),
            Event::JOIN_NO_LINK => $this->fail('NO_LINK', 'The organisers have not added the meeting link yet. Check back closer to the start time.'),
            Event::JOIN_UPCOMING => $this->fail(
                'NOT_OPEN',
                'Joining opens '.((int) config('events.online_join_lead_minutes', 15)).' minutes before the start.',
                optional($event->joinOpensAt())?->toIso8601String(),
            ),
            default => $this->admit($registration, $event),
        };
    }

    /**
     * @return array{ok: true, url: string, platform: ?string, first_join: bool}
     */
    private function admit(Registration $registration, Event $event): array
    {
        $attendance = Attendance::firstOrCreate(
            ['registration_id' => $registration->id, 'source' => self::SOURCE],
            ['marked_at' => now()],
        );
        $firstJoin = $attendance->wasRecentlyCreated;

        if (! $registration->checked_in_at) {
            $registration->update(['checked_in_at' => now()]);

            if ($event->certificates_enabled && $event->certificate_trigger === 'on_checkin') {
                try {
                    $this->certificates->issueFor($registration->fresh());
                } catch (Throwable $e) {
                    // Never block someone from joining because a certificate PDF failed.
                    report($e);
                }
            }
        }

        return [
            'ok' => true,
            'url' => (string) $event->online_url,
            'platform' => $event->onlinePlatform(),
            'first_join' => $firstJoin,
        ];
    }

    /**
     * @return array{ok: false, code: string, message: string, opens_at?: ?string}
     */
    private function fail(string $code, string $message, ?string $opensAt = null): array
    {
        return array_filter([
            'ok' => false,
            'code' => $code,
            'message' => $message,
            'opens_at' => $opensAt,
        ], fn ($v) => $v !== null);
    }
}
