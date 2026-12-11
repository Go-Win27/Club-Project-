<?php

namespace App\Http\Controllers\Api\Platform;

use App\Http\Controllers\Controller;
use App\Mail\PlatformCustomMail;
use App\Mail\PlatformMailboxMail;
use App\Models\EmailMessage;
use App\Models\MailboxMessage;
use App\Services\Mail\MailboxSyncService;
use App\Support\ApiResponse;
use App\Support\PlatformMailboxHtml;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Throwable;

class PlatformEmailController extends Controller
{
    public function __construct(private readonly MailboxSyncService $mailboxes) {}

    public function mailboxes(): JsonResponse
    {
        return ApiResponse::success(['items' => $this->mailboxes->listMailboxes()]);
    }

    public function sync(string $mailbox): JsonResponse
    {
        try {
            $result = $this->mailboxes->sync($mailbox);
        } catch (Throwable $e) {
            return ApiResponse::error($e->getMessage(), 422);
        }

        return ApiResponse::success($result, $result['synced'] > 0
            ? "Synced {$result['synced']} new message(s)."
            : 'Inbox is up to date.');
    }

    public function syncAll(): JsonResponse
    {
        try {
            $result = $this->mailboxes->syncAll();
        } catch (Throwable $e) {
            return ApiResponse::error($e->getMessage(), 422);
        }

        $failed = collect($result['mailboxes'])->filter(fn (array $row) => filled($row['error']))->count();
        $message = $result['synced'] > 0
            ? "Fetched {$result['synced']} new message(s) across all inboxes."
            : ($failed > 0 ? 'Fetch finished with some mailbox errors.' : 'All inboxes are up to date.');

        return ApiResponse::success($result, $message);
    }

    public function messages(Request $request, string $mailbox): JsonResponse
    {
        if (! $this->mailboxes->mailbox($mailbox)) {
            return ApiResponse::error('Unknown mailbox.', 404);
        }

        // At most once per 5 minutes — avoid write storms from the email UI soft-refresh.
        $this->mailboxes->healThreadKeysThrottled($mailbox);

        $folder = (string) $request->query('folder', 'all');
        $q = trim((string) $request->query('q', ''));

        $query = MailboxMessage::query()
            ->where('mailbox', $mailbox)
            ->when($folder !== 'all', function ($builder) use ($folder) {
                if (strcasecmp($folder, 'sent') === 0) {
                    $builder->where(function ($inner) {
                        $inner->where('folder', 'Sent')
                            ->orWhere('direction', 'outbound');
                    });

                    return;
                }

                $builder->where('folder', $folder);
            })
            ->orderBy('sent_at')
            ->orderBy('id');

        if ($q !== '') {
            $query->where(function ($builder) use ($q) {
                $builder->where('subject', 'like', "%{$q}%")
                    ->orWhere('from_email', 'like', "%{$q}%")
                    ->orWhere('from_name', 'like', "%{$q}%")
                    ->orWhere('body_text', 'like', "%{$q}%");
            });
        }

        $rows = $query->limit(400)->get();

        $threads = $rows
            ->groupBy(fn (MailboxMessage $row) => $row->thread_key ?: 'solo-'.$row->id)
            ->map(function ($group) {
                /** @var Collection<int, MailboxMessage> $group */
                $sorted = $group->sortBy([
                    ['id', 'asc'],
                ])->values();
                $latest = $sorted->last();
                $first = $sorted->first();
                $unread = $sorted->where('direction', 'inbound')->where('is_read', false)->count();
                $hasOutbound = $sorted->contains(fn (MailboxMessage $m) => $m->direction === 'outbound');
                $hasInbound = $sorted->contains(fn (MailboxMessage $m) => $m->direction === 'inbound');

                $people = [];
                foreach ($sorted as $msg) {
                    if ($msg->direction === 'outbound') {
                        // Show recipients — never label the mailbox as "me".
                        foreach ($msg->to_emails ?? [] as $email) {
                            $email = trim((string) $email);
                            if ($email === '') {
                                continue;
                            }
                            $people[strtolower($email)] = $email;
                        }
                    } else {
                        $email = trim((string) $msg->from_email);
                        if ($email === '') {
                            continue;
                        }
                        $label = trim((string) ($msg->from_name ?: $msg->from_email));
                        $people[strtolower($email)] = $label !== '' ? $label : $email;
                    }
                }

                $participantLabels = array_values($people);
                if (count($participantLabels) > 3) {
                    $participantLabels = array_slice($participantLabels, 0, 2);
                    $participantLabels[] = '+'.(count($people) - 2);
                }

                $latestOutbound = $sorted->reverse()->first(fn (MailboxMessage $m) => $m->direction === 'outbound');
                $primaryRecipient = $latestOutbound?->to_emails[0] ?? ($participantLabels[0] ?? null);
                $listTitle = (! $hasInbound && $hasOutbound)
                    ? (string) ($primaryRecipient ?: '—')
                    : (count($participantLabels) ? implode(', ', $participantLabels) : (string) ($latest->from_name ?: $latest->from_email));

                $subject = $this->mailboxes->normalizeSubject($first?->subject)
                    ?: $this->mailboxes->normalizeSubject($latest?->subject)
                    ?: '(no subject)';

                return [
                    'thread_key' => (string) ($latest->thread_key ?: 'solo-'.$latest->id),
                    'id' => $latest->id,
                    'mailbox' => $latest->mailbox,
                    'subject' => $subject,
                    'preview' => $latest->toListArray()['preview'] ?? '',
                    'participants' => $participantLabels,
                    'list_title' => $listTitle,
                    'from_email' => $latest->from_email,
                    'from_name' => $latest->from_name,
                    'to_emails' => $latest->to_emails ?? [],
                    'counterpart_email' => is_string($primaryRecipient) ? $primaryRecipient : $latest->from_email,
                    'direction' => $latest->direction,
                    'message_count' => $sorted->count(),
                    'unread_count' => $unread,
                    'is_read' => $unread === 0,
                    'is_replied' => $sorted->contains(fn (MailboxMessage $m) => $m->is_replied)
                        || ($hasInbound && $hasOutbound),
                    'has_outbound' => $hasOutbound,
                    'has_inbound' => $hasInbound,
                    'sent_at' => $latest->sent_at?->clone()->utc()->toIso8601String(),
                    'created_at' => $latest->created_at?->clone()->utc()->toIso8601String(),
                ];
            })
            ->sortByDesc(fn (array $thread) => $thread['sent_at'] ?? '')
            ->values()
            ->take(100)
            ->all();

        $counts = [
            'all' => MailboxMessage::query()->where('mailbox', $mailbox)->count(),
            'unread' => MailboxMessage::query()->where('mailbox', $mailbox)->where('direction', 'inbound')->where('is_read', false)->count(),
            'inbound' => MailboxMessage::query()->where('mailbox', $mailbox)->where('direction', 'inbound')->count(),
            'outbound' => MailboxMessage::query()->where('mailbox', $mailbox)->where('direction', 'outbound')->count(),
            'threads' => count($threads),
        ];

        return ApiResponse::success(['items' => $threads, 'counts' => $counts]);
    }

