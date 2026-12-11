<?php

namespace App\Services;

use App\Enums\Permission;
use App\Models\Club;
use App\Models\ClubDocument;
use App\Models\DocumentFolder;
use App\Models\User;
use Illuminate\Contracts\Filesystem\Filesystem;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Spatie\Permission\PermissionRegistrar;
use Throwable;

/**
 * Rules for the club document vault.
 *
 * Access model:
 * - any active club member can view member-visible files and upload;
 * - uploaders can always see, edit, trash and restore their own files;
 * - documents.manage (owners/admins by default) can do everything, including
 *   admin-only files, folders, and permanent deletion.
 */
class ClubDocumentService
{
    public function disk(): Filesystem
    {
        return Storage::disk((string) config('documents.disk', 'documents'));
    }

    public function canManage(User $user, Club $club): bool
    {
        app(PermissionRegistrar::class)->setPermissionsTeamId($club->id);

        return $user->checkPermissionTo(Permission::DocumentsManage->value);
    }

    public function canView(User $user, ClubDocument $document, bool $manage): bool
    {
        return $manage
            || $document->visibility === ClubDocument::VISIBILITY_MEMBERS
            || (int) $document->uploaded_by === (int) $user->id;
    }

    public function canEdit(User $user, ClubDocument $document, bool $manage): bool
    {
        return $manage || (int) $document->uploaded_by === (int) $user->id;
    }

    /**
     * Live (non-trashed) documents this user may see.
     *
     * @return Builder<ClubDocument>
     */
    public function visibleQuery(Club $club, User $user, bool $manage): Builder
    {
        return ClubDocument::query()
            ->where('club_id', $club->id)
            ->when(! $manage, fn (Builder $q) => $q->where(function (Builder $inner) use ($user) {
                $inner->where('visibility', ClubDocument::VISIBILITY_MEMBERS)
                    ->orWhere('uploaded_by', $user->id);
            }));
    }

    /**
     * Trashed documents this user may see (managers: all; members: their own).
     *
     * @return Builder<ClubDocument>
     */
    public function trashQuery(Club $club, User $user, bool $manage): Builder
    {
        return ClubDocument::onlyTrashed()
            ->where('club_id', $club->id)
            ->when(! $manage, fn (Builder $q) => $q->where('uploaded_by', $user->id));
    }

    /**
     * Create the starter folders once per club (deleting them later is respected).
     */
    public function ensureDefaultFolders(Club $club, ?User $user = null): void
    {
        if ($club->documents_initialized_at) {
            return;
        }

        DB::transaction(function () use ($club, $user) {
            $fresh = Club::query()->lockForUpdate()->find($club->id);
            if (! $fresh || $fresh->documents_initialized_at) {
                return;
            }

            foreach (array_values((array) config('documents.default_folders', [])) as $i => $name) {
                DocumentFolder::query()->firstOrCreate(
                    ['club_id' => $club->id, 'name' => $name],
                    ['sort_order' => $i, 'created_by' => $user?->id],
                );
            }

            $fresh->forceFill(['documents_initialized_at' => now()])->save();
        });

        $club->refresh();
    }

    public function usedBytes(Club $club): int
    {
        return (int) ClubDocument::withTrashed()->where('club_id', $club->id)->sum('size_bytes');
    }

    public function quotaBytes(): int
    {
        return max(1, (int) config('documents.club_quota_mb', 1024)) * 1024 * 1024;
    }

    /**
     * Largest upload the server will actually accept: our own limit, capped by PHP ini.
     */
    public function maxUploadBytes(): int
    {
        $limits = [max(1, (int) config('documents.max_file_mb', 20)) * 1024 * 1024];

        foreach (['upload_max_filesize', 'post_max_size'] as $key) {
            $bytes = $this->iniBytes((string) ini_get($key));
            if ($bytes > 0) {
                $limits[] = $bytes;
            }
        }

        return min($limits);
    }

