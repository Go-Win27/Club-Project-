<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\Registration;
use App\Models\User;
use App\Services\OnlineJoinService;
use App\Support\ApiResponse;
use App\Support\EventCoverPresets;
use App\Support\FrontendUrl;
use App\Support\MediaUrl;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OnlineEventController extends Controller
{
    private const SECTION_LIMIT = 24;

    /**
     * Exchange a ticket code for the meeting link (inside the join window only).
     * Marks online attendance on first join.
     */
    public function join(string $code, OnlineJoinService $online): JsonResponse
    {
        $registration = $online->findRegistration($code);
        if (! $registration) {
            return ApiResponse::error('Ticket not found.', 404, null, 'NOT_FOUND');
        }

        $result = $online->join($registration);

        if (! $result['ok']) {
            return response()->json([
                'success' => false,
                'message' => $result['message'],
                'code' => $result['code'],
                'errors' => null,
                'data' => ['opens_at' => $result['opens_at'] ?? null],
            ], $result['code'] === 'NOT_ONLINE' ? 404 : 409);
        }

        return ApiResponse::success([
            'url' => $result['url'],
            'platform' => $result['platform'],
            'first_join' => $result['first_join'],
        ], 'Enjoy the session!');
    }

    /**
     * Public "Online events" hub: live now, upcoming, and public recordings.
     * Signed-in users also get their own sessions (including unlisted events)
     * and a ticket code on every card they are registered for.
     */
    public function hub(Request $request): JsonResponse
    {
        /** @var User|null $user */
        $user = $request->user('sanctum');
        $lead = (int) config('events.online_join_lead_minutes', 15);
        $now = now();

        $live = $this->publicBase()
            ->where('status', 'published')
            ->where('starts_at', '<=', $now->copy()->addMinutes($lead))
            ->where('starts_at', '>=', $now->copy()->subDays(2))
            ->orderBy('starts_at')
            ->limit(self::SECTION_LIMIT * 2)
            ->get()
            ->filter(fn (Event $e) => in_array($e->joinState(), [Event::JOIN_OPEN, Event::JOIN_NO_LINK], true))
            ->take(self::SECTION_LIMIT)
            ->values();

        $upcoming = $this->publicBase()
            ->where('status', 'published')
            ->where('starts_at', '>', $now->copy()->addMinutes($lead))
            ->orderBy('starts_at')
            ->limit(self::SECTION_LIMIT)
            ->get();

        $recordings = $this->publicBase()
            ->whereIn('status', ['published', 'completed'])
            ->whereNotNull('recording_url')
            ->where('recording_public', true)
            ->orderByDesc('starts_at')
            ->limit(self::SECTION_LIMIT * 2)
            ->get()
            ->filter(fn (Event $e) => $e->joinState() === Event::JOIN_ENDED)
            ->take(self::SECTION_LIMIT)
            ->values();

        $mine = $user ? $this->mySessions($user) : new Collection;

        $tickets = $user ? $this->ticketCodes($user, $live->concat($upcoming)->concat($recordings)->concat($mine)) : [];

        $present = fn ($events) => $events->map(fn (Event $e) => $this->present($e, $tickets[$e->id] ?? null))->values();

        return ApiResponse::success([
            'live' => $present($live),
            'upcoming' => $present($upcoming),
            'recordings' => $present($recordings),
            'mine' => $present($mine),
            'join_lead_minutes' => $lead,
        ]);
    }

    /**
     * @return Builder<Event>
     */
    private function publicBase(): Builder
    {
        return Event::query()
            ->whereIn('location_type', [Event::LOCATION_ONLINE, Event::LOCATION_HYBRID])
            ->where('is_public', true)
            ->whereHas('club', fn (Builder $q) => $q->where('is_public', true))
            ->with('club:id,name,slug,logo_path');
    }

    /**
     * Online sessions the user holds a confirmed ticket for that have not ended yet.
     *
     * @return Collection<int, Event>
     */
    private function mySessions(User $user): Collection
    {
        $eventIds = $this->myRegistrations($user)->pluck('event_id');

        return Event::query()
            ->whereIn('id', $eventIds)
            ->whereIn('location_type', [Event::LOCATION_ONLINE, Event::LOCATION_HYBRID])
            ->where('status', 'published')
            ->with('club:id,name,slug,logo_path')
            ->orderBy('starts_at')
            ->limit(self::SECTION_LIMIT * 2)
            ->get()
            ->filter(fn (Event $e) => ! in_array($e->joinState(), [Event::JOIN_ENDED, Event::JOIN_CANCELLED], true))
            ->take(self::SECTION_LIMIT)
            ->values();
    }

    /**
     * @return Builder<Registration>
     */
    private function myRegistrations(User $user): Builder
    {
        return Registration::query()
            ->where('status', 'confirmed')
            ->whereNotNull('ticket_code')
            ->where(fn (Builder $q) => $q->where('user_id', $user->id)->orWhere('email', $user->email));
    }

    /**
     * @param  \Illuminate\Support\Collection<int, Event>  $events
     * @return array<int, string>
     */
    private function ticketCodes(User $user, $events): array
    {
        $ids = $events->pluck('id')->unique()->values();
        if ($ids->isEmpty()) {
            return [];
        }

        return $this->myRegistrations($user)
            ->whereIn('event_id', $ids)
            ->orderBy('id')
            ->pluck('ticket_code', 'event_id')
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    private function present(Event $event, ?string $ticketCode): array
    {
        return [
            'id' => $event->id,
            'title' => $event->title,
            'slug' => $event->slug,
            'summary' => $event->summary,
            'cover_url' => MediaUrl::make($event->cover_path),
            'cover_preset' => EventCoverPresets::idFromPath($event->cover_path),
            'starts_at' => optional($event->starts_at)?->toIso8601String(),
            'ends_at' => optional($event->ends_at)?->toIso8601String(),
            'location_type' => $event->location_type,
            'venue_label' => $event->venueLabel(),
            'platform' => $event->onlinePlatform(),
            'join_state' => $event->joinState(),
            'join_opens_at' => optional($event->joinOpensAt())?->toIso8601String(),
            'registration_open' => $event->registrationOpen(),
            'is_public' => (bool) $event->is_public,
            'public_url' => FrontendUrl::event($event->slug),
            'recording_url' => $event->recording_public || $ticketCode ? $event->recording_url : null,
            'my_ticket_code' => $ticketCode,
            'club' => $event->club ? [
                'name' => $event->club->name,
                'slug' => $event->club->slug,
                'logo_url' => MediaUrl::make($event->club->logo_path),
            ] : null,
        ];
    }
}