    public function showMessage(string $mailbox, MailboxMessage $message): JsonResponse
    {
        if ($message->mailbox !== $mailbox) {
            return ApiResponse::error('Message not found.', 404);
        }

        $threadQuery = MailboxMessage::query()
            ->where('mailbox', $mailbox)
            ->when(
                filled($message->thread_key),
                fn ($builder) => $builder->where('thread_key', $message->thread_key),
                fn ($builder) => $builder->where('id', $message->id),
            )
            ->orderBy('id');

        $threadMessages = $threadQuery->get();

        $unreadCleared = (int) MailboxMessage::query()
            ->whereIn('id', $threadMessages->pluck('id'))
            ->where('direction', 'inbound')
            ->where('is_read', false)
            ->count();

        if ($unreadCleared > 0) {
            MailboxMessage::query()
                ->whereIn('id', $threadMessages->pluck('id'))
                ->where('is_read', false)
                ->update(['is_read' => true]);
        }

        $threadMessages = $threadQuery->get();
        $box = $this->mailboxes->mailbox($mailbox) ?? [];

        $replyTarget = $threadMessages->reverse()->first(
            fn (MailboxMessage $row) => $row->direction === 'inbound'
        ) ?? $message;

        $mailboxUnread = (int) MailboxMessage::query()
            ->where('mailbox', $mailbox)
            ->where('direction', 'inbound')
            ->where('is_read', false)
            ->count();

        return ApiResponse::success([
            'message' => $message->fresh()->toDetailArray(),
            'thread' => $threadMessages->map(fn (MailboxMessage $row) => $row->toDetailArray())->values()->all(),
            'reply_draft' => $replyTarget->direction === 'inbound' ? $replyTarget->replyDraft($box) : null,
            'unread_cleared' => $unreadCleared,
            'mailbox_unread' => $mailboxUnread,
        ]);
    }

