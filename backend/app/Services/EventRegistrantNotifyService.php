<?php

namespace App\Services;

use App\Mail\RegistrationStatusMail;
use App\Models\Event;
use App\Models\Registration;
use App\Support\TransactionalMail;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * Notify open registrants about event-level changes (cancel, schedule/venue updates).
 * Uses the queue for fan-out so large guest lists do not block the request.
 */
class EventRegistrantNotifyService
{
    /**
     * @param  iterable<int, Registration>  $registrations
     */
    public function notifyCancelled(Event $event, iterable $registrations): int
    {
        $event->loadMissing('club');
        $sent = 0;

        foreach ($registrations as $registration) {
            if ($this->dispatch($registration, 'email.event_cancelled', false, [
                'fallbackEyebrow' => 'Event cancelled',
                'fallbackIntro' => "Hi {$registration->name}, we're sorry to share that {$event->title} has been cancelled. {$event->club?->name} will follow up if a new date is announced.",
            ])) {
                $sent++;
            }
        }

        return $sent;
    }

    /**
     * Email confirmed / pending / waitlisted guests when schedule or venue changes.
     */
    public function notifyScheduleOrVenueChange(Event $event): int
    {
        $event->loadMissing('club');

        $registrations = $event->registrations()
            ->whereIn('status', ['confirmed', 'pending', 'waitlisted'])
            ->with(['event.club', 'ticketType'])
            ->orderBy('id')
            ->get();

        $sent = 0;
        foreach ($registrations as $registration) {
            if ($this->dispatch($registration, 'email.event_update', true, [
                'fallbackEyebrow' => 'Important update',
                'fallbackIntro' => "Hi {$registration->name}, {$event->club?->name} has shared an update for {$event->title}. Please review the latest details.",
            ])) {
                $sent++;
            }
        }

        return $sent;
    }

    /**
     * @param  array{fallbackEyebrow?: string, fallbackIntro?: string, extraVars?: array<string, string>}  $options
     */
    private function dispatch(Registration $registration, string $templateKey, bool $attachCalendar, array $options = []): bool
    {
        try {
            TransactionalMail::queue(
                $registration->email,
                new RegistrationStatusMail(
                    registration: $registration->relationLoaded('event')
                        ? $registration
                        : $registration->loadMissing(['event.club', 'ticketType']),
                    templateKey: $templateKey,
                    attachCalendar: $attachCalendar,
                    extraVars: $options['extraVars'] ?? [],
                    fallbackEyebrow: $options['fallbackEyebrow'] ?? null,
                    fallbackIntro: $options['fallbackIntro'] ?? null,
                )
            );

            return true;
        } catch (Throwable $e) {
            Log::warning("Event registrant mail ({$templateKey}) error: ".$e->getMessage(), [
                'email' => $registration->email,
                'event_id' => $registration->event_id,
            ]);
            report($e);

            return false;
        }
    }
}
