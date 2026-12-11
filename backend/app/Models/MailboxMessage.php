<?php

namespace App\Models;

use App\Support\InboundEmailHtml;
use Illuminate\Database\Eloquent\Model;

class MailboxMessage extends Model
{
    protected $fillable = [
        'mailbox',
        'folder',
        'direction',
        'uid',
        'message_id',
        'in_reply_to',
        'references_header',
        'from_email',
        'from_name',
        'to_emails',
        'cc_emails',
        'subject',
        'body_text',
        'body_html',
        'is_read',
        'is_replied',
        'thread_key',
        'sent_at',
    ];

    protected function casts(): array
    {
        return [
            'to_emails' => 'array',
            'cc_emails' => 'array',
            'is_read' => 'boolean',
            'is_replied' => 'boolean',
            'sent_at' => 'datetime',
        ];
    }

    public function toListArray(): array
    {
        return [
            'id' => $this->id,
            'mailbox' => $this->mailbox,
            'folder' => $this->folder,
            'direction' => $this->direction,
            'from_email' => $this->from_email,
            'from_name' => $this->from_name,
            'to_emails' => $this->to_emails ?? [],
            'subject' => $this->subject,
            'preview' => mb_substr(trim(preg_replace('/\s+/', ' ', (string) (
                $this->body_text ?: InboundEmailHtml::toPlainText((string) $this->body_html)
            ))), 0, 140),
            'is_read' => $this->is_read,
            'is_replied' => $this->is_replied,
            'in_reply_to' => $this->in_reply_to,
            'sent_at' => $this->sent_at?->clone()->utc()->toIso8601String(),
            'created_at' => $this->created_at?->clone()->utc()->toIso8601String(),
        ];
    }

    public function toDetailArray(): array
    {
        return array_merge($this->toListArray(), [
            'message_id' => $this->message_id,
            'cc_emails' => $this->cc_emails ?? [],
            'body_text' => $this->body_text ?: InboundEmailHtml::toPlainText((string) $this->body_html),
            'body_html' => InboundEmailHtml::forReader((string) $this->body_html),
            'thread_key' => $this->thread_key,
        ]);
    }

    public function replyDraft(array $mailboxConfig): array
    {
        $subject = (string) ($this->subject ?? '');
        if ($subject !== '' && ! preg_match('/^re:/i', $subject)) {
            $subject = 'Re: '.$subject;
        }

        // Quote only this message's own words — never re-quote prior `>` history.
        $quoted = InboundEmailHtml::forReplyQuote(
            $this->body_text !== null ? (string) $this->body_text : null,
            $this->body_html !== null ? (string) $this->body_html : null,
        );
        $mailTz = (string) config('campus.mail_timezone', 'Asia/Kolkata');
        $when = $this->sent_at
            ? $this->sent_at->clone()->timezone($mailTz)->format('D, M j, Y \a\t g:i A')
            : '';
        $who = trim(($this->from_name ? $this->from_name.' ' : '').'<'.$this->from_email.'>');
        $quoteHeader = "On {$when}, {$who} wrote:";
        $quotedLines = $quoted === ''
            ? '> '
            : collect(preg_split("/\r\n|\n|\r/", $quoted) ?: [])
                ->map(fn ($line) => '> '.$line)
                ->implode("\n");

        return [
            'mailbox' => $this->mailbox,
            'to' => [$this->from_email],
            'subject' => $subject,
            'body' => "\n\n{$quoteHeader}\n{$quotedLines}",
            'in_reply_to' => $this->message_id,
            'references' => trim(implode(' ', array_filter([
                $this->references_header,
                $this->message_id,
            ]))),
            'from_address' => $mailboxConfig['address'] ?? null,
            'from_name' => $mailboxConfig['name'] ?? null,
        ];
    }
}
