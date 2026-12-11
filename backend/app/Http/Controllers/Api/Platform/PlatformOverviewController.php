<?php

namespace App\Http\Controllers\Api\Platform;

use App\Http\Controllers\Controller;
use App\Models\PartnershipRequest;
use App\Models\SupportTicket;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class PlatformOverviewController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $partnerships = PartnershipRequest::query()
            ->selectRaw('status, COUNT(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');

        $support = SupportTicket::query()
            ->selectRaw('status, COUNT(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');

        return ApiResponse::success([
            'partnerships' => [
                'pending' => (int) ($partnerships[PartnershipRequest::STATUS_PENDING] ?? 0),
                'invite_sent' => (int) ($partnerships[PartnershipRequest::STATUS_INVITE_SENT] ?? 0),
                'onboarded' => (int) ($partnerships[PartnershipRequest::STATUS_ONBOARDED] ?? 0),
                'rejected' => (int) ($partnerships[PartnershipRequest::STATUS_REJECTED] ?? 0),
            ],
            'support' => [
                'open' => (int) ($support[SupportTicket::STATUS_OPEN] ?? 0),
                'replied' => (int) ($support[SupportTicket::STATUS_REPLIED] ?? 0),
                'closed' => (int) ($support[SupportTicket::STATUS_CLOSED] ?? 0),
            ],
        ]);
    }
}
