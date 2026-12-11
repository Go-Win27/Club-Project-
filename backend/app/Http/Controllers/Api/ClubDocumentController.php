<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Api\Concerns\AuthorizesClubAccess;
use App\Http\Controllers\Controller;
use App\Models\Club;
use App\Models\ClubDocument;
use App\Models\DocumentFolder;
use App\Models\Event;
use App\Models\User;
use App\Services\ClubDocumentService;
use App\Support\ApiResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class ClubDocumentController extends Controller
{
    use AuthorizesClubAccess;

    private const PER_PAGE = 40;

    /** Content types that must never be stored or served, regardless of extension. */
    private const BLOCKED_MIMES = [
        'text/html',
        'application/xhtml+xml',
        'image/svg+xml',
        'text/javascript',
        'application/javascript',
        'application/x-javascript',
        'application/x-php',
        'text/x-php',
        'application/x-httpd-php',
        'application/x-msdownload',
        'application/x-dosexec',
        'application/x-executable',
        'application/x-sh',
        'text/x-shellscript',
    ];

    /** Only these open inline in the browser; everything else is a download. */
    private const INLINE_MIMES = [
        'application/pdf',
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/heic',
        'image/heif',
    ];

    public function __construct(private ClubDocumentService $documents) {}

    /**
     * List documents plus everything the vault screen needs in one round trip
     * (folders with counts, filters, usage, abilities).
     */
    public function index(Request $request, Club $club): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club)) {
            return $denied;
        }

        $data = $request->validate([
            'folder' => ['nullable', 'string', 'max:20'],
            'trash' => ['nullable', 'boolean'],
            'q' => ['nullable', 'string', 'max:120'],
            'year' => ['nullable', 'string', 'max:9'],
            'event_id' => ['nullable', 'integer'],
            'type' => ['nullable', 'in:pdf,image,office'],
            'tag' => ['nullable', 'string', 'max:30'],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);

        $user = $request->user();
        $manage = $this->documents->canManage($user, $club);
        $this->documents->ensureDefaultFolders($club, $user);

        $trash = (bool) ($data['trash'] ?? false);
        $query = $trash
            ? $this->documents->trashQuery($club, $user, $manage)
            : $this->documents->visibleQuery($club, $user, $manage);

        $folder = (string) ($data['folder'] ?? 'all');
        if (! $trash && $folder === 'unfiled') {
            $query->whereNull('folder_id');
        } elseif (! $trash && ctype_digit($folder)) {
            $query->where('folder_id', (int) $folder);
        }

        if (filled($data['q'] ?? null)) {
            $term = '%'.str_replace(['%', '_'], ['\%', '\_'], trim((string) $data['q'])).'%';
            $query->where(function (Builder $q) use ($term) {
                $q->where('title', 'like', $term)
                    ->orWhere('original_name', 'like', $term)
                    ->orWhere('description', 'like', $term)
                    ->orWhere('tags', 'like', $term);
            });
        }
        if (filled($data['year'] ?? null)) {
            $query->where('academic_year', $data['year']);
        }
        if (! empty($data['event_id'])) {
            $query->where('event_id', (int) $data['event_id']);
        }
        if (filled($data['tag'] ?? null)) {
            $query->where('tags', 'like', '%"'.str_replace(['%', '_', '"'], ['\%', '\_', ''], Str::lower((string) $data['tag'])).'"%');
        }
        match ($data['type'] ?? null) {
            'pdf' => $query->where('mime', 'application/pdf'),
            'image' => $query->where('mime', 'like', 'image/%'),
            'office' => $query->where('mime', '!=', 'application/pdf')->where('mime', 'not like', 'image/%'),
            default => null,
        };

        $page = $query
            ->with(['folder:id,name', 'event:id,title', 'uploader:id,name'])
            ->orderByDesc($trash ? 'deleted_at' : 'created_at')
            ->orderByDesc('id')
            ->paginate(self::PER_PAGE);

        $items = collect($page->items())
            ->map(fn (ClubDocument $doc) => $this->present($doc, $user, $manage))
            ->values();

        return ApiResponse::success($items, null, 200, [
            'pagination' => [
                'page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'total' => $page->total(),
            ],
            ...$this->vaultMeta($club, $request, $manage),
        ]);
    }

    public function store(Request $request, Club $club): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club)) {
            return $denied;
        }

        $user = $request->user();
        $maxBytes = $this->documents->maxUploadBytes();
        $maxKb = (int) floor($maxBytes / 1024);
        $maxMb = round($maxBytes / 1048576, 1);

        $data = $request->validate([
            'file' => [
                'required',
                'file',
                'max:'.$maxKb,
                'extensions:'.implode(',', (array) config('documents.allowed_extensions')),
            ],
            ...$this->metaRules($club, false),
        ], [
            'file.uploaded' => "The file could not be uploaded. Files must be under {$maxMb} MB.",
            'file.max' => "Files must be under {$maxMb} MB.",
            'file.extensions' => 'Upload a PDF, image (JPG, PNG, WebP, HEIC), Word, Excel, PowerPoint, TXT, or CSV file.',
        ]);

        $file = $data['file'];
        if (! $file instanceof UploadedFile || ! $file->isValid()) {
            return ApiResponse::error("Upload failed. Files must be under {$maxMb} MB.", 422);
        }

        // Extension is allow-listed above; also reject files whose *content* is
        // active (HTML/SVG/script/executable) whatever they are named.
        if (in_array(Str::lower((string) $file->getMimeType()), self::BLOCKED_MIMES, true)) {
            return ApiResponse::error('This file type is not allowed.', 422, ['file' => ['This file type is not allowed.']], 'VALIDATION_ERROR');
        }

        $used = $this->documents->usedBytes($club);
        $quota = $this->documents->quotaBytes();
        if ($used + (int) $file->getSize() > $quota) {
            return ApiResponse::error(
                'Your club has used its document storage ('.round($quota / 1048576).' MB). Empty the trash or remove old files, then try again.',
                422,
                null,
                'STORAGE_FULL'
            );
        }

        try {
            $document = $this->documents->store($club, $user, $file, $data);
        } catch (Throwable $e) {
            report($e);

            return ApiResponse::error('Could not save the file. Please try again.', 500);
        }

        $manage = $this->documents->canManage($user, $club);
        $document->load(['folder:id,name', 'event:id,title', 'uploader:id,name']);

        return ApiResponse::success($this->present($document, $user, $manage), 'Document uploaded.', 201, [
            'usage' => $this->usage($club),
        ]);
    }

    public function update(Request $request, Club $club, int $document): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club)) {
            return $denied;
        }

        $user = $request->user();
        $manage = $this->documents->canManage($user, $club);
        $doc = $this->find($club, $document);
        if (! $doc || ! $this->documents->canView($user, $doc, $manage)) {
            return ApiResponse::error('Document not found.', 404, null, 'NOT_FOUND');
        }
        if (! $this->documents->canEdit($user, $doc, $manage)) {
            return ApiResponse::error('Only the uploader or a document manager can edit this file.', 403, null, 'PERMISSION_DENIED');
        }

        $data = $request->validate($this->metaRules($club, true));
        if (array_key_exists('tags', $data)) {
            $data['tags'] = $this->documents->normalizeTags($data['tags']);
        }
        if (array_key_exists('title', $data) && blank($data['title'])) {
            unset($data['title']);
        }

        $doc->update($data);
        $doc->load(['folder:id,name', 'event:id,title', 'uploader:id,name']);

        return ApiResponse::success($this->present($doc, $user, $manage), 'Document updated.');
    }

    /** Move to trash (restorable for config('documents.trash_days') days). */
    public function destroy(Request $request, Club $club, int $document): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club)) {
            return $denied;
        }

        $user = $request->user();
        $manage = $this->documents->canManage($user, $club);
        $doc = $this->find($club, $document);
        if (! $doc || ! $this->documents->canView($user, $doc, $manage)) {
            return ApiResponse::error('Document not found.', 404, null, 'NOT_FOUND');
        }
        if (! $this->documents->canEdit($user, $doc, $manage)) {
            return ApiResponse::error('Only the uploader or a document manager can delete this file.', 403, null, 'PERMISSION_DENIED');
        }

        $this->documents->trash($doc, $user);

        return ApiResponse::success(null, 'Moved to trash.');
    }

    public function restore(Request $request, Club $club, int $document): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club)) {
            return $denied;
        }

        $user = $request->user();
        $manage = $this->documents->canManage($user, $club);
        $doc = $this->documents->trashQuery($club, $user, $manage)->whereKey($document)->first();
        if (! $doc) {
            return ApiResponse::error('Document not found in trash.', 404, null, 'NOT_FOUND');
        }

        $this->documents->restore($doc);
        $doc->load(['folder:id,name', 'event:id,title', 'uploader:id,name']);

        return ApiResponse::success($this->present($doc, $user, $manage), 'Document restored.');
    }

    /** Permanently delete a trashed document (managers only). */
    public function purge(Request $request, Club $club, int $document): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::DocumentsManage->value)) {
            return $denied;
        }

        $doc = ClubDocument::onlyTrashed()->where('club_id', $club->id)->whereKey($document)->first();
        if (! $doc) {
            return ApiResponse::error('Move the document to trash before deleting it permanently.', 404, null, 'NOT_FOUND');
        }

        $this->documents->purge($doc);

        return ApiResponse::success(null, 'Document permanently deleted.', 200, [
            'usage' => $this->usage($club),
        ]);
    }

    /**
     * Short-lived signed links so browsers (incl. mobile Safari) can open files
     * natively without Bearer headers. Paths are relative to /api/v1.
     */
    public function link(Request $request, Club $club, int $document): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club)) {
            return $denied;
        }

        $user = $request->user();
        $manage = $this->documents->canManage($user, $club);
        $doc = ClubDocument::withTrashed()->where('club_id', $club->id)->whereKey($document)->first();

        $allowed = $doc && ($doc->trashed()
            ? ($manage || (int) $doc->uploaded_by === (int) $user->id)
            : $this->documents->canView($user, $doc, $manage));

        if (! $allowed) {
            return ApiResponse::error('Document not found.', 404, null, 'NOT_FOUND');
        }

        $expires = now()->addMinutes(max(1, (int) config('documents.link_minutes', 10)));

        return ApiResponse::success([
            'view_path' => $this->signedPath($doc, $expires, false),
            'download_path' => $this->signedPath($doc, $expires, true),
            'expires_at' => $expires->toIso8601String(),
        ]);
    }

    /** Signed-URL target: streams the private file. */
    public function file(Request $request, int $document): Response
    {
        $doc = ClubDocument::withTrashed()->find($document);
        if (! $doc || ! $doc->path || ! $this->documents->disk()->exists($doc->path)) {
            return ApiResponse::error('File not found.', 404, null, 'NOT_FOUND');
        }

        $name = $this->downloadName($doc);
        $mime = Str::lower((string) $doc->mime);
        $inline = ! $request->boolean('download') && in_array($mime, self::INLINE_MIMES, true);

        $headers = [
            // Never let the browser render anything but known-safe types from the API origin.
            'Content-Type' => $inline ? $mime : 'application/octet-stream',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store, max-age=0',
            'Referrer-Policy' => 'no-referrer',
        ];

        $disposition = $inline ? 'inline' : 'attachment';

        return $this->documents->disk()->response($doc->path, $name, $headers, $disposition);
    }

    // ── helpers ──────────────────────────────────────────────────────────

    private function find(Club $club, int $id): ?ClubDocument
    {
        return ClubDocument::query()->where('club_id', $club->id)->whereKey($id)->first();
    }

    /**
     * @return array<string, mixed>
     */
    private function metaRules(Club $club, bool $updating): array
    {
        $sometimes = $updating ? ['sometimes'] : [];

        return [
            'title' => [...$sometimes, 'nullable', 'string', 'max:160'],
            'description' => [...$sometimes, 'nullable', 'string', 'max:2000'],
            'folder_id' => [...$sometimes, 'nullable', 'integer', Rule::exists('document_folders', 'id')->where('club_id', $club->id)],
            'event_id' => [...$sometimes, 'nullable', 'integer', Rule::exists('events', 'id')->where('club_id', $club->id)],
            'academic_year' => [...$sometimes, 'nullable', 'string', 'regex:/^\d{4}-\d{2}$/'],
            'document_date' => [...$sometimes, 'nullable', 'date'],
            'tags' => [...$sometimes, 'nullable', 'array', 'max:10'],
            'tags.*' => ['string', 'max:30'],
            'visibility' => [...$sometimes, 'nullable', Rule::in([ClubDocument::VISIBILITY_MEMBERS, ClubDocument::VISIBILITY_ADMINS])],
            'page_count' => [...$sometimes, 'nullable', 'integer', 'min:1', 'max:2000'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function present(ClubDocument $doc, User $user, bool $manage): array
    {
        return [
            'id' => $doc->id,
            'title' => $doc->title,
            'description' => $doc->description,
            'original_name' => $doc->original_name,
            'mime' => $doc->mime,
            'extension' => $doc->extension,
            'kind' => $doc->kind(),
            'size_bytes' => $doc->size_bytes,
            'page_count' => $doc->page_count,
            'academic_year' => $doc->academic_year,
            'document_date' => optional($doc->document_date)?->toDateString(),
            'tags' => $doc->tags ?? [],
            'visibility' => $doc->visibility,
            'folder' => $doc->folder ? ['id' => $doc->folder->id, 'name' => $doc->folder->name] : null,
            'event' => $doc->event ? ['id' => $doc->event->id, 'title' => $doc->event->title] : null,
            'uploaded_by' => $doc->uploader ? ['id' => $doc->uploader->id, 'name' => $doc->uploader->name] : null,
            'created_at' => optional($doc->created_at)?->toIso8601String(),
            'deleted_at' => optional($doc->deleted_at)?->toIso8601String(),
            'purges_at' => $doc->deleted_at
                ? $doc->deleted_at->copy()->addDays((int) config('documents.trash_days', 30))->toIso8601String()
                : null,
            'can_edit' => $this->documents->canEdit($user, $doc, $manage),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function vaultMeta(Club $club, Request $request, bool $manage): array
    {
        $user = $request->user();
        $visible = $this->documents->visibleQuery($club, $user, $manage);

        $counts = (clone $visible)
            ->whereNotNull('folder_id')
            ->selectRaw('folder_id, COUNT(*) as aggregate')
            ->groupBy('folder_id')
            ->pluck('aggregate', 'folder_id');

        $folders = DocumentFolder::query()
            ->where('club_id', $club->id)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'name', 'sort_order'])
            ->map(fn (DocumentFolder $f) => [
                'id' => $f->id,
                'name' => $f->name,
                'count' => (int) ($counts[$f->id] ?? 0),
            ])
            ->values();

        $years = (clone $visible)
            ->whereNotNull('academic_year')
            ->distinct()
            ->orderByDesc('academic_year')
            ->pluck('academic_year')
            ->values();

        $tags = (clone $visible)
            ->whereNotNull('tags')
            ->pluck('tags')
            ->flatten()
            ->filter(fn ($t) => is_string($t) && $t !== '')
            ->countBy()
            ->sortDesc()
            ->keys()
            ->take(30)
            ->values();

        $events = Event::query()
            ->where('club_id', $club->id)
            ->orderByDesc('starts_at')
            ->limit(200)
            ->get(['id', 'title', 'starts_at'])
            ->map(fn (Event $e) => [
                'id' => $e->id,
                'title' => $e->title,
                'starts_at' => optional($e->starts_at)?->toIso8601String(),
            ])
            ->values();

        return [
            'folders' => $folders,
            'counts' => [
                'all' => (int) (clone $visible)->count(),
                'unfiled' => (int) (clone $visible)->whereNull('folder_id')->count(),
                'trash' => (int) $this->documents->trashQuery($club, $user, $manage)->count(),
            ],
            'years' => $years,
            'tags' => $tags,
            'events' => $events,
            'usage' => $this->usage($club),
            'limits' => [
                'max_upload_bytes' => $this->documents->maxUploadBytes(),
                'allowed_extensions' => array_values((array) config('documents.allowed_extensions')),
                'trash_days' => (int) config('documents.trash_days', 30),
            ],
            'abilities' => [
                'upload' => true,
                'manage' => $manage,
            ],
        ];
    }

    /**
     * @return array{used_bytes: int, quota_bytes: int}
     */
    private function usage(Club $club): array
    {
        return [
            'used_bytes' => $this->documents->usedBytes($club),
            'quota_bytes' => $this->documents->quotaBytes(),
        ];
    }

    private function signedPath(ClubDocument $doc, \DateTimeInterface $expires, bool $download): string
    {
        $params = ['document' => $doc->id];
        if ($download) {
            $params['download'] = 1;
        }

        // Relative signature: valid whether the browser hits Hostinger directly or via a proxy.
        $path = URL::temporarySignedRoute('documents.file', $expires, $params, false);

        return Str::startsWith($path, '/api/v1') ? Str::after($path, '/api/v1') : $path;
    }

    private function downloadName(ClubDocument $doc): string
    {
        $base = Str::slug(Str::limit((string) $doc->title, 80, '')) ?: 'document';

        return $base.'.'.($doc->extension ?: 'bin');
    }
}
