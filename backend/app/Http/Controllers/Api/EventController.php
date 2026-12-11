<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Api\Concerns\AuthorizesClubAccess;
use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Models\Club;
use App\Models\ClubMedia;
use App\Models\Event;
use App\Models\EventFormField;
use App\Models\EventStaff;
use App\Models\TicketType;
use App\Services\AnalyticsService;
use App\Services\CampaignService;
use App\Services\EventPersonInviteService;
use App\Services\EventRegistrantNotifyService;
use App\Services\MediaService;
use App\Services\RegistrationService;
use App\Support\ApiResponse;
use App\Support\EventCoverPresets;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Routing\Controllers\HasMiddleware;
use Illuminate\Routing\Controllers\Middleware;
use Illuminate\Support\Carbon;
use Illuminate\Validation\ValidationException;

class EventController extends Controller implements HasMiddleware
{
    use AuthorizesClubAccess;

    /**
     * Every action here is club-authorised (authorizeClub/authorizeEvent run before
     * any resource is built), so organisers may see private fields like the meeting link.
     */
    public static function middleware(): array
    {
        return [
            new Middleware(function (Request $request, \Closure $next) {
                EventResource::allowSecrets($request);

                return $next($request);
            }),
        ];
    }

    public function index(Request $request, Club $club): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::EventsView->value)) {
            return $denied;
        }

        $events = $club->events()
            ->with('ticketTypes')
            ->withCount([
                'registrations',
                'registrations as confirmed_count' => fn ($q) => $q->where('status', 'confirmed'),
                'registrations as pending_count' => fn ($q) => $q->where('status', 'pending'),
                'registrations as checked_in_count' => fn ($q) => $q->checkedIn(),
            ])
            ->latest()
            ->get();

        return ApiResponse::success(EventResource::collection($events)->resolve());
    }

    public function store(Request $request, Club $club, MediaService $media): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::EventsCreate->value)) {
            return $denied;
        }

        $data = $this->rules($request);
        $this->applyCover($request, $club, $data, $media);
        unset($data['cover'], $data['cover_media_id'], $data['cover_preset'], $data['cover_alt'], $data['ticket_types'], $data['form_fields']);

        $data['club_id'] = $club->id;
        $data['created_by'] = $request->user()->id;
        $data['status'] = $data['status'] ?? 'draft';

        if (($data['registration_mode'] ?? '') === 'fcfs' && empty($data['capacity'])) {
            return ApiResponse::error('FCFS events require a capacity.', 422, ['capacity' => ['Capacity is required.']], 'VALIDATION_ERROR');
        }

        $event = Event::create($data);
        $this->syncNested($event, $request);

        if ($event->ticketTypes()->count() === 0) {
            TicketType::create([
                'event_id' => $event->id,
                'name' => 'General',
                'price_cents' => 0,
                'currency' => 'INR',
                'is_active' => true,
            ]);
        }

        return ApiResponse::success(
            (new EventResource($event->fresh(['ticketTypes', 'formFields', 'staff.user', 'club'])))->resolve(),
            'Event created.',
            201
        );
    }

    public function show(Request $request, Event $event): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsView->value)) {
            return $denied;
        }

        $event->load(['ticketTypes', 'formFields', 'staff.user', 'club', 'people', 'prizes.winners.registration', 'sponsors']);
        $event->loadCount([
            'registrations',
            'registrations as confirmed_count' => fn ($q) => $q->where('status', 'confirmed'),
            'registrations as pending_count' => fn ($q) => $q->where('status', 'pending'),
            'registrations as checked_in_count' => fn ($q) => $q->checkedIn(),
        ]);

        return ApiResponse::success((new EventResource($event))->resolve());
    }

    public function update(Request $request, Event $event, MediaService $media, EventRegistrantNotifyService $notify): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }

        $data = $this->rules($request, true);
        $this->applyCover($request, $event->club, $data, $media);
        unset($data['cover'], $data['cover_media_id'], $data['cover_preset'], $data['cover_alt'], $data['ticket_types'], $data['form_fields']);

        $shouldNotify = $event->status === 'published' && $this->materialScheduleChanged($event, $data);

        $event->update($data);
        $this->syncNested($event, $request);

        if ($shouldNotify) {
            $notify->notifyScheduleOrVenueChange($event->fresh(['club']) ?? $event);
        }

        return ApiResponse::success(
            (new EventResource($event->fresh(['ticketTypes', 'formFields', 'staff.user', 'club'])))->resolve(),
            'Event updated.'
        );
    }

    public function updateCover(Request $request, Event $event, MediaService $media): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }

        $request->validate([
            'cover' => ['required_without_all:cover_media_id,cover_preset', 'nullable', 'file', 'mimes:jpg,jpeg,png,webp,gif', 'max:5120'],
            'cover_media_id' => ['required_without_all:cover,cover_preset', 'nullable', 'integer'],
            'cover_preset' => ['required_without_all:cover,cover_media_id', 'nullable', 'string', 'max:80'],
            'cover_alt' => ['nullable', 'string', 'max:160'],
        ]);

        $payload = [];
        $this->applyCover($request, $event->club, $payload, $media);

        if (empty($payload['cover_path'])) {
            return ApiResponse::error('Choose or upload a cover image.', 422, [
                'cover' => ['Choose or upload a cover image.'],
            ], 'VALIDATION_ERROR');
        }

        $event->update(['cover_path' => $payload['cover_path']]);

        return ApiResponse::success(
            (new EventResource($event->fresh(['ticketTypes', 'formFields', 'staff.user', 'club'])))->resolve(),
            'Cover updated.'
        );
    }

    public function publish(Request $request, Event $event, EventPersonInviteService $invites, CampaignService $campaigns): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }

        return $this->completePublish($event, $invites, $campaigns);
    }

    public function launch(Request $request, Event $event, EventPersonInviteService $invites, CampaignService $campaigns): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }

        $data = $request->validate([
            'mode' => ['required', 'in:schedule,live_now'],
        ]);

        if ($data['mode'] === 'live_now') {
            $this->applyLiveNowSchedule($event);
        }

        return $this->completePublish($event->fresh() ?? $event, $invites, $campaigns, $data['mode'] === 'live_now' ? 'Event is live.' : 'Event scheduled.');
    }

    public function unpublish(Request $request, Event $event): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }

        if ($event->registrations()->checkedIn()->exists()) {
            return ApiResponse::error('Cannot unpublish after check-ins have started.', 422, null, 'VALIDATION_ERROR');
        }

        $event->update(['status' => 'draft', 'is_public' => false]);

        return ApiResponse::success((new EventResource($event->fresh(['ticketTypes', 'club'])))->resolve(), 'Event unpublished.');
    }

    public function complete(Request $request, Event $event): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }

        $event->update(['status' => 'completed']);

        return ApiResponse::success((new EventResource($event->fresh(['ticketTypes', 'club'])))->resolve(), 'Event completed.');
    }

    public function cancel(Request $request, Event $event, RegistrationService $registrations, EventRegistrantNotifyService $notify): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }

        if ($event->status === 'cancelled') {
            return ApiResponse::success(
                (new EventResource($event->load(['ticketTypes', 'club'])))->resolve(),
                'Event already cancelled.'
            );
        }

        $event->update(['status' => 'cancelled', 'is_public' => false]);

        $cancelled = $registrations->cancelAllForEvent($event->fresh(['club']) ?? $event);
        $notify->notifyCancelled($event->fresh(['club']) ?? $event, $cancelled);

        $fresh = $event->fresh(['ticketTypes', 'club']);
        $fresh->loadCount([
            'registrations',
            'registrations as confirmed_count' => fn ($q) => $q->where('status', 'confirmed'),
            'registrations as pending_count' => fn ($q) => $q->where('status', 'pending'),
            'registrations as checked_in_count' => fn ($q) => $q->checkedIn(),
        ]);

        $count = $cancelled->count();

        return ApiResponse::success(
            (new EventResource($fresh))->resolve(),
            $count > 0
                ? "Event cancelled. {$count} registration(s) marked cancelled."
                : 'Event cancelled.'
        );
    }

    public function analytics(Request $request, Event $event, AnalyticsService $analytics): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsView->value)) {
            return $denied;
        }

        return ApiResponse::success($analytics->event($event));
    }

    public function destroy(Request $request, Event $event): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsDelete->value)) {
            return $denied;
        }

        $event->delete();

        return ApiResponse::success(null, 'Event deleted.');
    }

    public function addStaff(Request $request, Event $event): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }

        $data = $request->validate([
            'user_id' => ['required', 'integer', 'exists:users,id'],
            'role' => ['required', 'in:manager,checkin,viewer,volunteer'],
            'duty' => ['nullable', 'string', 'max:80'],
        ]);

        $isMember = $event->club->memberships()
            ->where('user_id', $data['user_id'])
            ->where('membership_status', 'active')
            ->exists();

        if (! $isMember) {
            return ApiResponse::error('User must be a club member.', 422, null, 'VALIDATION_ERROR');
        }

        $staff = EventStaff::updateOrCreate(
            ['event_id' => $event->id, 'user_id' => $data['user_id']],
            ['role' => $data['role'], 'duty' => $data['duty'] ?? null]
        );

        return ApiResponse::success($staff->load('user'), 'Staff assigned.');
    }

    public function removeStaff(Request $request, Event $event, EventStaff $staff): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }
        abort_unless($staff->event_id === $event->id, 404);

        $staff->delete();

        return ApiResponse::success(null, 'Staff removed.');
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function materialScheduleChanged(Event $event, array $data): bool
    {
        foreach (['starts_at', 'ends_at', 'venue', 'timezone', 'location_type'] as $field) {
            if (! array_key_exists($field, $data)) {
                continue;
            }

            $incoming = $data[$field];
            $current = $event->getAttribute($field);

            if ($field === 'starts_at' || $field === 'ends_at') {
                $currentTs = $current?->timestamp;
                $incomingTs = $incoming
                    ? (Carbon::parse($incoming)->timestamp)
                    : null;
                if ($currentTs !== $incomingTs) {
                    return true;
                }

                continue;
            }

            if ((string) ($current ?? '') !== (string) ($incoming ?? '')) {
                return true;
            }
        }

        return false;
    }

    private function completePublish(
        Event $event,
        EventPersonInviteService $invites,
        CampaignService $campaigns,
        string $message = 'Event published.',
    ): JsonResponse {
        $checklist = $event->publishChecklist();
        if (! $checklist['ready']) {
            $missing = collect($checklist['items'])->where('required', true)->where('done', false)->pluck('label')->implode(', ');

            return ApiResponse::error(
                'Finish setup before publishing: '.$missing,
                422,
                ['checklist' => $checklist['items']],
                'VALIDATION_ERROR'
            );
        }

        $event->update(['status' => 'published', 'is_public' => true]);
        $fresh = $event->fresh(['ticketTypes', 'club', 'staff', 'people', 'prizes', 'sponsors']);
        $invites->sendPendingForEvent($fresh);
        $campaigns->sendOnPublishForEvent($fresh);

        return ApiResponse::success(
            (new EventResource($fresh))->resolve(),
            $message
        );
    }

    private function applyLiveNowSchedule(Event $event): void
    {
        $now = now();
        $minutes = 120;
        if ($event->starts_at && $event->ends_at && $event->ends_at->gt($event->starts_at)) {
            $minutes = max(30, (int) $event->starts_at->diffInMinutes($event->ends_at));
        }

        $closes = $event->registration_closes_at;
        $event->update([
            'starts_at' => $now,
            'ends_at' => $now->copy()->addMinutes($minutes),
            'registration_opens_at' => $now,
            'checkin_opens_at' => $now,
            'registration_closes_at' => $closes && $closes->lte($now)
                ? $now->copy()->addMinutes($minutes)
                : $closes,
        ]);
    }

    private function rules(Request $request, bool $sometimes = false): array
    {
        $req = $sometimes ? 'sometimes' : 'required';

        return $request->validate([
            'title' => [$req, 'string', 'max:180'],
            'summary' => ['nullable', 'string', 'max:280'],
            'description' => ['nullable', 'string'],
            'venue' => ['nullable', 'string', 'max:255'],
            'venue_lat' => ['nullable', 'numeric'],
            'venue_lng' => ['nullable', 'numeric'],
            'geofence_radius_m' => ['nullable', 'integer', 'min:20', 'max:5000'],
            'starts_at' => ['nullable', 'date'],
            'ends_at' => ['nullable', 'date', 'after_or_equal:starts_at'],
            'registration_opens_at' => ['nullable', 'date'],
            'registration_closes_at' => ['nullable', 'date'],
            'checkin_opens_at' => ['nullable', 'date'],
            'timezone' => ['nullable', 'string', 'max:64'],
            'status' => ['sometimes', 'in:draft,published,cancelled,completed'],
            'is_public' => ['sometimes', 'boolean'],
            'registration_mode' => ['sometimes', 'in:auto_accept,fcfs,approval'],
            'allow_club_membership_request' => ['sometimes', 'boolean'],
            'capacity' => ['nullable', 'integer', 'min:1'],
            'waitlist_enabled' => ['sometimes', 'boolean'],
            'attendance_mode' => ['sometimes', 'in:qr,self_geo_camera,both'],
            'location_type' => ['sometimes', 'in:in_person,online,hybrid'],
            'online_url' => ['nullable', 'string', 'max:500', 'url:https,http'],
            'recording_url' => ['nullable', 'string', 'max:500', 'url:https,http'],
            'recording_public' => ['sometimes', 'boolean'],
            'certificates_enabled' => ['sometimes', 'boolean'],
            'certificate_trigger' => ['nullable', 'in:on_checkin,on_event_end,manual'],
            'certificate_template_id' => ['nullable', 'integer', 'exists:templates,id'],
            'cover' => ['sometimes', 'nullable', 'file', 'mimes:jpg,jpeg,png,webp,gif', 'max:5120'],
            'cover_media_id' => ['sometimes', 'nullable', 'integer'],
            'cover_preset' => ['sometimes', 'nullable', 'string', 'max:80'],
            'cover_alt' => ['nullable', 'string', 'max:160'],
            'ticket_types' => ['sometimes', 'array'],
            'ticket_types.*.name' => ['required_with:ticket_types', 'string', 'max:80'],
            'ticket_types.*.capacity' => ['nullable', 'integer', 'min:1'],
            'ticket_types.*.price_cents' => ['nullable', 'integer', 'min:0'],
            'form_fields' => ['sometimes', 'array'],
            'form_fields.*.label' => ['required_with:form_fields', 'string', 'max:120'],
            'form_fields.*.type' => ['required_with:form_fields', 'in:text,textarea,select'],
            'form_fields.*.required' => ['sometimes', 'boolean'],
            'form_fields.*.options' => ['nullable', 'array'],
        ]);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function applyCover(Request $request, Club $club, array &$data, MediaService $media): void
    {
        $preset = (string) $request->input('cover_preset', '');
        if ($preset !== '') {
            if (! EventCoverPresets::isValid($preset)) {
                throw ValidationException::withMessages([
                    'cover_preset' => ['Unknown cover look.'],
                ]);
            }
            $data['cover_path'] = EventCoverPresets::path($preset);

            return;
        }

        $mediaId = $request->input('cover_media_id');
        if ($mediaId !== null && $mediaId !== '') {
            $item = ClubMedia::query()
                ->where('club_id', $club->id)
                ->where('kind', 'event_cover')
                ->where('id', (int) $mediaId)
                ->firstOrFail();

            $data['cover_path'] = $item->path;

            return;
        }

        $file = $request->file('cover');
        if (! $file instanceof UploadedFile || ! $file->isValid()) {
            return;
        }

        $path = $media->storeImage($file, 'clubs/'.$club->id.'/event_cover');

        ClubMedia::create([
            'club_id' => $club->id,
            'kind' => 'event_cover',
            'path' => $path,
            'alt' => $request->input('cover_alt') ?: 'Event cover',
            'sort_order' => (int) $club->media()->max('sort_order') + 1,
        ]);

        $data['cover_path'] = $path;
    }

    private function syncNested(Event $event, Request $request): void
    {
        $ticketTypes = $request->input('ticket_types');
        if (is_string($ticketTypes)) {
            $ticketTypes = json_decode($ticketTypes, true);
        }
        if (is_array($ticketTypes)) {
            $ids = [];
            foreach ($ticketTypes as $i => $row) {
                $attrs = [
                    'name' => $row['name'],
                    'capacity' => $row['capacity'] ?? null,
                    'price_cents' => $row['price_cents'] ?? 0,
                    'currency' => $row['currency'] ?? 'INR',
                    'is_active' => $row['is_active'] ?? true,
                    'sort_order' => $i,
                ];
                if (! empty($row['id'])) {
                    $type = TicketType::where('event_id', $event->id)->where('id', $row['id'])->first();
                    if ($type) {
                        $type->update($attrs);
                    } else {
                        $type = TicketType::create(['event_id' => $event->id, ...$attrs]);
                    }
                } else {
                    $type = TicketType::create(['event_id' => $event->id, ...$attrs]);
                }
                $ids[] = $type->id;
            }
            $event->ticketTypes()->whereNotIn('id', $ids ?: [0])->delete();
        }

        $formFields = $request->input('form_fields');
        if (is_string($formFields)) {
            $formFields = json_decode($formFields, true);
        }
        if (is_array($formFields)) {
            $ids = [];
            foreach ($formFields as $i => $row) {
                $attrs = [
                    'label' => $row['label'],
                    'type' => $row['type'] ?? 'text',
                    'required' => $row['required'] ?? false,
                    'options' => $row['options'] ?? null,
                    'sort_order' => $i,
                ];
                if (! empty($row['id'])) {
                    $field = EventFormField::where('event_id', $event->id)->where('id', $row['id'])->first();
                    if ($field) {
                        $field->update($attrs);
                    } else {
                        $field = EventFormField::create(['event_id' => $event->id, ...$attrs]);
                    }
                } else {
                    $field = EventFormField::create(['event_id' => $event->id, ...$attrs]);
                }
                $ids[] = $field->id;
            }
            $event->formFields()->whereNotIn('id', $ids ?: [0])->delete();
        }
    }
}
