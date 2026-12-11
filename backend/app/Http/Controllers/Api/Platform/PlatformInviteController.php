<?php

namespace App\Http\Controllers\Api\Platform;

use App\Http\Controllers\Controller;
use App\Models\InviteLink;
use App\Support\ApiResponse;
use App\Support\FrontendUrl;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PlatformInviteController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = InviteLink::query()
            ->where('type', 'platform_club_onboarding')
            ->latest('id');

        if ($request->boolean('active_only')) {
            $query->where('is_active', true);
        }

        $items = $query->limit(100)->get()->map(fn (InviteLink $invite) => $this->serialize($invite));

        return ApiResponse::success(['items' => $items]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'label' => ['nullable', 'string', 'max:255'],
            'code' => ['nullable', 'string', 'max:64', 'alpha_dash', 'unique:invite_links,code'],
            'max_uses' => ['nullable', 'integer', 'min:1', 'max:10000'],
            'expires_at' => ['nullable', 'date', 'after:now'],
        ]);

        $invite = InviteLink::create([
            'label' => $data['label'] ?? 'Platform onboarding',
            'code' => $data['code'] ?? null,
            'type' => 'platform_club_onboarding',
            'max_uses' => $data['max_uses'] ?? null,
            'is_active' => true,
            'expires_at' => $data['expires_at'] ?? null,
            'meta' => ['source' => 'super_admin'],
        ]);

        return ApiResponse::success($this->serialize($invite), 'Invite created.', 201);
    }

    public function deactivate(InviteLink $invite): JsonResponse
    {
        if ($invite->type !== 'platform_club_onboarding') {
            return ApiResponse::error('Only platform onboarding invites can be managed here.', 422);
        }

        $invite->update(['is_active' => false]);

        return ApiResponse::success($this->serialize($invite->fresh()), 'Invite deactivated.');
    }

    private function serialize(InviteLink $invite): array
    {
        return [
            'id' => $invite->id,
            'code' => $invite->code,
            'label' => $invite->label,
            'type' => $invite->type,
            'max_uses' => $invite->max_uses,
            'uses_count' => $invite->uses_count,
            'is_active' => (bool) $invite->is_active,
            'is_valid' => $invite->isValid(),
            'expires_at' => $invite->expires_at?->toIso8601String(),
            'onboard_url' => FrontendUrl::make('onboard?invite='.urlencode($invite->code)),
            'created_at' => $invite->created_at?->toIso8601String(),
        ];
    }
}
