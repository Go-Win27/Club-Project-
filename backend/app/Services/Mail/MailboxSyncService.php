<?php

namespace App\Services\Mail;

use App\Models\MailboxMessage;
use App\Support\InboundEmailHtml;
use Carbon\Carbon;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

class MailboxSyncService
{
    public function mailbox(string $id): ?array
    {
        $box = config("campus.mailboxes.{$id}");

        return is_array($box) ? $box : null;
    }

    /** @return list<array<string, mixed>> */
    public function listMailboxes(): array
    {
        $out = [];
        foreach (config('campus.mailboxes', []) as $box) {
            if (! is_array($box)) {
                continue;
            }
            $id = (string) ($box['id'] ?? '');
            $unread = MailboxMessage::query()
                ->where('mailbox', $id)
                ->where('direction', 'inbound')
                ->where('is_read', false)
                ->count();

            $out[] = [
                'id' => $id,
                'address' => $box['address'] ?? '',
                'name' => $box['name'] ?? '',
                'label' => $box['label'] ?? $id,
                'description' => $box['description'] ?? '',
                'can_send' => (bool) ($box['can_send'] ?? false),
                'can_receive' => (bool) ($box['can_receive'] ?? false),
                'unread_count' => $unread,
            ];
        }

        return $out;
    }

    /**
     * @return array{synced:int, mailbox:string}
     */
    public function sync(string $mailboxId, ?int $limit = null): array
    {
        $box = $this->mailbox($mailboxId);
        if (! $box || empty($box['can_receive'])) {
            throw new \InvalidArgumentException('This mailbox cannot receive mail.');
        }

        $password = (string) ($box['password'] ?? '');
        if ($password === '') {
            throw new \RuntimeException('Mailbox password is not configured (MAIL_PASSWORD).');
        }

        $imapCfg = config('campus.imap');
        $limit = max(1, $limit ?? (int) ($imapCfg['sync_limit'] ?? 40));
        $client = new ImapClient(
            (string) $imapCfg['host'],
            (int) $imapCfg['port'],
            (string) $box['username'],
            $password,
        );

        $synced = 0;

        try {
            $client->connect();

            $maxUid = (int) MailboxMessage::query()
                ->where('mailbox', $mailboxId)
                ->where('folder', 'INBOX')
                ->whereNotNull('uid')
                ->max('uid');

            // Incremental when we already have mail — avoids heavy UID SEARCH ALL on big inboxes.
            $uids = $maxUid > 0
                ? $client->searchUidsAfter($maxUid, $limit)
                : $client->searchRecentUids($limit);

            foreach ($uids as $uid) {
                $exists = MailboxMessage::query()
                    ->where('mailbox', $mailboxId)
                    ->where('folder', 'INBOX')
                    ->where('uid', $uid)
                    ->exists();

                if ($exists) {
                    continue;
                }

                try {
                    $raw = $client->fetchMessage($uid);
                    $parsed = $this->parseRaw($raw['headers'], $raw['body']);
                    $seen = str_contains(strtoupper($raw['flags']), '\\SEEN');

                    MailboxMessage::create([
                        'mailbox' => $mailboxId,
                        'folder' => 'INBOX',
                        'direction' => 'inbound',
                        'uid' => $uid,
                        'message_id' => $parsed['message_id'],
                        'in_reply_to' => $parsed['in_reply_to'],
                        'references_header' => $parsed['references'],
                        'from_email' => $parsed['from_email'],
                        'from_name' => $parsed['from_name'],
                        'to_emails' => $parsed['to_emails'],
                        'cc_emails' => $parsed['cc_emails'],
                        'subject' => $parsed['subject'],
                        'body_text' => $parsed['body_text'],
                        'body_html' => $parsed['body_html'],
                        'is_read' => $seen,
                        'is_replied' => false,
                        'thread_key' => $this->resolveThreadKey(
                            $mailboxId,
                            $parsed['message_id'],
                            $parsed['in_reply_to'],
                            $parsed['references'],
                            $parsed['subject'],
                        ),
                        'sent_at' => $parsed['date'],
                    ]);
                    $synced++;
                } catch (Throwable $e) {
                    Log::warning('Mailbox sync message failed', [
                        'mailbox' => $mailboxId,
                        'uid' => $uid,
                        'error' => $e->getMessage(),
                    ]);
                }
            }

            if ($synced > 0) {
                $this->healThreadKeys($mailboxId);
            }
        } finally {
            $client->disconnect();
        }

        return ['synced' => $synced, 'mailbox' => $mailboxId];
    }

