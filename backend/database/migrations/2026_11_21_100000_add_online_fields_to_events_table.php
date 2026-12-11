<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Online & hybrid events: a private meeting link revealed only to confirmed
 * ticket holders inside the join window, plus an optional recording.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->string('location_type', 16)->default('in_person'); // in_person|online|hybrid
            $table->string('online_url', 500)->nullable();
            $table->string('recording_url', 500)->nullable();
            $table->boolean('recording_public')->default(false);

            $table->index(['location_type', 'status', 'starts_at']);
        });
    }

    public function down(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->dropIndex(['location_type', 'status', 'starts_at']);
            $table->dropColumn(['location_type', 'online_url', 'recording_url', 'recording_public']);
        });
    }
};
