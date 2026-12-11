<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Api\Concerns\AuthorizesClubAccess;
use App\Http\Controllers\Controller;
use App\Http\Resources\EventPersonResource;
use App\Models\Event;
use App\Models\EventPerson;
use App\Services\EventPersonInviteService;
use App\Services\MediaService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EventPersonController extends Controller
{
    use AuthorizesClubAccess;

    public function index(Request $request, Event $event): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsView->value)) {
            return $denied;
        }

        return ApiResponse::success(
            EventPersonResource::collection($event->people()->orderBy('sort_order')->get())->resolve()
        );
    }

    public function store(Request $request, Event $event, MediaService $media, EventPersonInviteService $invites): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }

        $data = $this->payload($request);
        if ($request->hasFile('photo')) {
            $data['photo_path'] = $media->storeImage($request->file('photo'), 'events/people');
        }
        unset($data['photo']);
        $data['event_id'] = $event->id;
        $data['sort_order'] = $data['sort_order'] ?? $event->people()->count();

        $person = EventPerson::create($data);
        $invites->sendIfDue($event, $person);

        return ApiResponse::success((new EventPersonResource($person->fresh()))->resolve(), 'Person added.', 201);
    }

    public function update(Request $request, Event $event, EventPerson $person, MediaService $media, EventPersonInviteService $invites): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }
        abort_unless($person->event_id === $event->id, 404);

        $data = $this->payload($request, true);
        if ($request->hasFile('photo')) {
            $media->delete($person->photo_path);
            $data['photo_path'] = $media->storeImage($request->file('photo'), 'events/people');
        }
        unset($data['photo']);

        $previousEmail = $person->email;
        $person->update($data);

        if (array_key_exists('email', $data) && filled($person->email) && $person->email !== $previousEmail) {
            $person->forceFill(['invited_at' => null])->save();
        }

        $invites->sendIfDue($event, $person->fresh());

        return ApiResponse::success((new EventPersonResource($person->fresh()))->resolve(), 'Person updated.');
    }

    public function destroy(Request $request, Event $event, EventPerson $person, MediaService $media): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }
        abort_unless($person->event_id === $event->id, 404);

        $media->delete($person->photo_path);
        $person->delete();

        return ApiResponse::success(null, 'Person removed.');
    }

    private function payload(Request $request, bool $sometimes = false): array
    {
        $req = $sometimes ? 'sometimes' : 'required';

        $data = $request->validate([
            'kind' => ['sometimes', 'in:speaker,guest,judge,guest_of_honour'],
            'user_id' => ['nullable', 'integer', 'exists:users,id'],
            'name' => [$req, 'string', 'max:120'],
            'designation' => ['nullable', 'string', 'max:120'],
            'organization' => ['nullable', 'string', 'max:160'],
            'email' => ['nullable', 'email', 'max:255'],
            'socials' => ['nullable', 'array'],
            'socials.instagram' => ['nullable', 'string', 'max:255'],
            'socials.linkedin' => ['nullable', 'string', 'max:255'],
            'socials.twitter' => ['nullable', 'string', 'max:255'],
            'socials.youtube' => ['nullable', 'string', 'max:255'],
            'socials.github' => ['nullable', 'string', 'max:255'],
            'socials.website' => ['nullable', 'string', 'max:255'],
            'bio' => ['nullable', 'string', 'max:2000'],
            'session_title' => ['nullable', 'string', 'max:180'],
            'is_public' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'photo' => ['nullable', 'file', 'image', 'max:4096'],
        ]);

        if (array_key_exists('socials', $data)) {
            $data['socials'] = collect($data['socials'] ?? [])
                ->only(EventPerson::SOCIAL_KEYS)
                ->map(fn ($value) => is_string($value) ? trim($value) : $value)
                ->filter(fn ($value) => filled($value))
                ->all();
        }

        return $data;
    }
}