    /**
     * Background-friendly: sync one receivable mailbox with a small UID batch.
     * Rotates through mailboxes so cron load stays low.
     *
     * @return array{synced:int, mailbox:?string, skipped:bool}
     */
    public function syncNextLight(): array
    {
        if (! config('campus.imap.background_sync', true)) {
            return ['synced' => 0, 'mailbox' => null, 'skipped' => true];
        }

        $ids = [];
        foreach (config('campus.mailboxes', []) as $box) {
            if (! is_array($box) || empty($box['can_receive'])) {
                continue;
            }
            $id = (string) ($box['id'] ?? '');
            if ($id !== '') {
                $ids[] = $id;
            }
        }

        if ($ids === []) {
            return ['synced' => 0, 'mailbox' => null, 'skipped' => true];
        }

        $index = (int) cache()->get('campus.mailbox_sync_rotate', 0);
        $mailboxId = $ids[$index % count($ids)];
        cache()->put('campus.mailbox_sync_rotate', $index + 1, now()->addDays(2));

        $limit = max(1, (int) config('campus.imap.background_sync_limit', 8));
        $result = $this->sync($mailboxId, $limit);

        return [
            'synced' => (int) $result['synced'],
            'mailbox' => $mailboxId,
            'skipped' => false,
        ];
    }

    /**
     * Sync every receivable mailbox.
     *
     * @return array{synced:int, mailboxes:list<array{mailbox:string, synced:int, error:?string}>}
     */
    public function syncAll(): array
    {
        $results = [];
        $total = 0;
        $limit = max(1, (int) config('campus.imap.sync_limit', 40));

        foreach (config('campus.mailboxes', []) as $box) {
            if (! is_array($box) || empty($box['can_receive'])) {
                continue;
            }

            $id = (string) ($box['id'] ?? '');
            if ($id === '') {
                continue;
            }

            try {
                $result = $this->sync($id, $limit);
                $total += (int) $result['synced'];
                $results[] = [
                    'mailbox' => $id,
                    'synced' => (int) $result['synced'],
                    'error' => null,
                ];
            } catch (Throwable $e) {
                Log::warning('Mailbox sync-all failed', [
                    'mailbox' => $id,
                    'error' => $e->getMessage(),
                ]);
                $results[] = [
                    'mailbox' => $id,
                    'synced' => 0,
                    'error' => $e->getMessage(),
                ];
            }
        }

        return [
            'synced' => $total,
            'mailboxes' => $results,
        ];
    }

