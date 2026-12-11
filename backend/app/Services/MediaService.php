<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

class MediaService
{
    public function storeImage(UploadedFile $file, string $folder): string
    {
        return $this->storeFile($file, $folder);
    }

    public function storeFile(UploadedFile $file, string $folder): string
    {
        if (! $file->isValid()) {
            throw new RuntimeException($file->getErrorMessage() ?: 'Invalid upload.');
        }

        $path = $file->store($folder, 'public');
        if (! is_string($path) || $path === '') {
            throw new RuntimeException('Storage write failed.');
        }

        return $path;
    }

    public function storeContents(string $path, string $contents): string
    {
        Storage::disk('public')->put($path, $contents);

        return $path;
    }

    public function delete(?string $path): void
    {
        if ($path) {
            Storage::disk('public')->delete($path);
        }
    }
}
