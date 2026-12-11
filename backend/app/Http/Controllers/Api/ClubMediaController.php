<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Api\Concerns\AuthorizesClubAccess;
use App\Http\Controllers\Controller;
use App\Models\Club;
use App\Models\ClubMedia;
use App\Models\Event;
use App\Services\MediaService;
use App\Support\ApiResponse;
use App\Support\MediaUrl;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Throwable;

class ClubMediaController extends Controller
{
    use AuthorizesClubAccess;

    public function index(Request $request, Club $club): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::EventsView->value)) {
            return $denied;
        }

        $kind = $request->query('kind', 'event_cover');
        if (! in_array($kind, ['gallery', 'event_cover'], true)) {
            return ApiResponse::error('Invalid media kind.', 422);
        }

        $query = $club->media()
            ->where('kind', $kind)
            ->with(['event:id,title,slug,starts_at']);

        if ($kind === 'gallery' && $request->filled('event_id')) {
            $query->where('event_id', (int) $request->query('event_id'));
        }

        $items = $query
            ->orderByDesc('taken_at')
            ->orderByDesc('id')
            ->get()
            ->map(fn (ClubMedia $m) => $this->serialize($m))
            ->filter(fn (array $item) => filled($item['url']))
            ->values();

        return ApiResponse::success($items);
    }

    public function store(Request $request, Club $club, MediaService $media): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::MediaUpload->value)) {
            return $denied;
        }

        $data = $request->validate([
            'file' => ['required', 'file', 'image', 'max:5120'],
            'kind' => ['required', 'in:logo,cover,signature,gallery,event_cover'],
            'alt' => ['nullable', 'string', 'max:160'],
            'event_id' => ['nullable', 'integer'],
            'taken_at' => ['nullable', 'date'],
        ]);

        $file = $data['file'];
        if (! $file instanceof UploadedFile || ! $file->isValid()) {
            return ApiResponse::error('Upload failed. Try a smaller JPG, PNG, or WebP under 5 MB.', 422);
        }

        $event = null;
        if (! empty($data['event_id'])) {
            if ($data['kind'] !== 'gallery') {
                return ApiResponse::error('Only gallery photos can be linked to an event.', 422);
            }
            $event = Event::query()
                ->where('club_id', $club->id)
                ->whereKey($data['event_id'])
                ->first();
            if (! $event) {
                return ApiResponse::error('Event not found for this club.', 422);
            }
        }

        try {
            $path = $media->storeImage($file, 'clubs/'.$club->id.'/'.$data['kind']);
        } catch (Throwable) {
            return ApiResponse::error('Could not save the file. Check storage permissions and try again.', 500);
        }

        $item = null;

        if ($data['kind'] === 'logo') {
            $media->delete($club->logo_path);
            $club->update(['logo_path' => $path]);
        } elseif ($data['kind'] === 'cover') {
            $media->delete($club->cover_path);
            $club->update(['cover_path' => $path]);
        } elseif ($data['kind'] === 'signature') {
            $media->delete($club->signature_path);
            $club->update(['signature_path' => $path]);
        } else {
            $takenAt = $data['taken_at'] ?? null;
            if (! $takenAt && $event?->starts_at) {
                $takenAt = $event->starts_at;
            }

            $item = ClubMedia::create([
                'club_id' => $club->id,
                'event_id' => $event?->id,
                'kind' => $data['kind'],
                'path' => $path,
                'alt' => $data['alt'] ?? null,
                'taken_at' => $takenAt,
                'sort_order' => (int) $club->media()->max('sort_order') + 1,
            ]);
            $item->load(['event:id,title,slug,starts_at']);
        }

        $fresh = $club->fresh();

        return ApiResponse::success([
            'id' => $item?->id,
            'kind' => $data['kind'],
            'path' => $path,
            'url' => MediaUrl::make($path),
            'alt' => $item?->alt,
            'event_id' => $item?->event_id,
            'event' => $item?->event ? [
                'id' => $item->event->id,
                'title' => $item->event->title,
                'slug' => $item->event->slug,
                'starts_at' => optional($item->event->starts_at)?->toIso8601String(),
            ] : null,
            'taken_at' => optional($item?->taken_at)?->toIso8601String(),
            'created_at' => optional($item?->created_at)?->toIso8601String(),
            'club' => [
                'logo_url' => MediaUrl::make($fresh->logo_path),
                'cover_url' => MediaUrl::make($fresh->cover_path),
                'signature_url' => MediaUrl::make($fresh->signature_path),
            ],
        ], 'Media uploaded.');
    }

    public function update(Request $request, Club $club, ClubMedia $mediaItem): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::MediaUpload->value)) {
            return $denied;
        }

        abort_unless($mediaItem->club_id === $club->id, 404);

        if ($mediaItem->kind !== 'gallery') {
            return ApiResponse::error('Only gallery photos can be updated here.', 422);
        }

        $data = $request->validate([
            'alt' => ['sometimes', 'nullable', 'string', 'max:160'],
            'event_id' => ['sometimes', 'nullable', 'integer'],
            'taken_at' => ['sometimes', 'nullable', 'date'],
        ]);

        if (array_key_exists('event_id', $data)) {
            if ($data['event_id'] === null) {
                $mediaItem->event_id = null;
            } else {
                $event = Event::query()
                    ->where('club_id', $club->id)
                    ->whereKey($data['event_id'])
                    ->first();
                if (! $event) {
                    return ApiResponse::error('Event not found for this club.', 422);
                }
                $mediaItem->event_id = $event->id;
                if (! array_key_exists('taken_at', $data) && blank($mediaItem->taken_at) && $event->starts_at) {
                    $mediaItem->taken_at = $event->starts_at;
                }
            }
        }

        if (array_key_exists('alt', $data)) {
            $mediaItem->alt = $data['alt'];
        }
        if (array_key_exists('taken_at', $data)) {
            $mediaItem->taken_at = $data['taken_at'];
        }

        $mediaItem->save();
        $mediaItem->load(['event:id,title,slug,starts_at']);

        return ApiResponse::success($this->serialize($mediaItem), 'Photo updated.');
    }

    public function destroySignature(Request $request, Club $club, MediaService $media): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::MediaUpload->value)) {
            return $denied;
        }

        if (filled($club->signature_path)) {
            $media->delete($club->signature_path);
            $club->update([
                'signature_path' => null,
                'signature_mode' => null,
                'signature_style' => null,
            ]);
        }

        return ApiResponse::success([
            'signature_url' => null,
        ], 'Signature removed.');
    }

    public function destroy(Request $request, Club $club, ClubMedia $mediaItem, MediaService $media): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::MediaUpload->value)) {
            return $denied;
        }

        abort_unless($mediaItem->club_id === $club->id, 404);

        $inUse = Event::query()
            ->where('club_id', $club->id)
            ->where('cover_path', $mediaItem->path)
            ->exists();

        if ($inUse) {
            return ApiResponse::error('This cover is in use by an event. Change that event cover first.', 422);
        }

        $media->delete($mediaItem->path);
        $mediaItem->delete();

        return ApiResponse::success(null, 'Photo removed.');
    }

    /** @return array<string, mixed> */
    private function serialize(ClubMedia $m): array
    {
        return [
            'id' => $m->id,
            'kind' => $m->kind,
            'url' => MediaUrl::make($m->path),
            'alt' => $m->alt,
            'sort_order' => $m->sort_order,
            'event_id' => $m->event_id,
            'event' => $m->relationLoaded('event') && $m->event ? [
                'id' => $m->event->id,
                'title' => $m->event->title,
                'slug' => $m->event->slug,
                'starts_at' => optional($m->event->starts_at)?->toIso8601String(),
            ] : null,
            'taken_at' => optional($m->taken_at)?->toIso8601String(),
            'created_at' => optional($m->created_at)?->toIso8601String(),
        ];
    }
}
