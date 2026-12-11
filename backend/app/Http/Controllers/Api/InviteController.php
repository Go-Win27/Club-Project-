<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\InviteLink;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InviteController extends Controller
{
    public function validateCode(Request $request): JsonResponse
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'max:64'],
        ]);

        $invite = InviteLink::query()
            ->with('club:id,name,slug,college_name')
            ->where('code', $data['code'])
            ->first();

        if (! $invite || ! $invite->isValid()) {
            return ApiResponse::error(
                'Invite link is invalid or expired.',
                422,
                ['code' => ['Invite link is invalid or expired.']],
                'INVITE_INVALID'
            );
        }

        return ApiResponse::success([
            'valid' => true,
            'code' => $invite->code,
            'label' => $invite->label,
            'type' => $invite->type,
            'role' => $invite->meta['role'] ?? $invite->meta['staff_role'] ?? null,
            'event_id' => $invite->meta['event_id'] ?? null,
            'club' => $invite->club ? [
                'id' => $invite->club->id,
                'name' => $invite->club->name,
                'slug' => $invite->club->slug,
                'college_name' => $invite->club->college_name,
            ] : null,
        ], 'Invite is valid.');
    }
}
