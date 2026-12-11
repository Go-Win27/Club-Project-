<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // Stale check-ins on cancelled/rejected tickets inflated platform counts.
        DB::table('registrations')
            ->whereNotNull('checked_in_at')
            ->where('status', '!=', 'confirmed')
            ->update([
                'checked_in_at' => null,
                'checked_in_by' => null,
            ]);
    }

    public function down(): void
    {
        // Irreversible data cleanup.
    }
};
