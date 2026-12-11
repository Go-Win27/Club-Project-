<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Api\Concerns\AuthorizesClubAccess;
use App\Http\Controllers\Controller;
use App\Models\Club;
use App\Models\DocumentFolder;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Unique;

/**
 * Folders are shared structure, so only document managers change them.
 * Deleting a folder never deletes files — they become "Unfiled".
 */
class DocumentFolderController extends Controller
{
    use AuthorizesClubAccess;

    public function store(Request $request, Club $club): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::DocumentsManage->value)) {
            return $denied;
        }

        $data = $request->validate([
            'name' => ['required', 'string', 'max:80', $this->uniqueName($club)],
        ], [
            'name.unique' => 'A folder with this name already exists.',
        ]);

        $folder = DocumentFolder::create([
            'club_id' => $club->id,
            'name' => trim($data['name']),
            'sort_order' => (int) DocumentFolder::query()->where('club_id', $club->id)->max('sort_order') + 1,
            'created_by' => $request->user()->id,
        ]);

        return ApiResponse::success($this->present($folder), 'Folder created.', 201);
    }

    public function update(Request $request, Club $club, DocumentFolder $folder): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::DocumentsManage->value)) {
            return $denied;
        }
        if ((int) $folder->club_id !== (int) $club->id) {
            return ApiResponse::error('Folder not found.', 404, null, 'NOT_FOUND');
        }

        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:80', $this->uniqueName($club)->ignore($folder->id)],
            'sort_order' => ['sometimes', 'integer', 'min:0', 'max:10000'],
        ], [
            'name.unique' => 'A folder with this name already exists.',
        ]);

        if (isset($data['name'])) {
            $data['name'] = trim($data['name']);
        }
        $folder->update($data);

        return ApiResponse::success($this->present($folder), 'Folder updated.');
    }

    public function destroy(Request $request, Club $club, DocumentFolder $folder): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::DocumentsManage->value)) {
            return $denied;
        }
        if ((int) $folder->club_id !== (int) $club->id) {
            return ApiResponse::error('Folder not found.', 404, null, 'NOT_FOUND');
        }

        // Keep files (including trashed ones) — just unfile them.
        $folder->documents()->withTrashed()->update(['folder_id' => null]);
        $folder->delete();

        return ApiResponse::success(null, 'Folder deleted. Its files moved to Unfiled.');
    }

    private function uniqueName(Club $club): Unique
    {
        return Rule::unique('document_folders', 'name')->where('club_id', $club->id);
    }

    /**
     * @return array{id: int, name: string, count: int}
     */
    private function present(DocumentFolder $folder): array
    {
        return [
            'id' => $folder->id,
            'name' => $folder->name,
            'count' => $folder->documents()->count(),
        ];
    }
}
