<?php

namespace App\Mail;

use App\Models\Letter;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Support\Facades\Storage;

/** Shared PDF attachment helper for permission-letter emails. */
final class LetterPdfAttachment
{
    /**
     * @return array<int, Attachment>
     */
    public static function for(Letter $letter): array
    {
        $path = $letter->pdf_path;
        if (! $path || ! Storage::disk('public')->exists($path)) {
            return [];
        }

        $ref = 'SC-'.$letter->club_id.'-'.str_pad((string) $letter->id, 4, '0', STR_PAD_LEFT);
        $status = $letter->status === 'approved' ? 'approved' : ($letter->status === 'rejected' ? 'rejected' : 'request');

        return [
            Attachment::fromStorageDisk('public', $path)
                ->as("permission-letter-{$ref}-{$status}.pdf")
                ->withMime('application/pdf'),
        ];
    }
}