    /**
     * @return array{
     *   message_id:?string,
     *   in_reply_to:?string,
     *   references:?string,
     *   from_email:string,
     *   from_name:?string,
     *   to_emails:list<string>,
     *   cc_emails:list<string>,
     *   subject:?string,
     *   body_text:?string,
     *   body_html:?string,
     *   date:?Carbon
     * }
     */
    public function parseRaw(string $headers, string $body): array
    {
        $headers = str_replace(["\r\n", "\r"], "\n", $headers);
        $headers = preg_replace("/\n[ \t]+/", ' ', $headers) ?? $headers;

        $get = function (string $name) use ($headers): ?string {
            if (preg_match('/^'.preg_quote($name, '/').':\s*(.+)$/im', $headers, $m)) {
                return trim($m[1]);
            }

            return null;
        };

        $fromRaw = $get('From') ?? '';
        [$fromName, $fromEmail] = $this->parseAddress($fromRaw);

        $contentType = strtolower((string) ($get('Content-Type') ?? 'text/plain'));
        $isHtml = str_contains($contentType, 'text/html');
        $isMultipart = str_contains($contentType, 'multipart/');

        $bodyText = null;
        $bodyHtml = null;

        if ($isMultipart && preg_match('/boundary=("?)([^";\s]+)\1/i', $contentType, $bm)) {
            $parts = $this->splitMultipart($body, $bm[2]);
            $bodyText = $parts['text'] ?? null;
            $bodyHtml = $parts['html'] ?? null;
        } elseif ($isHtml) {
            $bodyHtml = $this->decodeBody($body, $get('Content-Transfer-Encoding'));
            $bodyText = InboundEmailHtml::toPlainText($bodyHtml);
        } else {
            $bodyText = $this->decodeBody($body, $get('Content-Transfer-Encoding'));
        }

        $date = null;
        if ($rawDate = $get('Date')) {
            $date = $this->parseMailDate($rawDate);
        }

        return [
            'message_id' => $this->normalizeMessageId($get('Message-ID') ?? $get('Message-Id')),
            'in_reply_to' => $this->normalizeMessageId($get('In-Reply-To')),
            'references' => $get('References'),
            'from_email' => $fromEmail ?: 'unknown@unknown',
            'from_name' => $fromName,
            'to_emails' => $this->parseAddressList($get('To') ?? ''),
            'cc_emails' => $this->parseAddressList($get('Cc') ?? ''),
            'subject' => $this->decodeMimeHeader($get('Subject') ?? '(no subject)'),
            'body_text' => $bodyText,
            'body_html' => $bodyHtml,
            'date' => $date,
        ];
    }

    /**
     * Normalize inbound Date headers to UTC so they match outbound `now()` (app UTC)
     * and render the same local time in the browser.
     */
    public function parseMailDate(string $rawDate): ?Carbon
    {
        $rawDate = trim($rawDate);
        if ($rawDate === '') {
            return null;
        }

        try {
            // RFC 2822 offsets (+0530) or named zones — trust the header.
            $hasOffset = (bool) preg_match('/(?:[+-]\d{4}|GMT|UT|UTC|[A-Z]{2,5})\s*$/i', $rawDate);
            if ($hasOffset) {
                return Carbon::parse($rawDate)->utc();
            }

            // Bare wall-clock times are usually the sender's local time; SkillCrunch ops are IST.
            $tz = (string) config('campus.mail_timezone', 'Asia/Kolkata');

            return Carbon::parse($rawDate, $tz)->utc();
        } catch (Throwable) {
            return null;
        }
    }

    /** @return array{text?:string, html?:string} */
    private function splitMultipart(string $body, string $boundary): array
    {
        $parts = preg_split('/--'.preg_quote($boundary, '/').'(?:--)?/', $body) ?: [];
        $out = [];

        foreach ($parts as $part) {
            $part = ltrim($part, "\r\n");
            if ($part === '' || $part === '--') {
                continue;
            }
            $split = preg_split("/\r?\n\r?\n/", $part, 2);
            if (! $split || count($split) < 2) {
                continue;
            }
            [$partHeaders, $partBody] = $split;
            $ctypeFull = '';
            $ctype = '';
            $cte = null;
            if (preg_match('/Content-Type:\s*([^\r\n]+)/i', $partHeaders, $m)) {
                $ctypeFull = strtolower(trim($m[1]));
                $ctype = strtolower(trim(explode(';', $ctypeFull)[0]));
            }
            if (preg_match('/Content-Transfer-Encoding:\s*([^\r\n]+)/i', $partHeaders, $m)) {
                $cte = trim($m[1]);
            }

            if (str_contains($ctype, 'multipart/') && preg_match('/boundary=("?)([^";\s]+)\1/i', $ctypeFull, $bm)) {
                $nested = $this->splitMultipart($partBody, $bm[2]);
                $out['text'] ??= $nested['text'] ?? null;
                $out['html'] ??= $nested['html'] ?? null;

                continue;
            }

            $decoded = $this->decodeBody($partBody, $cte);
            if (str_contains($ctype, 'text/plain') && ! isset($out['text'])) {
                $out['text'] = $decoded;
            }
            if (str_contains($ctype, 'text/html') && ! isset($out['html'])) {
                $out['html'] = $decoded;
            }
        }

        return array_filter($out, fn ($v) => $v !== null && $v !== '');
    }

