<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Api\Concerns\AuthorizesClubAccess;
use App\Http\Controllers\Controller;
use App\Http\Resources\EventSponsorResource;
use App\Models\Event;
use App\Models\EventSponsor;
use App\Services\MediaService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EventSponsorController extends Controller
{
    use AuthorizesClubAccess;

    public function index(Request $request, Event $event): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsView->value)) {
            return $denied;
        }

        $sponsors = $event->sponsors()->orderBy('sort_order')->orderBy('id')->get();

        return ApiResponse::success(EventSponsorResource::collection($sponsors)->resolve());
    }

    public function store(Request $request, Event $event, MediaService $media): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }

        $data = $this->payload($request);
        if ($request->hasFile('logo')) {
            $data['logo_path'] = $media->storeImage($request->file('logo'), 'events/sponsors');
        }
        unset($data['logo']);
        $data['event_id'] = $event->id;
        $data['sort_order'] = $data['sort_order'] ?? $event->sponsors()->count();

        $sponsor = EventSponsor::create($data);

        return ApiResponse::success(
            (new EventSponsorResource($sponsor))->resolve(),
            'Sponsor added.',
            201
        );
    }

    public function update(Request $request, Event $event, EventSponsor $sponsor, MediaService $media): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }
        abort_unless($sponsor->event_id === $event->id, 404);

        $data = $this->payload($request, true);
        if ($request->hasFile('logo')) {
            $media->delete($sponsor->logo_path);
            $data['logo_path'] = $media->storeImage($request->file('logo'), 'events/sponsors');
        }
        unset($data['logo']);

        $sponsor->update($data);

        return ApiResponse::success(
            (new EventSponsorResource($sponsor->fresh()))->resolve(),
            'Sponsor updated.'
        );
    }

    public function destroy(Request $request, Event $event, EventSponsor $sponsor, MediaService $media): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }
        abort_unless($sponsor->event_id === $event->id, 404);

        $media->delete($sponsor->logo_path);
        $sponsor->delete();

        return ApiResponse::success(null, 'Sponsor removed.');
    }

    private function payload(Request $request, bool $sometimes = false): array
    {
        $req = $sometimes ? 'sometimes' : 'required';

        $data = $request->validate([
            'name' => [$req, 'string', 'max:160'],
            'tier' => ['sometimes', 'in:'.implode(',', EventSponsor::TIERS)],
            'website' => ['nullable', 'string', 'max:255'],
            'contact_name' => ['nullable', 'string', 'max:120'],
            'contact_email' => ['nullable', 'email', 'max:190'],
            'blurb' => ['nullable', 'string', 'max:1000'],
            'show_on_certificate' => ['sometimes', 'boolean'],
            'show_on_public' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
            'logo' => ['nullable', 'image', 'max:4096'],
        ]);

        if ($request->has('show_on_certificate')) {
            $data['show_on_certificate'] = $request->boolean('show_on_certificate');
        }
        if ($request->has('show_on_public')) {
            $data['show_on_public'] = $request->boolean('show_on_public');
        }

        return $data;
    }
}
