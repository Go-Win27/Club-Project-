<?php

namespace App\Services;

use App\Enums\PlatformRole;
use App\Mail\ClaimProfileMail;
use App\Mail\RegistrationConfirmedMail;
use App\Mail\RegistrationStatusMail;
use App\Models\ClubMember;
use App\Models\Event;
use App\Models\Registration;
use App\Models\TicketType;
use App\Models\User;
use App\Support\FrontendUrl;
use App\Support\TransactionalMail;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Spatie\Permission\PermissionRegistrar;
use Throwable;

class RegistrationService
{
    public function __construct(private PasswordResetService $resets) {}

    public function register(Event $event, array $data): Registration
    {
        if (! $event->registrationOpen()) {
            throw ValidationException::withMessages([
                'event' => ['Registration is closed for this event.'],
            ]);
        }

        $existing = Registration::where('event_id', $event->id)
            ->where('email', strtolower($data['email']))
            ->first();

        if ($existing) {
            throw ValidationException::withMessages([
                'email' => ['This email is already registered for this event.'],
            ]);
        }

        $ticketType = $this->resolveTicketType($event, $data['ticket_type_id'] ?? null);
        $this->assertTicketCapacity($ticketType);
        $wantsMembership = ! empty($data['request_club_membership']) && $event->allow_club_membership_request;

        /** @var array{0: Registration, 1: ?string, 2: User} $created */
        $created = DB::transaction(function () use ($event, $data, $ticketType, $wantsMembership) {
            $event->refresh();
            $status = $this->decideStatus($event);

            [$user, $claimToken] = $this->findOrCreateStudent($data);

            if ($wantsMembership && $event->club_id) {
                $membership = ClubMember::where('club_id', $event->club_id)
                    ->where('user_id', $user->id)
                    ->first();

                if (! $membership) {
                    ClubMember::create([
                        'club_id' => $event->club_id,
                        'user_id' => $user->id,
                        'membership_status' => 'requested',
                        'joined_at' => null,
                    ]);
                } elseif ($membership->membership_status === 'removed') {
                    $membership->update(['membership_status' => 'requested']);
                }
            }

            $registration = Registration::create([
                'event_id' => $event->id,
                'ticket_type_id' => $ticketType?->id,
                'user_id' => $user->id,
                'name' => $data['name'],
                'email' => strtolower($data['email']),
                'phone' => $data['phone'] ?? null,
                'college' => $data['college'] ?? $user->college_name,
                'custom_answers' => $data['custom_answers'] ?? null,
                'requested_club_membership' => $wantsMembership,
                'status' => $status,
                'payment_status' => 'not_required',
                'attendance_token' => Str::random(40),
            ]);

            if ($status === 'confirmed') {
                $this->issueTicket($registration);
            }

            return [
                $registration->fresh(['event.club', 'ticketType']),
                $claimToken,
                $user,
            ];
        });

        [$registration, $claimToken, $user] = $created;

        $this->sendStatusForRegistration($registration);

        if ($claimToken) {
            $registration->claim_url = FrontendUrl::claim($user->email, $claimToken);
            $this->safeQueue(
                $user->email,
                new ClaimProfileMail($user, $claimToken),
                'Claim profile mail'
            );
        }

        return $registration->fresh(['event.club', 'ticketType']);
    }

    public function approve(Registration $registration, bool $fromWaitlist = false): Registration
    {
        $event = $registration->event;

        if ($event->status === 'cancelled') {
            throw ValidationException::withMessages([
                'event' => ['This event has been cancelled.'],
            ]);
        }

        if ($registration->status === 'confirmed') {
            return $registration;
        }

        if ($event->remainingCapacity() === 0) {
            throw ValidationException::withMessages([
                'capacity' => ['Event is at capacity.'],
            ]);
        }

        $registration->loadMissing('ticketType');
        $this->assertTicketCapacity($registration->ticketType);

        $registration->status = 'confirmed';
        $this->issueTicket($registration);
        $registration->save();

        $fresh = $registration->fresh(['event.club', 'ticketType']);
        if ($fromWaitlist) {
            $this->queueStatusMail(
                $fresh,
                'email.waitlist_promoted',
                attachCalendar: true,
                fallbackEyebrow: 'Good news',
                fallbackIntro: "Hi {$fresh->name}, a place opened for {$fresh->event->title}. Your seat is confirmed.",
            );
        } else {
            $this->sendConfirmation($fresh);
        }

        return $registration->fresh(['event.club', 'ticketType', 'user']);
    }