    private function decodeBody(string $body, ?string $encoding): string
    {
        $encoding = strtolower(trim((string) $encoding));
        $body = rtrim($body, "\r\n");

        return match (true) {
            str_contains($encoding, 'base64') => (string) base64_decode(preg_replace('/\s+/', '', $body) ?? '', true),
            str_contains($encoding, 'quoted-printable') => quoted_printable_decode($body),
            default => $body,
        };
    }

    /** @return array{0:?string,1:string} */
    private function parseAddress(string $raw): array
    {
        $raw = $this->decodeMimeHeader($raw);
        if (preg_match('/^(?:"?([^"]*)"?\s*)?<\s*([^>]+)\s*>$/', trim($raw), $m)) {
            return [trim($m[1]) ?: null, strtolower(trim($m[2]))];
        }
        if (filter_var(trim($raw), FILTER_VALIDATE_EMAIL)) {
            return [null, strtolower(trim($raw))];
        }
        if (preg_match('/[\w.+-]+@[\w.-]+\.\w+/', $raw, $m)) {
            return [null, strtolower($m[0])];
        }

        return [null, strtolower(trim($raw))];
    }

    /** @return list<string> */
    private function parseAddressList(string $raw): array
    {
        if (trim($raw) === '') {
            return [];
        }
        $parts = preg_split('/,(?=(?:[^"]*"[^"]*")*[^"]*$)/', $raw) ?: [];
        $emails = [];
        foreach ($parts as $part) {
            [, $email] = $this->parseAddress($part);
            if ($email !== '' && $email !== 'unknown@unknown') {
                $emails[] = $email;
            }
        }

        return array_values(array_unique($emails));
    }

    private function decodeMimeHeader(?string $value): string
    {
        if ($value === null || $value === '') {
            return '';
        }
        if (function_exists('iconv_mime_decode')) {
            $decoded = @iconv_mime_decode($value, ICONV_MIME_DECODE_CONTINUE_ON_ERROR, 'UTF-8');
            if (is_string($decoded) && $decoded !== '') {
                return $decoded;
            }
        }

        return $value;
    }

    private function normalizeMessageId(?string $id): ?string
    {
        if ($id === null || trim($id) === '') {
            return null;
        }
        if (preg_match('/<[^>]+>/', $id, $m)) {
            return strtolower($m[0]);
        }

        return strtolower(trim($id));
    }

