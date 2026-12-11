<?php

namespace App\Http\Controllers\Api\Platform;

use App\Http\Controllers\Controller;
use App\Models\Club;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PlatformClubController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));
        $status = $request->query('status');

        $query = Club::query()
            ->withCount([
                'memberships as members_count' => fn ($builder) => $builder->where('membership_status', 'active'),
                'events as events_count',
            ])
            ->latest('id');

        if ($q !== '') {
            $query->where(function ($builder) use ($q) {
                $builder->where('name', 'like', "%{$q}%")
                    ->orWhere('slug', 'like', "%{$q}%")
                    ->orWhere('college_name', 'like', "%{$q}%")
                    ->orWhere('contact_email', 'like', "%{$q}%");
            });
        }

        if (is_string($status) && $status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        $items = $query->limit(100)->get()->map(fn (Club $club) => [
            'id' => $club->id,
            'name' => $club->name,
            'slug' => $club->slug,
            'college_name' => $club->college_name,
            'contact_email' => $club->contact_email,
            'status' => $club->status,
            'is_public' => (bool) $club->is_public,
            'members_count' => (int) $club->members_count,
            'events_count' => (int) $club->events_count,
            'created_at' => $club->created_at?->toIso8601String(),
        ]);

        return ApiResponse::success(['items' => $items]);
    }

    public function update(Request $request, Club $club): JsonResponse
    {
        $data = $request->validate([
            'status' => ['sometimes', 'string', 'in:active,inactive,suspended'],
            'is_public' => ['sometimes', 'boolean'],
        ]);

        $club->update($data);

        return ApiResponse::success([
            'id' => $club->id,
            'name' => $club->name,
            'slug' => $club->slug,
            'status' => $club->status,
            'is_public' => (bool) $club->is_public,
        ], 'Club updated.');
    }
}
