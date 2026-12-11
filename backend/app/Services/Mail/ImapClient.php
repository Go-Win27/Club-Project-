<?php

namespace App\Services\Mail;

use RuntimeException;

/**
 * Minimal IMAP client over SSL sockets (no php-imap extension required).
 */
class ImapClient
{
    /** @var resource|null */
    private $socket = null;

    private int $tag = 0;

    public function __construct(
        private readonly string $host,
        private readonly int $port,
        private readonly string $username,
        private readonly string $password,
    ) {}

    public function connect(): void
    {
        $remote = "ssl://{$this->host}:{$this->port}";
        $errno = 0;
        $errstr = '';
        $socket = @stream_socket_client(
            $remote,
            $errno,
            $errstr,
            25,
            STREAM_CLIENT_CONNECT,
            stream_context_create([
                'ssl' => [
                    'verify_peer' => true,
                    'verify_peer_name' => true,
                ],
            ])
        );

        if (! is_resource($socket)) {
            throw new RuntimeException("IMAP connect failed: {$errstr} ({$errno})");
        }

        stream_set_timeout($socket, 45);
        $this->socket = $socket;
        $this->readChunk(); // greeting
        $this->tagged('LOGIN '.$this->quote($this->username).' '.$this->quote($this->password));
    }

    public function disconnect(): void
    {
        if (! is_resource($this->socket)) {
            return;
        }

        try {
            $this->tagged('LOGOUT');
        } catch (\Throwable) {
            // ignore
        }

        fclose($this->socket);
        $this->socket = null;
    }

    /** @return list<int> */
    public function searchRecentUids(int $limit = 40): array
    {
        $this->tagged('SELECT INBOX');
        $raw = $this->tagged('UID SEARCH ALL');
        $uids = $this->parseSearchUids($raw);
        sort($uids);

        return array_slice($uids, -$limit);
    }

    /**
     * Incremental search: only UIDs strictly greater than $afterUid (cheap on large inboxes).
     *
     * @return list<int>
     */
    public function searchUidsAfter(int $afterUid, int $limit = 10): array
    {
        $this->tagged('SELECT INBOX');
        $start = max(1, $afterUid + 1);
        $raw = $this->tagged("UID SEARCH UID {$start}:*");
        $uids = array_values(array_filter(
            $this->parseSearchUids($raw),
            fn (int $uid) => $uid > $afterUid,
        ));
        sort($uids);

        // Oldest-first so threads land in order; cap batch size for light sync.
        return array_slice($uids, 0, max(1, $limit));
    }

    /** @return list<int> */
    private function parseSearchUids(string $raw): array
    {
        if (! preg_match('/^\* SEARCH(?: (.+))?$/im', $raw, $m)) {
            return [];
        }

        return array_values(array_filter(array_map('intval', preg_split('/\s+/', trim($m[1] ?? '')) ?: [])));
    }

    /**
     * @return array{uid:int, flags:string, headers:string, body:string}
     */
    public function fetchMessage(int $uid): array
    {
        $raw = $this->tagged("UID FETCH {$uid} (FLAGS BODY.PEEK[])");
        $flags = '';
        if (preg_match('/FLAGS \(([^)]*)\)/i', $raw, $m)) {
            $flags = $m[1];
        }

        $rfc822 = $this->extractLiteral($raw, 'BODY[]')
            ?? $this->extractLiteral($raw, 'BODY.PEEK[]')
            ?? '';

        $headers = '';
        $body = '';
        if ($rfc822 !== '') {
            $parts = preg_split("/\r?\n\r?\n/", $rfc822, 2);
            $headers = $parts[0] ?? '';
            $body = $parts[1] ?? '';
        }

        return [
            'uid' => $uid,
            'flags' => $flags,
            'headers' => $headers,
            'body' => $body,
        ];
    }

    private function extractLiteral(string $blob, string $section): ?string
    {
        $pattern = '/'.preg_quote($section, '/').'[^\{]*\{(\d+)\}\r?\n/i';
        if (! preg_match($pattern, $blob, $m, PREG_OFFSET_CAPTURE)) {
            return null;
        }
        $len = (int) $m[1][0];
        $start = $m[0][1] + strlen($m[0][0]);

        return substr($blob, $start, $len);
    }

    private function tagged(string $command): string
    {
        if (! is_resource($this->socket)) {
            throw new RuntimeException('IMAP not connected.');
        }

        $this->tag++;
        $tag = 'A'.$this->tag;
        fwrite($this->socket, "{$tag} {$command}\r\n");

        $buffer = '';
        while (true) {
            $chunk = $this->readChunk();
            $buffer .= $chunk;
            if (preg_match('/^'.preg_quote($tag, '/').' (OK|NO|BAD)/im', $buffer, $m)) {
                if (strtoupper($m[1]) !== 'OK') {
                    throw new RuntimeException('IMAP error: '.trim($buffer));
                }
                break;
            }
        }

        return $buffer;
    }

    private function readChunk(): string
    {
        if (! is_resource($this->socket)) {
            throw new RuntimeException('IMAP not connected.');
        }

        $line = fgets($this->socket);
        if ($line === false) {
            throw new RuntimeException('IMAP connection closed.');
        }

        $out = $line;
        if (preg_match('/\{(\d+)\}\r?\n$/', $line, $m)) {
            $n = (int) $m[1];
            $literal = '';
            while (strlen($literal) < $n) {
                $chunk = fread($this->socket, $n - strlen($literal));
                if ($chunk === false || $chunk === '') {
                    break;
                }
                $literal .= $chunk;
            }
            $out .= $literal;
            // Consume trailing CRLF after literal when present
            $peek = fread($this->socket, 2);
            if ($peek !== false && $peek !== "\r\n" && $peek !== "\n") {
                // put back is not possible easily; append if not CRLF
                if ($peek !== '') {
                    $out .= $peek;
                }
            } else {
                $out .= $peek ?: '';
            }
        }

        return $out;
    }

    private function quote(string $value): string
    {
        return '"'.str_replace(['\\', '"'], ['\\\\', '\\"'], $value).'"';
    }
}
