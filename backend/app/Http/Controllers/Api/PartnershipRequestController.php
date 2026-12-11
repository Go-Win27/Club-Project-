<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Partnership\StorePartnershipRequest;
use App\Models\PartnershipRequest;
use App\Services\PartnershipRequestService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PartnershipRequestController extends Controller
{
    public function store(StorePartnershipRequest $request, PartnershipRequestService $service): JsonResponse
    {
        $row = $service->submit(
            $request->safe()->except('website'),
            $request->ip(),
            $request->userAgent(),
        );

        return ApiResponse::success([
            'id' => $row->id,
            'status' => $row->status,
        ], 'Thanks — we received your partnership request.');
    }

    public function index(Request $request): JsonResponse
    {
        $status = $request->query('status');

        $query = PartnershipRequest::query()->with('inviteLink:id,code,max_uses,uses_count,expires_at,is_active')->latest('id');

        if (is_string($status) && $status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        $items = $query->limit(100)->get()->map(fn (PartnershipRequest $row) => array_merge(
            $row->toPublicArray(),
            [
                'invite_code' => $row->inviteLink?->code,
            ],
        ));

        $counts = [
            'pending' => PartnershipRequest::query()->where('status', PartnershipRequest::STATUS_PENDING)->count(),
            'invite_sent' => PartnershipRequest::query()->where('status', PartnershipRequest::STATUS_INVITE_SENT)->count(),
            'onboarded' => PartnershipRequest::query()->where('status', PartnershipRequest::STATUS_ONBOARDED)->count(),
            'rejected' => PartnershipRequest::query()->where('status', PartnershipRequest::STATUS_REJECTED)->count(),
        ];

        return ApiResponse::success([
            'items' => $items,
            'counts' => $counts,
        ]);
    }

    public function invite(PartnershipRequest $partnershipRequest, PartnershipRequestService $service): JsonResponse
    {
        $row = $service->sendInvite($partnershipRequest);

        return ApiResponse::success([
            ...$row->toPublicArray(),
            'invite_code' => $row->inviteLink?->code,
        ], 'Invite sent to the club contact.');
    }

    public function reject(Request $request, PartnershipRequest $partnershipRequest, PartnershipRequestService $service): JsonResponse
    {
        $data = $request->validate([
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $row = $service->reject($partnershipRequest, $data['notes'] ?? null);

        return ApiResponse::success($row->toPublicArray(), 'Request rejected.');
    }
}
