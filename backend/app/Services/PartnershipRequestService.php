<?php

namespace App\Services;

use App\Mail\PartnershipInviteMail;
use App\Mail\PartnershipRequestOpsMail;
use App\Mail\PartnershipRequestReceivedMail;
use App\Mail\PartnershipRequestRejectedMail;
use App\Models\InviteLink;
use App\Models\PartnershipRequest;
use App\Support\TransactionalMail;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PartnershipRequestService
{
    public function submit(array $data, ?string $ip = null, ?string $userAgent = null): PartnershipRequest
    {
        $duplicate = PartnershipRequest::query()
            ->where('email', $data['email'])
            ->where('club_name', $data['club_name'])
            ->where('created_at', '>=', now()->subDay())
            ->whereIn('status', [
                PartnershipRequest::STATUS_PENDING,
                PartnershipRequest::STATUS_INVITE_SENT,
            ])
            ->latest('id')
            ->first();

        if ($duplicate) {
            return $duplicate;
        }

        $request = PartnershipRequest::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'phone' => $data['phone'],
            'club_name' => $data['club_name'],
            'college_name' => $data['college_name'],
            'social_url' => $data['social_url'] ?? null,
            'status' => PartnershipRequest::STATUS_PENDING,
            'ip' => $ip,
            'user_agent' => $userAgent ? mb_substr($userAgent, 0, 1000) : null,
        ]);

        TransactionalMail::send(config('campus.partnership_inbox'), new PartnershipRequestOpsMail($request), 'partnership');
        TransactionalMail::send($request->email, new PartnershipRequestReceivedMail($request), 'partnership');

        return $request;
    }

    public function sendInvite(PartnershipRequest $request): PartnershipRequest
    {
        if (! in_array($request->status, [
            PartnershipRequest::STATUS_PENDING,
            PartnershipRequest::STATUS_INVITE_SENT,
        ], true)) {
            throw ValidationException::withMessages([
                'status' => ['Only pending requests can receive an invite.'],
            ]);
        }

        return DB::transaction(function () use ($request) {
            if ($request->invite_link_id) {
                InviteLink::query()->where('id', $request->invite_link_id)->update(['is_active' => false]);
            }

            $invite = InviteLink::create([
                'label' => 'Partnership: '.$request->club_name,
                'type' => 'platform_club_onboarding',
                'max_uses' => 1,
                'is_active' => true,
                'expires_at' => now()->addDays(14),
                'meta' => [
                    'partnership_request_id' => $request->id,
                    'source' => 'partnership',
                ],
            ]);

            $request->update([
                'status' => PartnershipRequest::STATUS_INVITE_SENT,
                'invite_link_id' => $invite->id,
            ]);

            // Send immediately so ops know SMTP accepted the invite before the API returns.
            TransactionalMail::send($request->email, new PartnershipInviteMail($request->fresh(), $invite->code), 'partnership');

            return $request->fresh(['inviteLink']);
        });
    }

    public function reject(PartnershipRequest $request, ?string $notes = null): PartnershipRequest
    {
        if ($request->status === PartnershipRequest::STATUS_ONBOARDED) {
            throw ValidationException::withMessages([
                'status' => ['Onboarded clubs cannot be rejected.'],
            ]);
        }

        $request->update([
            'status' => PartnershipRequest::STATUS_REJECTED,
            'notes' => $notes ?? $request->notes,
        ]);

        TransactionalMail::send($request->email, new PartnershipRequestRejectedMail($request->fresh()), 'partnership');

        return $request->fresh();
    }

    public function markOnboardedFromInvite(InviteLink $invite): void
    {
        $requestId = data_get($invite->meta, 'partnership_request_id');

        $query = PartnershipRequest::query()
            ->whereIn('status', [
                PartnershipRequest::STATUS_PENDING,
                PartnershipRequest::STATUS_INVITE_SENT,
            ]);

        if ($requestId) {
            $query->where(function ($q) use ($requestId, $invite) {
                $q->where('id', $requestId)->orWhere('invite_link_id', $invite->id);
            });
        } else {
            $query->where('invite_link_id', $invite->id);
        }

        $query->update(['status' => PartnershipRequest::STATUS_ONBOARDED]);
    }
}