    public function reject(Registration $registration): Registration
    {
        $registration->clearCheckIn();
        $registration->update(['status' => 'rejected']);

        $fresh = $registration->fresh(['event.club', 'ticketType']);
        $this->queueStatusMail(
            $fresh,
            'email.registration_rejected',
            attachCalendar: false,
            fallbackEyebrow: 'Registration update',
            fallbackIntro: "Hi {$fresh->name}, unfortunately your registration for {$fresh->event->title} was not approved.",
        );

        return $fresh;
    }

    public function cancel(Registration $registration): Registration
    {
        $wasConfirmed = $registration->status === 'confirmed';
        $registration->clearCheckIn();
        $registration->update(['status' => 'cancelled']);

        $fresh = $registration->fresh(['event.club', 'ticketType']);
        $this->queueStatusMail(
            $fresh,
            'email.registration_cancelled',
            attachCalendar: false,
            fallbackEyebrow: 'Registration cancelled',
            fallbackIntro: "Hi {$fresh->name}, your registration for {$fresh->event->title} has been cancelled.",
        );

        if ($wasConfirmed) {
            $this->promoteWaitlist($registration->event);
        }

        return $fresh;
    }

    public function issueTicket(Registration $registration): void
    {
        if (! $registration->ticket_code) {
            $registration->ticket_code = $this->uniqueTicketCode();
        }

        $registration->qr_payload = FrontendUrl::ticket($registration->ticket_code);
        $registration->status = 'confirmed';
        $registration->save();
    }

    /**
     * Cancel every open registration when the parent event is cancelled.
     * Does not promote waitlist (the event is over).
     * Does not email — caller notifies with the event-cancelled template.
     *
     * @return Collection<int, Registration>
     */
    public function cancelAllForEvent(Event $event)
    {
        $affected = collect();

        $event->registrations()
            ->whereIn('status', ['confirmed', 'pending', 'waitlisted'])
            ->orderBy('id')
            ->each(function (Registration $registration) use ($affected) {
                $registration->clearCheckIn();
                $registration->update(['status' => 'cancelled']);
                $affected->push($registration->fresh(['event.club', 'ticketType']));
            });

        return $affected;
    }

    public function promoteWaitlist(Event $event): void
    {
        if (in_array($event->status, ['cancelled', 'completed'], true)) {
            return;
        }

        if ($event->remainingCapacity() === 0) {
            return;
        }

        $next = $event->registrations()
            ->where('status', 'waitlisted')
            ->orderBy('id')
            ->first();

        if ($next) {
            $this->approve($next, fromWaitlist: true);
        }
    }

    private function decideStatus(Event $event): string
    {
        $remaining = $event->remainingCapacity();

        if ($event->registration_mode === 'approval') {
            if ($remaining === 0) {
                return $event->waitlist_enabled ? 'waitlisted' : throw ValidationException::withMessages([
                    'capacity' => ['This event is full.'],
                ]);
            }

            return 'pending';
        }

        if ($remaining === 0) {
            if ($event->waitlist_enabled) {
                return 'waitlisted';
            }

            throw ValidationException::withMessages([
                'capacity' => ['This event is full.'],
            ]);
        }

        return 'confirmed';
    }

