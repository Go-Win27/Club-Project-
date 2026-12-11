<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Api\Concerns\AuthorizesClubAccess;
use App\Http\Controllers\Controller;
use App\Http\Requests\Club\UpdateClubRequest;
use App\Http\Resources\ClubResource;
use App\Models\Club;
use App\Services\AnalyticsService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ClubController extends Controller
{
    use AuthorizesClubAccess;

    public function index(Request $request): JsonResponse
    {
        $clubs = $request->user()
            ->clubs()
            ->wherePivot('membership_status', 'active')
            ->orderBy('name')
            ->get();

        return ApiResponse::success(ClubResource::collection($clubs)->resolve());
    }

    public function show(Request $request, Club $club): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::ClubsView->value)) {
            return $denied;
        }

        $club->load(['media.event:id,title,slug,starts_at']);
        $club->loadCount(['memberships' => fn ($q) => $q->where('membership_status', 'active')]);

        return ApiResponse::success((new ClubResource($club))->resolve());
    }

    public function update(UpdateClubRequest $request, Club $club): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::ClubsUpdate->value)) {
            return $denied;
        }

        $club->update($request->validated());

        return ApiResponse::success(
            (new ClubResource($club->fresh(['media.event:id,title,slug,starts_at'])))->resolve(),
            'Club updated successfully.'
        );
    }

    public function dashboard(Request $request, Club $club, AnalyticsService $analytics): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::WorkspaceAccess->value)) {
            return $denied;
        }

        $data = $analytics->dashboard($club);

        return ApiResponse::success([
            'club' => (new ClubResource($club->load(['media.event:id,title,slug,starts_at'])))->resolve(),
            ...$data,
            'roles' => $request->user()->getRoleNames()->values(),
            'permissions' => $request->user()->getAllPermissions()->pluck('name')->values(),
        ]);
    }
}
