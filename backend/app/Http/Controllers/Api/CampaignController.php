<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Api\Concerns\AuthorizesClubAccess;
use App\Http\Controllers\Controller;
use App\Models\Club;
use App\Models\EmailCampaign;
use App\Models\Event;
use App\Models\Template;
use App\Services\CampaignService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CampaignController extends Controller
{
    use AuthorizesClubAccess;

    public function index(Request $request, Club $club): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::EmailsSend->value)) {
            return $denied;
        }

        $query = $club->campaigns()->with('event:id,title')->latest();
        if ($eventId = $request->integer('event_id')) {
            $query->where('event_id', $eventId);
        }

        return ApiResponse::success($query->limit(50)->get());
    }

    public function store(Request $request, Club $club, CampaignService $campaigns): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::EmailsSend->value)) {
            return $denied;
        }

        $data = $request->validate([
            'event_id' => ['nullable', 'integer', 'exists:events,id'],
            'template_id' => ['nullable', 'integer', 'exists:templates,id'],
            'subject' => ['required_without:template_id', 'nullable', 'string', 'max:180'],
            'body_html' => ['required_without:template_id', 'nullable', 'string'],
            'audience' => ['required', 'in:event_registrants,custom_emails,club_members,selected_members'],
            'recipients' => ['nullable', 'array'],
            'recipient_user_ids' => ['nullable', 'array'],
            'recipient_user_ids.*' => ['integer', 'exists:users,id'],
            'send_on_publish' => ['sometimes', 'boolean'],
            'send' => ['sometimes', 'boolean'],
        ]);

        if (! empty($data['event_id'])) {
            $event = Event::query()->find($data['event_id']);
            if (! $event || $event->club_id !== $club->id) {
                return ApiResponse::error('Event does not belong to this club.', 422, null, 'VALIDATION_ERROR');
            }
        }

        $campaign = $campaigns->createDraft($club, $request->user(), $data);

        if ($request->boolean('send')) {
            $campaign = $campaigns->send($campaign);
        }

        return ApiResponse::success($campaign, $request->boolean('send') ? 'Campaign queued.' : 'Draft saved.', 201);
    }

    public function destroy(Request $request, Club $club, EmailCampaign $campaign): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::EmailsSend->value)) {
            return $denied;
        }
        abort_unless($campaign->club_id === $club->id, 404);

        if ($campaign->status !== 'draft') {
            return ApiResponse::error('Only draft campaigns can be removed.', 422, null, 'VALIDATION_ERROR');
        }

        $campaign->delete();

        return ApiResponse::success(null, 'Campaign removed.');
    }

    public function send(Request $request, Club $club, EmailCampaign $campaign, CampaignService $campaigns): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::EmailsSend->value)) {
            return $denied;
        }
        abort_unless($campaign->club_id === $club->id, 404);

        return ApiResponse::success($campaigns->send($campaign), 'Campaign queued.');
    }

    public function demo(Request $request, Club $club, CampaignService $campaigns): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::EmailsSend->value)) {
            return $denied;
        }

        $data = $request->validate([
            'to_email' => ['required', 'email', 'max:180'],
            'template_id' => ['nullable', 'integer', 'exists:templates,id'],
            'event_id' => ['nullable', 'integer', 'exists:events,id'],
            'subject' => ['nullable', 'string', 'max:180'],
            'body_html' => ['nullable', 'string'],
        ]);

        if (! empty($data['template_id'])) {
            $template = Template::query()->find($data['template_id']);
            if (! $template || $template->club_id !== $club->id || $template->type !== 'email') {
                return ApiResponse::error('Template does not belong to this club.', 422, null, 'VALIDATION_ERROR');
            }
        }

        if (! empty($data['event_id'])) {
            $event = Event::query()->find($data['event_id']);
            if (! $event || $event->club_id !== $club->id) {
                return ApiResponse::error('Event does not belong to this club.', 422, null, 'VALIDATION_ERROR');
            }
        }

        try {
            $campaign = $campaigns->sendDemo($club, $request->user(), $data);
        } catch (\Throwable $e) {
            return ApiResponse::error('Demo email failed to send: '.$e->getMessage(), 502, null, 'MAIL_ERROR');
        }

        return ApiResponse::success($campaign, 'Demo email sent to '.$data['to_email'].'.', 201);
    }
}
