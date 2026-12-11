<?php

namespace App\Http\Controllers\Api\Platform;

use App\Http\Controllers\Api\MonitorController;
use App\Http\Controllers\Controller;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class PlatformSystemController extends Controller
{
    public function show(Request $request, MonitorController $monitor): JsonResponse
    {
        return $monitor($request);
    }

    public function failedJobs(): JsonResponse
    {
        if (! Schema::hasTable('failed_jobs')) {
            return ApiResponse::success(['items' => []]);
        }

        $items = DB::table('failed_jobs')
            ->orderByDesc('id')
            ->limit(50)
            ->get()
            ->map(fn ($row) => [
                'id' => $row->id,
                'uuid' => $row->uuid ?? null,
                'queue' => $row->queue ?? null,
                'failed_at' => $row->failed_at ?? null,
                'exception' => isset($row->exception) ? mb_substr((string) $row->exception, 0, 400) : null,
            ]);

        return ApiResponse::success(['items' => $items]);
    }

    public function retryJob(string $id): JsonResponse
    {
        if (! Schema::hasTable('failed_jobs')) {
            return ApiResponse::error('Failed jobs table missing.', 422);
        }

        $exit = Artisan::call('queue:retry', ['id' => [$id]]);

        if ($exit !== 0) {
            return ApiResponse::error('Could not retry job.', 422, ['output' => Artisan::output()]);
        }

        return ApiResponse::success(null, 'Job queued for retry.');
    }

    public function retryAllFailed(): JsonResponse
    {
        if (! Schema::hasTable('failed_jobs')) {
            return ApiResponse::error('Failed jobs table missing.', 422);
        }

        Artisan::call('queue:retry', ['id' => ['all']]);

        return ApiResponse::success(null, 'All failed jobs queued for retry.');
    }
}
