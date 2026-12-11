<?php

namespace App\Services;

use App\Mail\EventPersonInviteMail;
use App\Models\Event;
use App\Models\EventPerson;
use App\Support\TransactionalMail;
use Throwable;

class EventPersonInviteService
{
    public function sendPendingForEvent(Event $event): void
    {
        if ($event->status !== 'published') {
            return;
        }

        $event->loadMissing('club');

        $event->people()
            ->whereNotNull('email')
            ->where('email', '!=', '')
            ->whereNull('invited_at')
            ->get()
            ->each(fn (EventPerson $person) => $this->sendTo($event, $person));
    }

    public function sendIfDue(Event $event, EventPerson $person): void
    {
        $event->loadMissing('club');
        $this->sendTo($event, $person);
    }

    private function sendTo(Event $event, EventPerson $person): void
    {
        if ($event->status !== 'published' || blank($person->email) || $person->invited_at) {
            return;
        }

        try {
            TransactionalMail::send($person->email, new EventPersonInviteMail($person, $event));
            $person->forceFill(['invited_at' => now()])->save();
        } catch (Throwable $e) {
            report($e);
        }
    }
}