    /**
     * Resolve conversation id: prefer an existing parent thread, else oldest Reference / In-Reply-To / Message-ID.
     */
    public function resolveThreadKey(
        string $mailbox,
        ?string $messageId,
        ?string $inReplyTo,
        ?string $references,
        ?string $subject = null,
    ): string {
        $candidates = [];
        if ($inReplyTo) {
            $normalizedReplyTo = $this->normalizeMessageId($inReplyTo);
            if ($normalizedReplyTo) {
                $candidates[] = $normalizedReplyTo;
            }
        }
        foreach (preg_split('/\s+/', trim((string) $references)) ?: [] as $ref) {
            $normalized = $this->normalizeMessageId($ref);
            if ($normalized) {
                $candidates[] = $normalized;
            }
        }
        $candidates = array_values(array_unique(array_filter($candidates)));

        if ($candidates !== []) {
            $parent = MailboxMessage::query()
                ->where('mailbox', $mailbox)
                ->whereNotNull('thread_key')
                ->where(function ($query) use ($candidates) {
                    foreach ($candidates as $candidate) {
                        $bare = strtolower(trim((string) $candidate, '<>'));
                        if ($bare === '') {
                            continue;
                        }
                        $query->orWhereRaw('LOWER(message_id) = ?', ['<'.$bare.'>'])
                            ->orWhereRaw('LOWER(message_id) = ?', [$bare]);
                    }
                })
                ->orderBy('id')
                ->first();
            if ($parent?->thread_key) {
                return (string) $parent->thread_key;
            }

            $related = MailboxMessage::query()
                ->where('mailbox', $mailbox)
                ->where(function ($query) use ($candidates) {
                    foreach ($candidates as $candidate) {
                        $bare = strtolower(trim((string) $candidate, '<>'));
                        if ($bare === '') {
                            continue;
                        }
                        $wrapped = '<'.$bare.'>';
                        $query->orWhereRaw('LOWER(in_reply_to) = ?', [$wrapped])
                            ->orWhereRaw('LOWER(in_reply_to) = ?', [$bare])
                            ->orWhereRaw('LOWER(message_id) = ?', [$wrapped])
                            ->orWhereRaw('LOWER(message_id) = ?', [$bare]);
                    }
                })
                ->whereNotNull('thread_key')
                ->orderBy('id')
                ->first();
            if ($related?->thread_key) {
                return (string) $related->thread_key;
            }
        }

        // Subject fallback for Re: replies missing headers (common in some clients).
        $normalizedSubject = $this->normalizeSubject($subject);
        if ($normalizedSubject !== '' && preg_match('/^\s*(re|fwd|fw)\s*:/i', (string) $subject)) {
            $bySubject = MailboxMessage::query()
                ->where('mailbox', $mailbox)
                ->whereNotNull('thread_key')
                ->where(function ($query) use ($normalizedSubject) {
                    $query->where('subject', $normalizedSubject)
                        ->orWhere('subject', 'like', 'Re: '.$normalizedSubject)
                        ->orWhere('subject', 'like', 'RE: '.$normalizedSubject)
                        ->orWhere('subject', 'like', 're: '.$normalizedSubject);
                })
                ->orderBy('id')
                ->first();
            if ($bySubject?->thread_key) {
                return (string) $bySubject->thread_key;
            }
        }

        $refs = array_values(array_filter(array_map(
            fn ($ref) => $this->normalizeMessageId($ref),
            preg_split('/\s+/', trim((string) $references)) ?: [],
        )));
        $root = $refs[0]
            ?? $this->normalizeMessageId($inReplyTo)
            ?? $this->normalizeMessageId($messageId)
            ?? Str::uuid()->toString();

        return substr(hash('sha256', (string) $root), 0, 32);
    }

    public function normalizeSubject(?string $subject): string
    {
        $subject = trim((string) $subject);
        if ($subject === '') {
            return '';
        }

        $previous = null;
        while ($previous !== $subject) {
            $previous = $subject;
            $subject = trim((string) preg_replace('/^(re|fwd|fw)\s*:\s*/i', '', $subject));
        }

        return $subject;
    }

