<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Api\Concerns\AuthorizesClubAccess;
use App\Http\Controllers\Controller;
use App\Models\Certificate;
use App\Models\Club;
use App\Models\Event;
use App\Models\Registration;
use App\Services\CertificateService;
use App\Support\ApiResponse;
use App\Support\FrontendUrl;
use App\Support\MediaUrl;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CertificateController extends Controller
{
    use AuthorizesClubAccess;

    public function index(Request $request, Club $club): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::CertificatesIssue->value)) {
            return $denied;
        }

        $query = Certificate::query()
            ->whereHas('registration.event', fn ($q) => $q->where('club_id', $club->id))
            ->with(['registration.event.club', 'registration.event.sponsors', 'template'])
            ->latest();

        if ($eventId = $request->integer('event_id')) {
            $query->whereHas('registration', fn ($q) => $q->where('event_id', $eventId));
        }

        $rows = $query
            ->limit(100)
            ->get()
            ->map(fn (Certificate $c) => $this->payload($c));

        return ApiResponse::success($rows);
    }

    public function issue(Request $request, Event $event, Registration $registration, CertificateService $certs): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::CertificatesIssue->value)) {
            return $denied;
        }
        abort_unless($registration->event_id === $event->id, 404);

        $templateId = $request->integer('template_id') ?: null;
        $cert = $certs->issueFor($registration, $templateId);

        return ApiResponse::success($this->payload($cert->load(['registration.event.club', 'registration.event.sponsors', 'template'])), 'Certificate issued.');
    }

    public function issueAll(Request $request, Event $event, CertificateService $certs): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::CertificatesIssue->value)) {
            return $denied;
        }

        $templateId = $request->integer('template_id') ?: null;
        $count = 0;
        $failed = [];
        $event->registrations()
            ->checkedIn()
            ->whereDoesntHave('certificate')
            ->get()
            ->each(function (Registration $reg) use ($certs, $templateId, &$count, &$failed) {
                try {
                    $certs->issueFor($reg, $templateId);
                    $count++;
                } catch (\Throwable $e) {
                    report($e);
                    $failed[] = [
                        'registration_id' => $reg->id,
                        'error' => $e->getMessage(),
                    ];
                }
            });

        return ApiResponse::success([
            'issued' => $count,
            'failed' => $failed,
            'failed_count' => count($failed),
        ], $count > 0 || $failed === [] ? 'Certificates issued.' : 'No certificates issued.');
    }

    public function eventIndex(Request $request, Event $event): JsonResponse
    {
        if ($denied = $this->authorizeEvent($request, $event, Permission::CertificatesIssue->value)) {
            return $denied;
        }

        $rows = Certificate::query()
            ->whereHas('registration', fn ($q) => $q->where('event_id', $event->id))
            ->with(['registration.event.club', 'registration.event.sponsors', 'template'])
            ->latest()
            ->limit(200)
            ->get()
            ->map(fn (Certificate $c) => $this->payload($c));

        return ApiResponse::success($rows);
    }

    public function verify(string $code): JsonResponse
    {
        $cert = Certificate::query()
            ->where('verify_code', $code)
            ->with(['registration.event.club', 'registration.event.sponsors', 'template'])
            ->first();

        if (! $cert) {
            return ApiResponse::error('Certificate not found.', 404, null, 'NOT_FOUND');
        }

        return ApiResponse::success([
            ...$this->payload($cert),
            'verified' => true,
            'platform' => 'SkillCrunch Campus',
        ]);
    }

    private function payload(Certificate $c): array
    {
        $event = $c->registration?->event;
        $club = $event?->club;
        $sponsors = $event?->relationLoaded('sponsors')
            ? $event->sponsors->where('show_on_certificate', true)->values()
            : collect();

        return [
            'id' => $c->id,
            'serial' => $c->serial,
            'verify_code' => $c->verify_code,
            'verify_url' => FrontendUrl::verify($c->verify_code),
            'pdf_url' => MediaUrl::make($c->pdf_path),
            'issued_at' => optional($c->issued_at)?->toIso8601String(),
            'title' => $c->template?->subject ?: 'Certificate of Participation',
            'template_name' => $c->template?->name,
            'participant_name' => $c->registration?->name,
            'event_name' => $event?->title,
            'event_id' => $c->registration?->event_id,
            'event_slug' => $event?->slug,
            'club_name' => $club?->name,
            'college_name' => $club?->college_name,
            'club_logo_url' => MediaUrl::make($club?->logo_path),
            'sponsors' => $sponsors->map(fn ($s) => [
                'name' => $s->name,
                'tier' => $s->tier,
                'tier_label' => $s->tierLabel(),
                'logo_url' => MediaUrl::make($s->logo_path),
            ])->values()->all(),
        ];
    }
}
