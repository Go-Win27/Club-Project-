<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ClubResource;
use App\Models\Club;
use App\Models\Registration;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class PublicClubController extends Controller
{
    /**
     * Public directory of onboarded clubs, ranked by activity so
     * communities with stronger members / events / registrations surface first.
     */
    public function index(Request $request): JsonResponse
    {
        $limit = min(max((int) $request->query('limit', 24), 1), 48);
        $cacheKey = "public.clubs.featured.{$limit}";

        $payload = Cache::remember($cacheKey, now()->addMinutes(15), function () use ($limit) {
            $clubs = Club::query()
                ->where('is_public', true)
                ->where('status', 'active')
                ->withCount([
                    'memberships as members_count' => fn ($q) => $q->where('membership_status', 'active'),
                    'events as events_count' => fn ($q) => $q->where('status', 'published'),
                ])
                ->addSelect([
                    'registrations_count' => Registration::query()
                        ->selectRaw('count(*)')
                        ->join('events', 'events.id', '=', 'registrations.event_id')
                        ->whereColumn('events.club_id', 'clubs.id')
                        ->whereNull('events.deleted_at')
                        ->whereNotIn('registrations.status', ['cancelled', 'rejected']),
                ])
                ->get()
                ->sortByDesc(function (Club $club) {
                    $members = (int) ($club->members_count ?? 0);
                    $events = (int) ($club->events_count ?? 0);
                    $registrations = (int) ($club->registrations_count ?? 0);
                    // Weighted popularity: events & members weigh more than raw signups.
                    $score = ($members * 3) + ($events * 5) + ($registrations * 1);
                    // Prefer clubs with a logo when scores tie.
                    $logoBonus = filled($club->logo_path) ? 0.5 : 0;

                    return $score + $logoBonus;
                })
                ->values()
                ->take($limit)
                ->values();

            // Align with ClubResource's members_count / events_count accessors.
            foreach ($clubs as $club) {
                $club->setAttribute('memberships_count', (int) ($club->members_count ?? 0));
            }

            return ClubResource::collection($clubs)->resolve();
        });

        return ApiResponse::success($payload, null, 200, [
            'limit' => $limit,
            'count' => count($payload),
        ]);
    }

    public function show(string $slug): JsonResponse
    {
        $club = Club::query()
            ->where('slug', $slug)
            ->where('is_public', true)
            ->where('status', 'active')
            ->with(['media' => fn ($q) => $q->where('kind', 'gallery')->with(['event:id,title,slug,starts_at'])])
            ->with(['memberships' => fn ($q) => $q
                ->where('membership_status', 'active')
                ->where('is_public', true)
                ->with('user')
                ->orderBy('display_order')
                ->orderBy('id')])
            ->with(['events' => fn ($q) => $q
                ->where('status', 'published')
                ->where('is_public', true)
                ->where(function ($events) {
                    $events->where('ends_at', '>=', now())
                        ->orWhere(function ($upcoming) {
                            $upcoming->whereNull('ends_at')->where('starts_at', '>=', now());
                        });
                })
                ->orderBy('starts_at')
                ->limit(12)])
            ->first();

        if (! $club) {
            return ApiResponse::error('Club not found.', 404, null, 'NOT_FOUND');
        }

        return ApiResponse::success((new ClubResource($club))->resolve());
    }
}