    /**
     * @param  array<string, mixed>  $meta
     */
    public function store(Club $club, User $user, UploadedFile $file, array $meta): ClubDocument
    {
        $extension = $this->extensionFor($file);
        $directory = 'clubs/'.$club->id.'/'.now()->format('Y/m');
        $filename = Str::uuid()->toString().'.'.$extension;

        $path = $this->disk()->putFileAs($directory, $file, $filename);
        if (! is_string($path) || $path === '') {
            throw new \RuntimeException('Could not save the file.');
        }

        $original = trim((string) $file->getClientOriginalName()) ?: 'document.'.$extension;
        $title = trim((string) ($meta['title'] ?? ''));
        if ($title === '') {
            $title = trim(pathinfo($original, PATHINFO_FILENAME)) ?: 'Untitled document';
        }

        try {
            return ClubDocument::create([
                'club_id' => $club->id,
                'folder_id' => $meta['folder_id'] ?? null,
                'event_id' => $meta['event_id'] ?? null,
                'title' => Str::limit($title, 160, ''),
                'description' => $meta['description'] ?? null,
                'original_name' => Str::limit($original, 255, ''),
                'path' => $path,
                'mime' => Str::limit((string) ($file->getMimeType() ?: 'application/octet-stream'), 160, ''),
                'extension' => $extension,
                'size_bytes' => (int) $file->getSize(),
                'page_count' => $meta['page_count'] ?? null,
                'academic_year' => $meta['academic_year'] ?? null,
                'document_date' => $meta['document_date'] ?? null,
                'tags' => $this->normalizeTags($meta['tags'] ?? []),
                'visibility' => $meta['visibility'] ?? ClubDocument::VISIBILITY_MEMBERS,
                'uploaded_by' => $user->id,
            ]);
        } catch (Throwable $e) {
            // Never leave an orphan file behind when the row could not be written.
            $this->disk()->delete($path);
            throw $e;
        }
    }

    public function trash(ClubDocument $document, User $user): void
    {
        $document->forceFill(['deleted_by' => $user->id])->save();
        $document->delete();
    }

    public function restore(ClubDocument $document): void
    {
        $document->restore();
        $document->forceFill(['deleted_by' => null])->save();
    }

    /** Permanently remove the file and its row. */
    public function purge(ClubDocument $document): void
    {
        if ($document->path) {
            try {
                $this->disk()->delete($document->path);
            } catch (Throwable $e) {
                report($e);
            }
        }

        $document->forceDelete();
    }

    public function purgeExpiredTrash(): int
    {
        $days = max(1, (int) config('documents.trash_days', 30));
        $count = 0;

        ClubDocument::onlyTrashed()
            ->where('deleted_at', '<', now()->subDays($days))
            ->orderBy('id')
            ->chunkById(100, function ($documents) use (&$count) {
                foreach ($documents as $document) {
                    $this->purge($document);
                    $count++;
                }
            });

        return $count;
    }

    /**
     * @return list<string>
     */
    public function normalizeTags(mixed $tags): array
    {
        if (is_string($tags)) {
            $tags = explode(',', $tags);
        }
        if (! is_array($tags)) {
            return [];
        }

        $clean = [];
        foreach ($tags as $tag) {
            $tag = Str::lower(trim(preg_replace('/\s+/', ' ', (string) $tag) ?? ''));
            $tag = ltrim($tag, '#');
            if ($tag !== '' && mb_strlen($tag) <= 30) {
                $clean[$tag] = true;
            }
        }

        return array_slice(array_keys($clean), 0, 10);
    }

    private function extensionFor(UploadedFile $file): string
    {
        $allowed = (array) config('documents.allowed_extensions', []);
        $client = Str::lower((string) $file->getClientOriginalExtension());
        $guessed = Str::lower((string) $file->guessExtension());

        // Prefer the content-sniffed extension; fall back to the client one when the
        // guesser is vague (e.g. csv sniffed as txt) but still on the allow-list.
        foreach ([$guessed, $client] as $candidate) {
            if ($candidate !== '' && in_array($candidate, $allowed, true)) {
                return $candidate === 'jpeg' ? 'jpg' : $candidate;
            }
        }

        return 'bin';
    }

    private function iniBytes(string $value): int
    {
        $value = trim($value);
        if ($value === '' || $value === '-1' || $value === '0') {
            return 0;
        }

        $unit = strtolower(substr($value, -1));
        $number = (float) $value;

        return (int) match ($unit) {
            'g' => $number * 1024 * 1024 * 1024,
            'm' => $number * 1024 * 1024,
            'k' => $number * 1024,
            default => $number,
        };
    }
}
