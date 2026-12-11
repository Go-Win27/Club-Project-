<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class ClubDocument extends Model
{
    use SoftDeletes;

    public const VISIBILITY_MEMBERS = 'members';

    public const VISIBILITY_ADMINS = 'admins';

    protected $fillable = [
        'club_id',
        'folder_id',
        'event_id',
        'title',
        'description',
        'original_name',
        'path',
        'mime',
        'extension',
        'size_bytes',
        'page_count',
        'academic_year',
        'document_date',
        'tags',
        'visibility',
        'uploaded_by',
        'deleted_by',
    ];

    protected $hidden = [
        'path',
    ];

    protected function casts(): array
    {
        return [
            'tags' => 'array',
            'document_date' => 'date',
            'size_bytes' => 'integer',
            'page_count' => 'integer',
        ];
    }

    public function club(): BelongsTo
    {
        return $this->belongsTo(Club::class);
    }

    public function folder(): BelongsTo
    {
        return $this->belongsTo(DocumentFolder::class, 'folder_id');
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    /** pdf | image | office | other — drives icons and the type filter. */
    public function kind(): string
    {
        $mime = strtolower((string) $this->mime);
        $ext = strtolower((string) $this->extension);

        if ($mime === 'application/pdf' || $ext === 'pdf') {
            return 'pdf';
        }
        if (str_starts_with($mime, 'image/') || in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'], true)) {
            return 'image';
        }
        if (in_array($ext, ['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'csv'], true)) {
            return 'office';
        }

        return 'other';
    }
}
