<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Api\Concerns\AuthorizesClubAccess;
use App\Http\Controllers\Controller;
use App\Http\Resources\RegistrationResource;
use App\Models\Event;
use App\Services\CheckInService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CheckInController extends Controller
{
    use AuthorizesClubAccess;

    public function store(Request $request, Event $event, CheckInService $checkIn): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsView->value)) {
            return $denied;
        }

        $data = $request->validate([
            'ticket_code' => ['required', 'string', 'max:120'],
        ]);

        $result = $checkIn->checkIn($event, $data['ticket_code'], $request->user());
        $registration = $result['registration'];
        $already = $result['already'];

        return ApiResponse::success(
            (new RegistrationResource($registration))->resolve(),
            $already ? 'Already checked in.' : 'Checked in.'
        );
    }
}
