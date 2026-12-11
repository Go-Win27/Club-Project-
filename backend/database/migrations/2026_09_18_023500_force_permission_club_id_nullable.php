<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Platform roles (e.g. student) are assigned with club_id = NULL.
 * An earlier ->change() migration did not leave MySQL columns nullable on Hostinger,
 * so public event registration failed with:
 * SQLSTATE[23000]: Column 'club_id' cannot be null
 */
return new class extends Migration
{
    public function up(): void
    {
        $tableNames = config('permission.table_names');
        $teamForeignKey = config('permission.column_names.team_foreign_key', 'club_id');

        $this->makeNullable($tableNames['model_has_roles'] ?? 'model_has_roles', $teamForeignKey);
        $this->makeNullable($tableNames['model_has_permissions'] ?? 'model_has_permissions', $teamForeignKey);
    }

    public function down(): void
    {
        // Keep nullable — global platform roles require NULL club_id.
    }

    private function makeNullable(string $table, string $column): void
    {
        if (! Schema::hasTable($table) || ! Schema::hasColumn($table, $column)) {
            return;
        }

        $driver = Schema::getConnection()->getDriverName();

        if (in_array($driver, ['mysql', 'mariadb'], true)) {
            DB::statement("ALTER TABLE `{$table}` MODIFY `{$column}` BIGINT UNSIGNED NULL");

            return;
        }

        Schema::table($table, function (Blueprint $blueprint) use ($column) {
            $blueprint->unsignedBigInteger($column)->nullable()->change();
        });
    }
};
