<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Api\Concerns\AuthorizesClubAccess;
use App\Http\Controllers\Controller;
use App\Http\Resources\RegistrationResource;
use App\Models\Event;
use App\Models\Registration;
use App\Services\RegistrationService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class RegistrationController extends Controller
{
    use AuthorizesClubAccess;

    public function index(Request $request, Event $event): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsManageRegistrations->value)) {
            return $denied;
        }

        $query = $event->registrations()->with(['ticketType', 'certificate'])->latest();

        if ($status = $request->string('status')->toString()) {
            $query->where('status', $status);
        }

        if ($search = $request->string('q')->toString()) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('ticket_code', 'like', "%{$search}%");
            });
        }

        $rows = $query->paginate(50);

        return ApiResponse::success([
            'items' => RegistrationResource::collection($rows)->resolve(),
            'meta' => [
                'total' => $rows->total(),
                'current_page' => $rows->currentPage(),
                'last_page' => $rows->lastPage(),
            ],
        ]);
    }

    public function approve(Request $request, Event $event, Registration $registration, RegistrationService $service): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsManageRegistrations->value)) {
            return $denied;
        }
        abort_unless($registration->event_id === $event->id, 404);

        return ApiResponse::success(
            (new RegistrationResource($service->approve($registration)))->resolve(),
            'Registration approved.'
        );
    }

    public function reject(Request $request, Event $event, Registration $registration, RegistrationService $service): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsManageRegistrations->value)) {
            return $denied;
        }
        abort_unless($registration->event_id === $event->id, 404);

        return ApiResponse::success(
            (new RegistrationResource($service->reject($registration)))->resolve(),
            'Registration rejected.'
        );
    }

    public function show(Request $request, Event $event, Registration $registration): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsManageRegistrations->value)) {
            return $denied;
        }
        abort_unless($registration->event_id === $event->id, 404);

        $registration->load(['ticketType', 'certificate', 'event.club']);

        return ApiResponse::success((new RegistrationResource($registration))->resolve());
    }

    public function cancel(Request $request, Event $event, Registration $registration, RegistrationService $service): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsManageRegistrations->value)) {
            return $denied;
        }
        abort_unless($registration->event_id === $event->id, 404);

        return ApiResponse::success(
            (new RegistrationResource($service->cancel($registration)))->resolve(),
            'Registration cancelled.'
        );
    }

    public function bulk(Request $request, Event $event, RegistrationService $service): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsManageRegistrations->value)) {
            return $denied;
        }

        $data = $request->validate([
            'action' => ['required', 'in:approve,reject'],
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer'],
        ]);

        if ($event->status === 'cancelled') {
            return ApiResponse::error('This event has been cancelled.', 422, null, 'VALIDATION_ERROR');
        }

        $rows = $event->registrations()->whereIn('id', $data['ids'])->get();
        $count = 0;

        foreach ($rows as $row) {
            if ($data['action'] === 'approve' && in_array($row->status, ['pending', 'waitlisted'], true)) {
                $service->approve($row);
                $count++;
            } elseif ($data['action'] === 'reject' && in_array($row->status, ['pending', 'waitlisted', 'confirmed'], true)) {
                $service->reject($row);
                $count++;
            }
        }

        return ApiResponse::success(['updated' => $count], 'Registrations updated.');
    }

    public function export(Request $request, Event $event): StreamedResponse|JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsManageRegistrations->value)) {
            return $denied;
        }

        $filename = 'registrations-'.$event->slug.'.csv';

        return response()->streamDownload(function () use ($event) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Name', 'Email', 'Phone', 'College', 'Status', 'Ticket', 'Checked in', 'Custom answers', 'Registered at']);
            $event->registrations()->orderBy('id')->chunk(200, function ($rows) use ($out) {
                foreach ($rows as $row) {
                    fputcsv($out, [
                        $row->name,
                        $row->email,
                        $row->phone,
                        $row->college,
                        $row->status,
                        $row->ticket_code,
                        optional($row->checked_in_at)?->toDateTimeString(),
                        is_array($row->custom_answers) ? json_encode($row->custom_answers) : '',
                        $row->created_at?->toDateTimeString(),
                    ]);
                }
            });
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv']);
    }
}
