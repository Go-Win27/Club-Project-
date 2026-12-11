<?php

namespace App\Services;

use App\Enums\Permission;
use App\Models\Attendance;
use App\Models\Event;
use App\Models\EventStaff;
use App\Models\Registration;
use App\Models\User;
use Illuminate\Validation\ValidationException;

class CheckInService
{
    public function __construct(
        private CertificateService $certificates,
        private AttendanceService $attendance,
    ) {}

    /**
     * @return array{registration: Registration, already: bool}
     */
    public function checkIn(Event $event, string $ticketCode, User $actor): array
    {
        if ($event->status === 'cancelled' || $event->status === 'completed') {
            throw ValidationException::withMessages([
                'event' => ['This event is no longer accepting check-ins.'],
            ]);
        }

        $this->assertCanCheckIn($event, $actor);
        $this->attendance->assertWindow($event);

        $code = $this->normalizeCode($ticketCode);

        $registration = Registration::where('event_id', $event->id)
            ->where('ticket_code', $code)
            ->first();

        if (! $registration) {
            throw ValidationException::withMessages([
                'ticket_code' => ['No registration found for this ticket.'],
            ]);
        }

        if (! $registration->isConfirmed()) {
            throw ValidationException::withMessages([
                'ticket_code' => ['This registration is not confirmed.'],
            ]);
        }

        if ($registration->checked_in_at) {
            return [
                'registration' => $registration->load(['user', 'ticketType']),
                'already' => true,
            ];
        }

        $registration->update([
            'checked_in_at' => now(),
            'checked_in_by' => $actor->id,
        ]);

        Attendance::firstOrCreate(
            [
                'registration_id' => $registration->id,
                'source' => 'qr_checkin',
            ],
            ['marked_at' => now()],
        );

        if ($event->certificates_enabled && $event->certificate_trigger === 'on_checkin') {
            try {
                $this->certificates->issueFor($registration->fresh());
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return [
            'registration' => $registration->fresh(['user', 'ticketType']),
            'already' => false,
        ];
    }

    public function assertCanCheckIn(Event $event, User $actor): void
    {
        if ($actor->can(Permission::EventsCheckin->value) || $actor->can(Permission::EventsManageRegistrations->value)) {
            return;
        }

        $staff = EventStaff::where('event_id', $event->id)
            ->where('user_id', $actor->id)
            ->whereIn('role', ['manager', 'checkin'])
            ->exists();

        if (! $staff) {
            throw ValidationException::withMessages([
                'event' => ['You are not allowed to check in this event.'],
            ]);
        }
    }

    public function normalizeCode(string $raw): string
    {
        $raw = trim($raw);

        if (preg_match('/(?:\/t\/|ticket\/)([A-Z0-9\-]+)/i', $raw, $m)) {
            return strtoupper($m[1]);
        }

        return strtoupper($raw);
    }
}
