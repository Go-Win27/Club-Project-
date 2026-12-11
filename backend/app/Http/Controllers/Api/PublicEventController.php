<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\EventResource;
use App\Http\Resources\RegistrationResource;
use App\Models\Event;
use App\Models\InviteLink;
use App\Services\RegistrationService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PublicEventController extends Controller
{
    public function show(string $slug): JsonResponse
    {
        $event = Event::query()
            ->where('slug', $slug)
            ->where('status', 'published')
            ->where('is_public', true)
            ->with([
                'club',
                'ticketTypes' => fn ($q) => $q->where('is_active', true),
                'formFields',
                'people' => fn ($q) => $q->where('is_public', true),
                'sponsors' => fn ($q) => $q->where('show_on_public', true),
            ])
            ->withCount([
                'registrations as confirmed_count' => fn ($q) => $q->where('status', 'confirmed'),
            ])
            ->first();

        if (! $event || ! $event->club || ! $event->club->is_public) {
            return ApiResponse::error('Event not found.', 404, null, 'NOT_FOUND');
        }

        return ApiResponse::success((new EventResource($event))->resolve());
    }

    public function register(Request $request, string $slug, RegistrationService $registrations): JsonResponse
    {
        $event = Event::query()
            ->where('slug', $slug)
            ->where('status', 'published')
            ->with(['club', 'ticketTypes', 'formFields'])
            ->first();

        if (! $event) {
            return ApiResponse::error('Event not found.', 404, null, 'NOT_FOUND');
        }

        $rules = [
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'email' => ['required', 'email:rfc', 'max:255'],
            'phone' => ['nullable', 'string', 'max:30', 'regex:/^\+?[0-9\s\-()]{8,20}$/'],
            'college' => ['nullable', 'string', 'max:160'],
            'ticket_type_id' => ['nullable', 'integer'],
            'request_club_membership' => ['nullable', 'boolean'],
            'custom_answers' => ['nullable', 'array'],
            'invite_code' => ['nullable', 'string', 'max:64'],
        ];

        $data = $request->validate($rules);

        if (! empty($data['invite_code'])) {
            $invite = InviteLink::query()
                ->where('code', $data['invite_code'])
                ->where('type', 'event_registration')
                ->first();

            if (! $invite || ! $invite->isValid() || (int) ($invite->meta['event_id'] ?? 0) !== $event->id) {
                return ApiResponse::error('This invite link is invalid or has expired.', 422, [
                    'invite_code' => ['This invite link is invalid or has expired.'],
                ], 'INVITE_INVALID');
            }

            if (! empty($invite->meta['ticket_type_id']) && empty($data['ticket_type_id'])) {
                $data['ticket_type_id'] = $invite->meta['ticket_type_id'];
            }
        }

        foreach ($event->formFields as $field) {
            if ($field->required && blank(data_get($data, 'custom_answers.'.$field->id))) {
                return ApiResponse::error('Please complete all required fields.', 422, [
                    'custom_answers.'.$field->id => [$field->label.' is required.'],
                ], 'VALIDATION_ERROR');
            }
        }

        $registration = $registrations->register($event, $data);

        if (! empty($data['invite_code'])) {
            $invite = InviteLink::query()->where('code', $data['invite_code'])->first();
            $invite?->markUsed();
        }

        return ApiResponse::success(
            (new RegistrationResource($registration))->resolve(),
            $registration->status === 'confirmed'
                ? 'Registered. Your ticket is ready.'
                : ($registration->status === 'pending' ? 'Registration submitted for approval.' : 'Added to the waitlist.'),
            201
        );
    }
}
