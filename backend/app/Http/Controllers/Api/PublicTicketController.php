<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\RegistrationResource;
use App\Models\Registration;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;

class PublicTicketController extends Controller
{
    public function show(string $code): JsonResponse
    {
        $registration = Registration::query()
            ->where('ticket_code', strtoupper($code))
            ->with(['event.club', 'ticketType', 'certificate'])
            ->first();

        if (! $registration) {
            return ApiResponse::error('Ticket not found.', 404, null, 'NOT_FOUND');
        }

        return ApiResponse::success((new RegistrationResource($registration))->resolve());
    }
}
