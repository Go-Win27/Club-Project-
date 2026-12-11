<?php

namespace App\Http\Controllers\Api\Platform;

use App\Http\Controllers\Controller;
use App\Mail\PlatformCustomMail;
use App\Models\SupportTicket;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;

class PlatformSupportTicketController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:255'],
            'subject' => ['required', 'string', 'max:200'],
            'body' => ['required', 'string', 'max:5000'],
            'website' => ['nullable', 'string', 'max:0'], // honeypot — must stay empty
        ]);

        unset($data['website']);

        $ticket = SupportTicket::create([
            ...$data,
            'status' => SupportTicket::STATUS_OPEN,
            'ip' => $request->ip(),
            'user_agent' => $request->userAgent() ? mb_substr($request->userAgent(), 0, 1000) : null,
        ]);

        return ApiResponse::success([
            'id' => $ticket->id,
            'status' => $ticket->status,
        ], 'Thanks — we received your support request.', 201);
    }

    public function index(Request $request): JsonResponse
    {
        $status = $request->query('status');

        $query = SupportTicket::query()->latest('id');

        if (is_string($status) && $status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        $items = $query->limit(100)->get()->map(fn (SupportTicket $row) => $row->toPublicArray());

        $counts = [
            'open' => SupportTicket::query()->where('status', SupportTicket::STATUS_OPEN)->count(),
            'replied' => SupportTicket::query()->where('status', SupportTicket::STATUS_REPLIED)->count(),
            'closed' => SupportTicket::query()->where('status', SupportTicket::STATUS_CLOSED)->count(),
        ];

        return ApiResponse::success([
            'items' => $items,
            'counts' => $counts,
        ]);
    }

    public function reply(Request $request, SupportTicket $ticket): JsonResponse
    {
        $data = $request->validate([
            'message' => ['required', 'string', 'max:5000'],
            'close' => ['sometimes', 'boolean'],
        ]);

        Mail::to($ticket->email)->send(new PlatformCustomMail(
            'Re: '.$ticket->subject,
            $data['message'],
        ));

        $ticket->update([
            'status' => ($data['close'] ?? false) ? SupportTicket::STATUS_CLOSED : SupportTicket::STATUS_REPLIED,
            'admin_notes' => trim(($ticket->admin_notes ? $ticket->admin_notes."\n\n" : '').$data['message']),
        ]);

        return ApiResponse::success($ticket->fresh()->toPublicArray(), 'Reply sent.');
    }

    public function close(SupportTicket $ticket): JsonResponse
    {
        $ticket->update(['status' => SupportTicket::STATUS_CLOSED]);

        return ApiResponse::success($ticket->fresh()->toPublicArray(), 'Ticket closed.');
    }
}
