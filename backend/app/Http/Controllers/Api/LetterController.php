<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Api\Concerns\AuthorizesClubAccess;
use App\Http\Controllers\Controller;
use App\Models\Club;
use App\Models\Letter;
use App\Services\LetterService;
use App\Support\ApiResponse;
use App\Support\MediaUrl;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LetterController extends Controller
{
    use AuthorizesClubAccess;

    public function index(Request $request, Club $club): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::LettersView->value)) {
            return $denied;
        }

        $rows = $club->letters()->with('event:id,title')->latest()->get()->map(fn (Letter $l) => $this->payload($l));

        return ApiResponse::success($rows);
    }

    public function store(Request $request, Club $club, LetterService $letters): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::LettersCreate->value)) {
            return $denied;
        }

        $data = $request->validate([
            'event_id' => ['nullable', 'integer'],
            'template_id' => ['nullable', 'integer'],
            'title' => ['nullable', 'string', 'max:180'],
            'body_html' => ['nullable', 'string'],
            'faculty_name' => ['required', 'string', 'max:120'],
            'faculty_email' => ['required', 'email'],
            'faculty_designation' => ['nullable', 'string', 'max:120'],
        ]);

        $letter = $letters->create($club, $request->user(), $data);

        return ApiResponse::success($this->payload($letter), 'Letter created.', 201);
    }

    public function update(Request $request, Club $club, Letter $letter, LetterService $letters): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::LettersCreate->value)) {
            return $denied;
        }
        abort_unless($letter->club_id === $club->id, 404);

        $data = $request->validate([
            'event_id' => ['nullable', 'integer'],
            'template_id' => ['nullable', 'integer'],
            'title' => ['nullable', 'string', 'max:180'],
            'body_html' => ['nullable', 'string'],
            'faculty_name' => ['sometimes', 'required', 'string', 'max:120'],
            'faculty_email' => ['sometimes', 'required', 'email'],
            'faculty_designation' => ['nullable', 'string', 'max:120'],
            'refresh_from_template' => ['sometimes', 'boolean'],
        ]);

        $letter = $letters->update($letter, $data);

        return ApiResponse::success($this->payload($letter), 'Letter updated.');
    }

    public function send(Request $request, Club $club, Letter $letter, LetterService $letters): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::LettersSend->value)) {
            return $denied;
        }
        abort_unless($letter->club_id === $club->id, 404);

        return ApiResponse::success($this->payload($letters->sendForApproval($letter)), 'Approval email sent.');
    }

    public function preview(string $token, LetterService $letters): JsonResponse
    {
        return ApiResponse::success($letters->preview($token));
    }

    public function decide(Request $request, string $token, LetterService $letters): JsonResponse
    {
        $data = $request->validate([
            'otp' => ['required', 'string', 'size:6'],
            'action' => ['required', 'in:approve,reject'],
        ]);

        $letter = $letters->decide(
            $token,
            $data['otp'],
            $data['action'],
            $request->ip(),
            substr((string) $request->userAgent(), 0, 255)
        );

        return ApiResponse::success(
            ['status' => $letter->status],
            $letter->status === 'approved' ? 'Approved.' : 'Rejected.'
        );
    }

    private function payload(Letter $l): array
    {
        $ref = 'SC/'.$l->club_id.'/'.str_pad((string) $l->id, 4, '0', STR_PAD_LEFT);

        return [
            'id' => $l->id,
            'title' => $l->title,
            'status' => $l->status,
            'faculty_name' => $l->faculty_name,
            'faculty_email' => $l->faculty_email,
            'faculty_designation' => $l->faculty_designation,
            'body_html' => $l->body_html,
            'pdf_url' => MediaUrl::make($l->pdf_path),
            'event_id' => $l->event_id,
            'event_title' => $l->event?->title,
            'template_id' => $l->template_id,
            'ref' => $ref,
            'created_at' => optional($l->created_at)?->toIso8601String(),
        ];
    }
}
