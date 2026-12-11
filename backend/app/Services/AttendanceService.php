<?php

namespace App\Services;

use App\Models\Attendance;
use App\Models\Event;
use App\Models\Registration;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\ValidationException;

class AttendanceService
{
    public function __construct(
        private MediaService $media,
        private CertificateService $certificates,
    ) {}

    public function markSelf(string $token, array $data, ?UploadedFile $selfie = null): Attendance
    {
        $registration = Registration::with('event.club')->where('attendance_token', $token)->first();

        if (! $registration || ! $registration->isConfirmed()) {
            throw ValidationException::withMessages([
                'token' => ['Invalid attendance link.'],
            ]);
        }

        $event = $registration->event;

        if (! $event) {
            throw ValidationException::withMessages([
                'token' => ['Invalid attendance link.'],
            ]);
        }

        if (in_array($event->status, ['cancelled', 'completed'], true)) {
            throw ValidationException::withMessages([
                'event' => ['This event has been cancelled.'],
            ]);
        }

        if (! in_array($event->attendance_mode, ['self_geo_camera', 'both'], true)) {
            throw ValidationException::withMessages([
                'event' => ['Self attendance is not enabled for this event.'],
            ]);
        }

        $this->assertWindow($event);
        $this->assertGeofence($event, (float) $data['lat'], (float) $data['lng'], (int) ($data['accuracy'] ?? 0));

        $existing = Attendance::where('registration_id', $registration->id)
            ->where('source', 'self_geo_camera')
            ->first();

        if ($existing) {
            return $existing;
        }

        $path = $selfie ? $this->media->storeImage($selfie, 'attendances/'.$event->id) : null;

        $attendance = Attendance::create([
            'registration_id' => $registration->id,
            'lat' => $data['lat'],
            'lng' => $data['lng'],
            'accuracy' => $data['accuracy'] ?? null,
            'selfie_path' => $path,
            'source' => 'self_geo_camera',
            'marked_at' => now(),
        ]);

        if (! $registration->checked_in_at) {
            $registration->update(['checked_in_at' => now()]);
        }

        if ($event->certificates_enabled && $event->certificate_trigger === 'on_checkin') {
            try {
                $this->certificates->issueFor($registration->fresh());
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return $attendance;
    }

    public function assertWindow(Event $event): void
    {
        $opens = $event->checkin_opens_at ?? ($event->starts_at?->copy()->subMinutes(30));
        $closes = $event->ends_at?->copy()->addMinutes(60);

        if ($opens && now()->lt($opens)) {
            throw ValidationException::withMessages([
                'window' => ['Attendance is not open yet.'],
            ]);
        }

        if ($closes && now()->gt($closes)) {
            throw ValidationException::withMessages([
                'window' => ['Attendance window has closed.'],
            ]);
        }
    }

    public function assertGeofence(Event $event, float $lat, float $lng, int $accuracy): void
    {
        if ($event->venue_lat === null || $event->venue_lng === null) {
            throw ValidationException::withMessages([
                'location' => ['This event has no venue coordinates for attendance.'],
            ]);
        }

        $radius = $event->geofence_radius_m ?: 150;
        $allowed = $radius + min($accuracy, 50);
        $distance = $this->haversine(
            (float) $event->venue_lat,
            (float) $event->venue_lng,
            $lat,
            $lng
        );

        if ($distance > $allowed) {
            throw ValidationException::withMessages([
                'location' => ['You are outside the event location ('.round($distance).'m away).'],
            ]);
        }
    }

    public function haversine(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $earth = 6371000;
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $a = sin($dLat / 2) ** 2 + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;

        return 2 * $earth * asin(min(1, sqrt($a)));
    }
}
