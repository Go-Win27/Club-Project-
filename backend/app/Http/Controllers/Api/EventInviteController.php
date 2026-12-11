<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Api\Concerns\AuthorizesClubAccess;
use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\InviteLink;
use App\Services\EventInviteService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EventInviteController extends Controller
{
    use AuthorizesClubAccess;

    public function index(Request $request, Event $event, EventInviteService $invites): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsView->value)) {
            return $denied;
        }

        $rows = InviteLink::query()
            ->where('club_id', $event->club_id)
            ->whereIn('type', ['event_registration', 'event_volunteer'])
            ->latest()
            ->get()
            ->filter(fn (InviteLink $invite) => (int) ($invite->meta['event_id'] ?? 0) === $event->id)
            ->values()
            ->map(fn (InviteLink $invite) => $invites->payload($invite, $event));

        return ApiResponse::success($rows);
    }

    public function store(Request $request, Event $event, EventInviteService $invites): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }

        $data = $request->validate([
            'type' => ['required', 'in:event_registration,event_volunteer'],
            'label' => ['nullable', 'string', 'max:120'],
            'max_uses' => ['nullable', 'integer', 'min:1'],
            'expires_at' => ['nullable', 'date'],
            'ticket_type_id' => ['nullable', 'integer', 'exists:ticket_types,id'],
            'role' => ['nullable', 'in:manager,checkin,viewer,volunteer'],
            'duty' => ['nullable', 'string', 'max:80'],
        ]);

        $invite = $invites->create($event, $request->user(), $data);

        return ApiResponse::success($invites->payload($invite, $event), 'Invite created.', 201);
    }

    public function destroy(Request $request, Event $event, InviteLink $invite, EventInviteService $invites): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }
        abort_unless($invite->club_id === $event->club_id, 404);
        abort_unless((int) ($invite->meta['event_id'] ?? 0) === $event->id, 404);

        return ApiResponse::success($invites->payload($invites->revoke($invite), $event), 'Invite revoked.');
    }
}
