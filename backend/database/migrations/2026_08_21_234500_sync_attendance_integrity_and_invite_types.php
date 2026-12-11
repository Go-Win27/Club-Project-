<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Orphan attendance proofs left behind after reject/cancel / partial check-in clears.
        DB::table('attendances')
            ->whereIn('registration_id', function ($query) {
                $query->select('id')
                    ->from('registrations')
                    ->where(function ($inner) {
                        $inner->where('status', '!=', 'confirmed')
                            ->orWhereNull('checked_in_at');
                    });
            })
            ->delete();

        // Collapse accidental duplicate proofs before adding uniqueness.
        $duplicates = DB::table('attendances')
            ->select('registration_id', 'source', DB::raw('MIN(id) as keep_id'), DB::raw('COUNT(*) as total'))
            ->groupBy('registration_id', 'source')
            ->having('total', '>', 1)
            ->get();

        foreach ($duplicates as $dup) {
            DB::table('attendances')
                ->where('registration_id', $dup->registration_id)
                ->where('source', $dup->source)
                ->where('id', '!=', $dup->keep_id)
                ->delete();
        }

        $driver = Schema::getConnection()->getDriverName();
        $hasUnique = false;

        if ($driver === 'sqlite') {
            $indexes = collect(DB::select("PRAGMA index_list('attendances')"))
                ->pluck('name')
                ->all();
            $hasUnique = in_array('attendances_registration_source_unique', $indexes, true);
        } elseif ($driver === 'mysql' || $driver === 'mariadb') {
            $indexes = collect(DB::select('SHOW INDEX FROM attendances WHERE Key_name = ?', [
                'attendances_registration_source_unique',
            ]));
            $hasUnique = $indexes->isNotEmpty();
        } elseif ($driver === 'pgsql') {
            $indexes = collect(DB::select(
                'SELECT 1 FROM pg_indexes WHERE tablename = ? AND indexname = ?',
                ['attendances', 'attendances_registration_source_unique']
            ));
            $hasUnique = $indexes->isNotEmpty();
        }

        if (! $hasUnique) {
            Schema::table('attendances', function (Blueprint $table) {
                $table->unique(['registration_id', 'source'], 'attendances_registration_source_unique');
            });
        }

        // Event invites need types beyond the original enum (MySQL-safe widen to string).
        if ($driver === 'mysql' || $driver === 'mariadb') {
            DB::statement("ALTER TABLE invite_links MODIFY type VARCHAR(64) NOT NULL DEFAULT 'platform_club_onboarding'");
        } elseif ($driver === 'pgsql') {
            DB::statement('ALTER TABLE invite_links ALTER COLUMN type TYPE VARCHAR(64)');
        }
        // SQLite already stores this as TEXT; no alter required.
    }

    public function down(): void
    {
        Schema::table('attendances', function (Blueprint $table) {
            $table->dropUnique('attendances_registration_source_unique');
        });
    }
};