    private function resolveTicketType(Event $event, mixed $ticketTypeId): ?TicketType
    {
        if ($ticketTypeId) {
            $type = $event->ticketTypes()->where('id', $ticketTypeId)->where('is_active', true)->first();
            if (! $type) {
                throw ValidationException::withMessages([
                    'ticket_type_id' => ['Invalid ticket type.'],
                ]);
            }

            return $type;
        }

        return $event->ticketTypes()->where('is_active', true)->orderBy('sort_order')->first();
    }

    private function assertTicketCapacity(?TicketType $ticketType): void
    {
        if (! $ticketType || $ticketType->capacity === null) {
            return;
        }

        $used = Registration::where('ticket_type_id', $ticketType->id)
            ->where('status', 'confirmed')
            ->count();

        if ($used >= $ticketType->capacity) {
            throw ValidationException::withMessages([
                'ticket_type_id' => ['This ticket type is full.'],
            ]);
        }
    }

    /**
     * @return array{0: User, 1: ?string}
     */
    private function findOrCreateStudent(array $data): array
    {
        $user = User::where('email', strtolower($data['email']))->first();
        if ($user) {
            $updates = [];
            if (blank($user->phone) && ! empty($data['phone'])) {
                $updates['phone'] = $data['phone'];
            }
            if (blank($user->college_name) && ! empty($data['college'])) {
                $updates['college_name'] = $data['college'];
            }
            if (! empty($updates)) {
                $user->update($updates);
            }

            return [$user, null];
        }

        $user = User::create([
            'name' => $data['name'],
            'email' => strtolower($data['email']),
            'password' => Str::password(16),
            'phone' => $data['phone'] ?? null,
            'college_name' => $data['college'] ?? null,
            'status' => 'active',
        ]);

        // Platform student role is global (club_id NULL). Must clear team context
        // even if middleware left a club id from another request path.
        app(PermissionRegistrar::class)->setPermissionsTeamId(null);
        $user->assignRole(PlatformRole::Student->value);

        return [$user, $this->resets->createToken($user)];
    }

    private function uniqueTicketCode(): string
    {
        do {
            $code = 'SC-'.strtoupper(Str::random(8));
        } while (Registration::where('ticket_code', $code)->exists());

        return $code;
    }

    private function sendConfirmation(Registration $registration): void
    {
        $this->safeQueue(
            $registration->email,
            new RegistrationConfirmedMail($registration),
            'Registration confirmation mail'
        );
    }

    private function sendStatusForRegistration(Registration $registration): void
    {
        match ($registration->status) {
            'confirmed' => $this->sendConfirmation($registration),
            'pending' => $this->queueStatusMail(
                $registration,
                'email.registration_pending',
                attachCalendar: false,
                fallbackEyebrow: 'Registration received',
                fallbackIntro: "Hi {$registration->name}, we received your registration for {$registration->event->title}. You'll get another email once it's reviewed.",
            ),
            'waitlisted' => $this->queueStatusMail(
                $registration,
                'email.waitlist',
                attachCalendar: false,
                fallbackEyebrow: 'Waitlist confirmation',
                fallbackIntro: "Hi {$registration->name}, {$registration->event->title} is currently full. You're on the waitlist — we'll email you if a seat opens.",
            ),
            default => null,
        };
    }

    private function queueStatusMail(
        Registration $registration,
        string $templateKey,
        bool $attachCalendar = false,
        ?string $fallbackEyebrow = null,
        ?string $fallbackIntro = null,
        array $extraVars = [],
    ): void {
        $this->safeQueue(
            $registration->email,
            new RegistrationStatusMail(
                registration: $registration,
                templateKey: $templateKey,
                attachCalendar: $attachCalendar,
                extraVars: $extraVars,
                fallbackEyebrow: $fallbackEyebrow,
                fallbackIntro: $fallbackIntro,
            ),
            "Registration status mail ({$templateKey})"
        );
    }

    private function safeQueue(string $email, object $mailable, string $label): void
    {
        try {
            TransactionalMail::send($email, $mailable);
        } catch (Throwable $e) {
            Log::warning($label.' error: '.$e->getMessage(), [
                'email' => $email,
            ]);
            report($e);
        }
    }
}