    /**
     * Walk In-Reply-To links and collapse related messages onto one thread_key.
     */
    public function healThreadKeys(string $mailbox): void
    {
        $this->healLegacyInboundTimestamps($mailbox);

        $messages = MailboxMessage::query()
            ->where('mailbox', $mailbox)
            ->orderBy('id')
            ->get(['id', 'message_id', 'in_reply_to', 'references_header', 'subject', 'thread_key']);

        if ($messages->isEmpty()) {
            return;
        }

        $byMessageId = [];
        foreach ($messages as $row) {
            if ($row->message_id) {
                $byMessageId[strtolower((string) $row->message_id)] = $row;
            }
        }

        $changed = false;
        foreach ($messages as $row) {
            $parentKey = null;
            $replyTo = $this->normalizeMessageId($row->in_reply_to);
            if ($replyTo && isset($byMessageId[$replyTo]) && $byMessageId[$replyTo]->thread_key) {
                $parentKey = (string) $byMessageId[$replyTo]->thread_key;
            }

            if (! $parentKey) {
                foreach (preg_split('/\s+/', trim((string) $row->references_header)) ?: [] as $ref) {
                    $normalized = $this->normalizeMessageId($ref);
                    if ($normalized && isset($byMessageId[$normalized]) && $byMessageId[$normalized]->thread_key) {
                        $parentKey = (string) $byMessageId[$normalized]->thread_key;
                        break;
                    }
                }
            }

            if ($parentKey && $row->thread_key !== $parentKey) {
                MailboxMessage::query()->where('id', $row->id)->update(['thread_key' => $parentKey]);
                $row->thread_key = $parentKey;
                $changed = true;
            }
        }

        // Second pass: attach Re:/Fwd: messages to an earlier thread with the same subject core.
        $all = MailboxMessage::query()
            ->where('mailbox', $mailbox)
            ->orderBy('id')
            ->get(['id', 'subject', 'thread_key', 'in_reply_to']);

        $subjectRoots = [];
        foreach ($all as $row) {
            $norm = $this->normalizeSubject($row->subject);
            if ($norm === '' || ! $row->thread_key) {
                continue;
            }

            $isReplySubject = (bool) preg_match('/^\s*(re|fwd|fw)\s*:/i', (string) $row->subject);
            if (! isset($subjectRoots[$norm])) {
                $subjectRoots[$norm] = (string) $row->thread_key;

                continue;
            }

            if (($isReplySubject || filled($row->in_reply_to)) && $row->thread_key !== $subjectRoots[$norm]) {
                MailboxMessage::query()
                    ->where('mailbox', $mailbox)
                    ->where('thread_key', $row->thread_key)
                    ->update(['thread_key' => $subjectRoots[$norm]]);
            }
        }
    }

    /**
     * Same as healThreadKeys, but at most once per mailbox within the TTL.
     * Safe for the Super Admin email soft-refresh polling path.
     */
    public function healThreadKeysThrottled(string $mailbox, int $ttlSeconds = 300): void
    {
        $cacheKey = 'campus.mailbox_thread_healed.'.$mailbox;
        if (cache()->get($cacheKey)) {
            return;
        }

        try {
            $this->healThreadKeys($mailbox);
            cache()->put($cacheKey, true, now()->addSeconds(max(30, $ttlSeconds)));
        } catch (Throwable $e) {
            Log::warning('Mailbox thread heal failed', [
                'mailbox' => $mailbox,
                'error' => $e->getMessage(),
            ]);
        }
    }

    /**
     * One-time fix: older inbound Date headers without offsets were stored as UTC wall-clock
     * (e.g. 05:08 UTC → showed 10:38 IST). Re-interpret those morning-UTC stamps as IST.
     */
    private function healLegacyInboundTimestamps(string $mailbox): void
    {
        $cacheKey = 'campus.mailbox_inbound_ts_healed.'.$mailbox;
        if (cache()->get($cacheKey)) {
            return;
        }

        $tz = (string) config('campus.mail_timezone', 'Asia/Kolkata');
        $rows = MailboxMessage::query()
            ->where('mailbox', $mailbox)
            ->where('direction', 'inbound')
            ->whereNotNull('sent_at')
            ->get(['id', 'sent_at']);

        foreach ($rows as $row) {
            if (! $row->sent_at) {
                continue;
            }
            $utc = $row->sent_at->clone()->utc();
            // Correct IST mornings land as previous-day evening UTC (hour >= 18).
            // Naive IST-as-UTC mornings sit in hour 0–14 — shift those only.
            if ($utc->hour > 14) {
                continue;
            }
            $fixed = $utc->clone()->shiftTimezone($tz)->utc();
            if ($fixed->equalTo($utc)) {
                continue;
            }
            MailboxMessage::query()->where('id', $row->id)->update(['sent_at' => $fixed]);
        }

        cache()->put($cacheKey, true, now()->addYear());
    }
}