    public function reply(Request $request, string $mailbox, MailboxMessage $message): JsonResponse
    {
        if ($message->mailbox !== $mailbox) {
            return ApiResponse::error('Message not found.', 404);
        }

        $box = $this->mailboxes->mailbox($mailbox);
        if (! $box || empty($box['can_send'])) {
            return ApiResponse::error('This mailbox cannot send mail.', 422);
        }

        $data = $request->validate([
            'body' => ['required', 'string', 'max:20000'],
            'subject' => ['nullable', 'string', 'max:200'],
            'to' => ['nullable', 'array', 'min:1', 'max:10'],
            'to.*' => ['email', 'max:255'],
        ]);

        $target = $message;
        if ($message->direction !== 'inbound' && filled($message->thread_key)) {
            $inbound = MailboxMessage::query()
                ->where('mailbox', $mailbox)
                ->where('thread_key', $message->thread_key)
                ->where('direction', 'inbound')
                ->orderByDesc('sent_at')
                ->orderByDesc('id')
                ->first();
            if ($inbound) {
                $target = $inbound;
            }
        }

        $to = $data['to'] ?? [$target->from_email];
        $draft = $target->replyDraft($box);
        $subject = $data['subject'] ?? $draft['subject'];

        try {
            $messageId = $this->sendViaMailbox(
                $box,
                $to,
                $subject,
                $data['body'],
                $draft['in_reply_to'] ?? null,
                $draft['references'] ?? null,
            );
        } catch (Throwable $e) {
            return ApiResponse::error('Send failed: '.$e->getMessage(), 422);
        }

        $target->update(['is_replied' => true, 'is_read' => true]);
        if ($message->id !== $target->id) {
            $message->update(['is_read' => true]);
        }

        $this->storeOutbound(
            $mailbox,
            $box,
            $to,
            $subject,
            $data['body'],
            $draft['in_reply_to'] ?? null,
            $draft['references'] ?? null,
            null,
            null,
            $target->thread_key,
            $messageId,
        );

        return ApiResponse::success(null, 'Reply sent.');
    }

    public function compose(Request $request): JsonResponse
    {
        $data = $request->validate([
            'mailbox' => ['required', 'string', 'max:64'],
            'to' => ['required', 'array', 'min:1', 'max:20'],
            'to.*' => ['required', 'email', 'max:255'],
            'subject' => ['required', 'string', 'max:200'],
            'body' => ['required', 'string', 'max:20000'],
            'cta_label' => ['nullable', 'string', 'max:80'],
            'cta_url' => ['nullable', 'url', 'max:500'],
        ]);

        $box = $this->mailboxes->mailbox($data['mailbox']);
        if (! $box || empty($box['can_send'])) {
            return ApiResponse::error('Choose a mailbox that can send.', 422);
        }

        try {
            $messageId = $this->sendViaMailbox(
                $box,
                $data['to'],
                $data['subject'],
                $data['body'],
                null,
                null,
                $data['cta_label'] ?? null,
                $data['cta_url'] ?? null,
            );
        } catch (Throwable $e) {
            return ApiResponse::error('Send failed: '.$e->getMessage(), 422);
        }

        $this->storeOutbound(
            $data['mailbox'],
            $box,
            $data['to'],
            $data['subject'],
            $data['body'],
            null,
            null,
            $data['cta_label'] ?? null,
            $data['cta_url'] ?? null,
            null,
            $messageId,
        );

        foreach ($data['to'] as $email) {
            EmailMessage::create([
                'club_id' => null,
                'campaign_id' => null,
                'kind' => 'platform_mailbox',
                'to_email' => $email,
                'subject' => $data['subject'],
                'status' => 'sent',
                'sent_at' => now(),
            ]);
        }

        return ApiResponse::success(null, 'Email sent.');
    }

    public function recent(): JsonResponse
    {
        $items = EmailMessage::query()
            ->latest('id')
            ->limit(50)
            ->get()
            ->map(fn (EmailMessage $row) => [
                'id' => $row->id,
                'kind' => $row->kind,
                'to_email' => $row->to_email,
                'subject' => $row->subject,
                'status' => $row->status,
                'error' => $row->error,
                'sent_at' => $row->sent_at?->toIso8601String(),
                'created_at' => $row->created_at?->toIso8601String(),
            ]);

        return ApiResponse::success(['items' => $items]);
    }

