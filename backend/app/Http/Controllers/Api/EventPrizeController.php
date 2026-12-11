<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Api\Concerns\AuthorizesClubAccess;
use App\Http\Controllers\Controller;
use App\Http\Resources\EventPrizeResource;
use App\Mail\RegistrationStatusMail;
use App\Models\Event;
use App\Models\EventPrize;
use App\Models\EventWinner;
use App\Models\Registration;
use App\Support\ApiResponse;
use App\Support\TransactionalMail;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class EventPrizeController extends Controller
{
    use AuthorizesClubAccess;

    public function index(Request $request, Event $event): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsView->value)) {
            return $denied;
        }

        $prizes = $event->prizes()->with('winners.registration')->get();

        return ApiResponse::success(EventPrizeResource::collection($prizes)->resolve());
    }

    public function store(Request $request, Event $event): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }

        $data = $this->rules($request);
        $data['event_id'] = $event->id;
        $data['sort_order'] = $data['sort_order'] ?? $event->prizes()->count();
        $prize = EventPrize::create($data);

        return ApiResponse::success(
            (new EventPrizeResource($prize->load('winners.registration')))->resolve(),
            'Prize added.',
            201
        );
    }

    public function update(Request $request, Event $event, EventPrize $prize): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }
        abort_unless($prize->event_id === $event->id, 404);

        $prize->update($this->rules($request, true));

        return ApiResponse::success(
            (new EventPrizeResource($prize->fresh('winners.registration')))->resolve(),
            'Prize updated.'
        );
    }

    public function destroy(Request $request, Event $event, EventPrize $prize): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }
        abort_unless($prize->event_id === $event->id, 404);

        $prize->delete();

        return ApiResponse::success(null, 'Prize removed.');
    }

    public function assign(Request $request, Event $event, EventPrize $prize): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }
        abort_unless($prize->event_id === $event->id, 404);

        $data = $request->validate([
            'registration_id' => ['required', 'integer', 'exists:registrations,id'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        $registration = Registration::where('id', $data['registration_id'])->where('event_id', $event->id)->firstOrFail();

        if ($registration->status !== 'confirmed') {
            return ApiResponse::error('Winners must be confirmed registrants.', 422, null, 'VALIDATION_ERROR');
        }

        if ($prize->winners()->count() >= $prize->max_winners) {
            return ApiResponse::error('This prize already has the maximum number of winners.', 422, null, 'VALIDATION_ERROR');
        }

        $winner = EventWinner::firstOrCreate(
            ['prize_id' => $prize->id, 'registration_id' => $registration->id],
            [
                'event_id' => $event->id,
                'notes' => $data['notes'] ?? null,
                'announced_at' => now(),
            ]
        );

        if (! $winner->wasRecentlyCreated && array_key_exists('notes', $data)) {
            $winner->update(['notes' => $data['notes']]);
        }

        if ($winner->wasRecentlyCreated) {
            $registration->loadMissing(['event.club', 'ticketType']);
            try {
                TransactionalMail::send($registration->email, new RegistrationStatusMail(
                    registration: $registration,
                    templateKey: 'email.winner',
                    attachCalendar: false,
                    extraVars: [
                        'prize_name' => (string) $prize->name,
                        'prize_label' => (string) ($prize->prize_label ?: $prize->name),
                    ],
                    fallbackEyebrow: 'Results are in',
                    fallbackIntro: "Hi {$registration->name}, congratulations! {$event->club?->name} recognised you at {$event->title}"
                        .($prize->prize_label ? " — {$prize->prize_label}." : '.'),
                ));
            } catch (Throwable $e) {
                Log::warning('Winner announcement mail error: '.$e->getMessage());
                report($e);
            }
        }

        return ApiResponse::success(
            (new EventPrizeResource($prize->fresh('winners.registration')))->resolve(),
            'Winner assigned.'
        );
    }

    public function unassign(Request $request, Event $event, EventPrize $prize, EventWinner $winner): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsUpdate->value)) {
            return $denied;
        }
        abort_unless($prize->event_id === $event->id && $winner->prize_id === $prize->id, 404);

        $winner->delete();

        return ApiResponse::success(
            (new EventPrizeResource($prize->fresh('winners.registration')))->resolve(),
            'Winner removed.'
        );
    }

    public function export(Request $request, Event $event): StreamedResponse|JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::EventsView->value)) {
            return $denied;
        }

        $filename = 'winners-'.$event->slug.'.csv';

        return response()->streamDownload(function () use ($event) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Prize', 'Rank', 'Prize label', 'Winner', 'Email', 'College', 'Notes', 'Announced at']);
            $event->prizes()->with('winners.registration')->get()->each(function (EventPrize $prize) use ($out) {
                if ($prize->winners->isEmpty()) {
                    fputcsv($out, [$prize->name, $prize->rank, $prize->prize_label, '', '', '', '', '']);

                    return;
                }
                foreach ($prize->winners as $winner) {
                    fputcsv($out, [
                        $prize->name,
                        $prize->rank,
                        $prize->prize_label,
                        $winner->registration?->name,
                        $winner->registration?->email,
                        $winner->registration?->college,
                        $winner->notes,
                        optional($winner->announced_at)?->toDateTimeString(),
                    ]);
                }
            });
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv']);
    }

    private function rules(Request $request, bool $sometimes = false): array
    {
        $req = $sometimes ? 'sometimes' : 'required';

        return $request->validate([
            'name' => [$req, 'string', 'max:120'],
            'rank' => ['nullable', 'integer', 'min:1'],
            'scope' => ['sometimes', 'in:individual,team'],
            'description' => ['nullable', 'string', 'max:500'],
            'prize_label' => ['nullable', 'string', 'max:160'],
            'max_winners' => ['sometimes', 'integer', 'min:1', 'max:50'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ]);
    }
}
