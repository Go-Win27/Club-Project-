<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Api\Concerns\AuthorizesClubAccess;
use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Event;
use App\Models\Registration;
use App\Services\AttendanceService;
use App\Support\ApiResponse;
use App\Support\MediaUrl;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AttendanceController extends Controller
{
    use AuthorizesClubAccess;

    public function index(Request $request, Event $event): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::AttendanceManage->value)) {
            return $denied;
        }

        $rows = Attendance::query()
            ->whereHas(
                'registration',
                fn ($q) => $q->where('event_id', $event->id)->checkedIn(),
            )
            ->with('registration.ticketType')
            ->latest()
            ->get()
            ->map(fn (Attendance $a) => [
                'id' => $a->id,
                'registration_id' => $a->registration_id,
                'name' => $a->registration?->name,
                'email' => $a->registration?->email,
                'ticket_code' => $a->registration?->ticket_code,
                'ticket_type' => $a->registration?->ticketType?->name,
                'source' => $a->source,
                'lat' => $a->lat,
                'lng' => $a->lng,
                'accuracy' => $a->accuracy,
                'selfie_url' => MediaUrl::make($a->selfie_path),
                'marked_at' => optional($a->marked_at)?->toIso8601String(),
            ]);

        return ApiResponse::success($rows);
    }

    public function lookup(string $token): JsonResponse
    {
        $registration = Registration::with('event.club')->where('attendance_token', $token)->first();

        if (! $registration || ! $registration->isConfirmed()) {
            return ApiResponse::error('Invalid attendance link.', 404, null, 'NOT_FOUND');
        }

        $event = $registration->event;

        if (! $event) {
            return ApiResponse::error('Invalid attendance link.', 404, null, 'NOT_FOUND');
        }

        return ApiResponse::success([
            'participant_name' => $registration->name,
            'event' => [
                'title' => $event->title,
                'venue' => $event->venue,
                'venue_lat' => $event->venue_lat,
                'venue_lng' => $event->venue_lng,
                'geofence_radius_m' => $event->geofence_radius_m,
                'attendance_mode' => $event->attendance_mode,
            ],
            'already_marked' => $registration->attendances()->where('source', 'self_geo_camera')->exists(),
        ]);
    }

    public function mark(Request $request, string $token, AttendanceService $attendance): JsonResponse
    {
        $data = $request->validate([
            'lat' => ['required', 'numeric'],
            'lng' => ['required', 'numeric'],
            'accuracy' => ['nullable', 'numeric'],
            'selfie' => ['nullable', 'file', 'image', 'max:5120'],
        ]);

        $row = $attendance->markSelf($token, $data, $request->file('selfie'));

        return ApiResponse::success([
            'id' => $row->id,
            'marked_at' => optional($row->marked_at)?->toIso8601String(),
        ], 'Attendance marked.');
    }
}