    public function send(Request $request): JsonResponse
    {
        $data = $request->validate([
            'mailbox' => ['nullable', 'string', 'max:64'],
            'to' => ['required', 'array', 'min:1', 'max:20'],
            'to.*' => ['required', 'email', 'max:255'],
            'subject' => ['required', 'string', 'max:200'],
            'body' => ['required', 'string', 'max:10000'],
            'cta_label' => ['nullable', 'string', 'max:80'],
            'cta_url' => ['nullable', 'url', 'max:500'],
        ]);

        if (! empty($data['mailbox'])) {
            $request->merge([
                'mailbox' => $data['mailbox'],
                'to' => $data['to'],
                'subject' => $data['subject'],
                'body' => $data['body'],
                'cta_label' => $data['cta_label'] ?? null,
                'cta_url' => $data['cta_url'] ?? null,
            ]);

            return $this->compose($request);
        }

        $sent = [];
        $failed = [];

        foreach ($data['to'] as $email) {
            $message = EmailMessage::create([
                'club_id' => null,
                'campaign_id' => null,
                'kind' => 'platform_custom',
                'to_email' => $email,
                'subject' => $data['subject'],
                'status' => 'pending',
            ]);

            try {
                Mail::to($email)->send(new PlatformCustomMail(
                    $data['subject'],
                    $data['body'],
                    $data['cta_label'] ?? null,
                    $data['cta_url'] ?? null,
                ));

                $message->update([
                    'status' => 'sent',
                    'sent_at' => now(),
                    'error' => null,
                ]);
                $sent[] = $email;
            } catch (Throwable $e) {
                $message->update([
                    'status' => 'failed',
                    'error' => mb_substr($e->getMessage(), 0, 500),
                ]);
                $failed[] = ['email' => $email, 'error' => $e->getMessage()];
            }
        }

        $ok = count($failed) === 0;

        return ApiResponse::success(
            ['sent' => $sent, 'failed' => $failed],
            $ok ? 'Email sent.' : 'Some emails failed.',
        );
    }

    /**
     * @param  array<string, mixed>  $box
     * @param  list<string>  $to
     */
    private function sendViaMailbox(
        array $box,
        array $to,
        string $subject,
        string $body,
        ?string $inReplyTo = null,
        ?string $references = null,
        ?string $ctaLabel = null,
        ?string $ctaUrl = null,
    ): string {
        $mailer = (string) ($box['mailer'] ?? 'smtp');
        $mailable = new PlatformMailboxMail(
            $subject,
            $body,
            (string) $box['address'],
            (string) ($box['name'] ?? $box['address']),
            $to,
            $inReplyTo,
            $references,
            $ctaLabel,
            $ctaUrl,
        );

        Mail::mailer($mailer)->to($to)->send($mailable);

        return $mailable->storedMessageId();
    }

    /**
     * @param  array<string, mixed>  $box
     * @param  list<string>  $to
     */
    private function storeOutbound(
        string $mailbox,
        array $box,
        array $to,
        string $subject,
        string $body,
        ?string $inReplyTo = null,
        ?string $references = null,
        ?string $ctaLabel = null,
        ?string $ctaUrl = null,
        ?string $threadKey = null,
        ?string $messageId = null,
    ): void {
        $fromAddress = (string) ($box['address'] ?? '');
        $fromName = (string) ($box['name'] ?? '');
        $storedId = $messageId ?: '<'.Str::uuid()->toString().'@skillcrunch.in>';
        $storedId = Str::of($storedId)->lower()->start('<')->finish('>')->value();

        // Same HTML the recipient got — keeps Sent pane design in sync with the wire email.
        $bodyHtml = PlatformMailboxHtml::render(
            $body,
            $fromAddress,
            $subject,
            $ctaLabel,
            $ctaUrl,
        );

        MailboxMessage::create([
            'mailbox' => $mailbox,
            'folder' => 'Sent',
            'direction' => 'outbound',
            'uid' => null,
            'message_id' => $storedId,
            'in_reply_to' => $inReplyTo ? Str::of($inReplyTo)->lower()->start('<')->finish('>')->value() : null,
            'references_header' => $references,
            'from_email' => $fromAddress,
            'from_name' => $fromName,
            'to_emails' => $to,
            'cc_emails' => [],
            'subject' => $subject,
            'body_text' => $body,
            'body_html' => $bodyHtml,
            'is_read' => true,
            'is_replied' => filled($inReplyTo),
            'thread_key' => $threadKey ?: $this->mailboxes->resolveThreadKey(
                $mailbox,
                $storedId,
                $inReplyTo,
                $references,
                $subject,
            ),
            'sent_at' => now()->utc(),
        ]);
    }
}
