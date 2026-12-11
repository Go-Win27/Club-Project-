<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('registrations', function (Blueprint $table) {
            $table->index(['event_id', 'status'], 'registrations_event_id_status_index');
            $table->index(['event_id', 'created_at'], 'registrations_event_id_created_at_index');
            $table->index('checked_in_at', 'registrations_checked_in_at_index');
        });
    }

    public function down(): void
    {
        Schema::table('registrations', function (Blueprint $table) {
            $table->dropIndex('registrations_event_id_status_index');
            $table->dropIndex('registrations_event_id_created_at_index');
            $table->dropIndex('registrations_checked_in_at_index');
        });
    }
};
