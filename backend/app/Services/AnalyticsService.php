<?php

namespace App\Services;

use App\Models\Club;
use App\Models\EmailCampaign;
use App\Models\Event;
use App\Models\Letter;
use App\Models\Registration;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class AnalyticsService
{
    public function dashboard(Club $club): array
    {
        $eventIds = Event::query()->where('club_id', $club->id)->select('id');

        $eventRow = Event::query()
            ->where('club_id', $club->id)
            ->selectRaw(
                'COUNT(*) as total, SUM(CASE WHEN status = ? AND starts_at >= ? THEN 1 ELSE 0 END) as upcoming',
                ['published', now()]
            )
            ->first();

        $regRow = Registration::query()
            ->whereIn('event_id', $eventIds)
            ->selectRaw("
                COUNT(*) as registrations,
                SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) as confirmed,
                SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
                SUM(CASE WHEN status = 'confirmed' AND checked_in_at IS NOT NULL THEN 1 ELSE 0 END) as checked_in
            ")
            ->first();

        $members = $club->memberships()->where('membership_status', 'active')->count();
        $emailsSent = EmailCampaign::where('club_id', $club->id)->where('status', 'sent')->count();
        $lettersPending = Letter::where('club_id', $club->id)->whereIn('status', ['sent', 'draft'])->count();
        $certificates = Registration::query()
            ->whereIn('event_id', $eventIds)
            ->where('status', 'confirmed')
            ->whereHas('certificate')
            ->count();

        $from = Carbon::today()->subDays(13)->startOfDay();
        $to = Carbon::today()->endOfDay();
        $series = $this->buildSeries(
            Registration::query()->whereIn('event_id', $eventIds),
            $from,
            $to,
        );

        $funnel = Event::query()
            ->where('club_id', $club->id)
            ->withCount([
                'registrations',
                'registrations as confirmed_count' => fn ($q) => $q->where('status', 'confirmed'),
                'registrations as checked_in_count' => fn ($q) => $q->checkedIn(),
            ])
            ->latest()
            ->limit(8)
            ->get()
            ->map(fn (Event $e) => [
                'id' => $e->id,
                'title' => $e->title,
                'status' => $e->status,
                'registrations' => $e->registrations_count,
                'confirmed' => $e->confirmed_count,
                'checked_in' => $e->checked_in_count,
            ]);

        $activity = Registration::query()
            ->whereIn('event_id', $eventIds)
            ->with('event:id,title')
            ->latest()
            ->limit(8)
            ->get()
            ->map(fn (Registration $r) => [
                'type' => 'registration',
                'title' => $r->name.' registered for '.($r->event?->title ?? 'event'),
                'name' => $r->name,
                'event_id' => $r->event_id,
                'event_title' => $r->event?->title,
                'status' => $r->status,
                'at' => $r->created_at?->toIso8601String(),
            ]);

        $confirmed = (int) ($regRow->confirmed ?? 0);
        $checkedIn = (int) ($regRow->checked_in ?? 0);

        return [
            'stats' => [
                'members' => $members,
                'events' => (int) ($eventRow->total ?? 0),
                'registrations' => (int) ($regRow->registrations ?? 0),
                'upcoming_events' => (int) ($eventRow->upcoming ?? 0),
                'pending_approvals' => (int) ($regRow->pending ?? 0),
                'confirmed' => $confirmed,
                'checked_in' => $checkedIn,
                'checkin_rate' => $confirmed > 0 ? round(($checkedIn / $confirmed) * 100) : 0,
                'emails_sent' => $emailsSent,
                'letters_pending' => $lettersPending,
                'certificates_issued' => $certificates,
            ],
            'series' => $series,
            'funnel' => $funnel,
            'activity' => $activity,
        ];
    }

    public function event(Event $event): array
    {
        $regRow = Registration::query()
            ->where('event_id', $event->id)
            ->selectRaw("
                COUNT(*) as registered,
                SUM(CASE WHEN status = 'confirmed' THEN 1 ELSE 0 END) as confirmed,
                SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
                SUM(CASE WHEN status = 'waitlisted' THEN 1 ELSE 0 END) as waitlisted,
                SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected,
                SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END) as cancelled,
                SUM(CASE WHEN status = 'confirmed' AND checked_in_at IS NOT NULL THEN 1 ELSE 0 END) as checked_in
            ")
            ->first();

        $registered = (int) ($regRow->registered ?? 0);
        $confirmed = (int) ($regRow->confirmed ?? 0);
        $pending = (int) ($regRow->pending ?? 0);
        $waitlisted = (int) ($regRow->waitlisted ?? 0);
        $rejected = (int) ($regRow->rejected ?? 0);
        $cancelled = (int) ($regRow->cancelled ?? 0);
        $checkedIn = (int) ($regRow->checked_in ?? 0);

        $certified = Registration::query()
            ->where('event_id', $event->id)
            ->where('status', 'confirmed')
            ->whereHas('certificate')
            ->count();

        $start = $event->created_at?->copy()->startOfDay() ?? Carbon::today()->subDays(13);
        $end = Carbon::today()->endOfDay();
        if ($start->diffInDays($end) > 30) {
            $start = Carbon::today()->subDays(29)->startOfDay();
        }

        $series = $this->buildSeries(
            Registration::query()->where('event_id', $event->id),
            $start,
            $end,
        );

        $tickets = $event->ticketTypes()
            ->withCount([
                'registrations',
                'registrations as confirmed_count' => fn ($q) => $q->where('status', 'confirmed'),
            ])
            ->get()
            ->map(fn ($t) => [
                'id' => $t->id,
                'name' => $t->name,
                'registrations' => $t->registrations_count,
                'confirmed' => $t->confirmed_count,
                'capacity' => $t->capacity,
            ]);

        // Group bare `college` first — MariaDB ONLY_FULL_GROUP_BY rejects expression GROUP BY on this column.
        $colleges = Registration::query()
            ->where('event_id', $event->id)
            ->where('status', 'confirmed')
            ->selectRaw('college, COUNT(*) as aggregate')
            ->groupBy('college')
            ->orderByDesc('aggregate')
            ->get()
            ->map(function ($row) {
                $label = trim((string) ($row->college ?? ''));

                return [
                    'college' => $label !== '' ? $label : 'Unknown',
                    'count' => (int) $row->aggregate,
                ];
            })
            ->groupBy('college')
            ->map(fn ($rows, $college) => [
                'college' => (string) $college,
                'count' => (int) $rows->sum('count'),
            ])
            ->sortByDesc('count')
            ->values();

        $campaigns = EmailCampaign::where('event_id', $event->id)->get(['id', 'status', 'stats']);
        $emailsSent = $campaigns->where('status', 'sent')->sum(fn ($c) => (int) data_get($c->stats, 'sent', 0));
        $winners = $event->winners()->count();

        // Prefer the aggregate we already computed — avoid a second COUNT query.
        $event->setAttribute('confirmed_count', $confirmed);

        return [
            'stats' => [
                'registered' => $registered,
                'confirmed' => $confirmed,
                'pending' => $pending,
                'waitlisted' => $waitlisted,
                'rejected' => $rejected,
                'cancelled' => $cancelled,
                'checked_in' => $checkedIn,
                'certified' => $certified,
                'checkin_rate' => $confirmed > 0 ? round(($checkedIn / $confirmed) * 100) : 0,
                'remaining_capacity' => $event->remainingCapacity(),
                'capacity' => $event->capacity,
                'emails_sent' => $emailsSent,
                'campaigns' => $campaigns->count(),
                'winners' => $winners,
            ],
            'funnel' => [
                ['id' => 'registered', 'label' => 'Registered', 'count' => $registered],
                ['id' => 'confirmed', 'label' => 'Confirmed', 'count' => $confirmed],
                ['id' => 'waitlisted', 'label' => 'Waitlisted', 'count' => $waitlisted],
                ['id' => 'checked_in', 'label' => 'Checked in', 'count' => $checkedIn],
                ['id' => 'certified', 'label' => 'Certified', 'count' => $certified],
            ],
            'series' => $series,
            'tickets' => $tickets,
            'colleges' => $colleges,
        ];
    }

    /**
     * Build a continuous date series with two grouped queries instead of 2×N day counts.
     *
     * @param  Builder<Registration>  $base
     * @return list<array{date: string, registrations: int, checkins: int}>
     */
    private function buildSeries($base, Carbon $from, Carbon $to): array
    {
        $regDate = $this->sqlDate('created_at');
        $checkDate = $this->sqlDate('checked_in_at');

        $registrationsByDay = (clone $base)
            ->whereBetween('created_at', [$from, $to])
            ->selectRaw("{$regDate} as day, COUNT(*) as aggregate")
            ->groupBy(DB::raw($regDate))
            ->pluck('aggregate', 'day');

        $checkinsByDay = (clone $base)
            ->checkedIn()
            ->whereBetween('checked_in_at', [$from, $to])
            ->selectRaw("{$checkDate} as day, COUNT(*) as aggregate")
            ->groupBy(DB::raw($checkDate))
            ->pluck('aggregate', 'day');

        $series = [];
        for ($day = $from->copy()->startOfDay(); $day->lte($to); $day->addDay()) {
            $key = $day->toDateString();
            $series[] = [
                'date' => $key,
                'registrations' => (int) ($registrationsByDay[$key] ?? 0),
                'checkins' => (int) ($checkinsByDay[$key] ?? 0),
            ];
        }

        return $series;
    }

    private function sqlDate(string $column): string
    {
        return match (DB::connection()->getDriverName()) {
            'sqlite' => "date({$column})",
            default => "DATE({$column})",
        };
    }
}
