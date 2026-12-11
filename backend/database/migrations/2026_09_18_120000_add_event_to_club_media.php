<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('club_media', function (Blueprint $table) {
            if (! Schema::hasColumn('club_media', 'event_id')) {
                $table->foreignId('event_id')
                    ->nullable()
                    ->after('club_id')
                    ->constrained('events')
                    ->nullOnDelete();
            }
            if (! Schema::hasColumn('club_media', 'taken_at')) {
                $table->timestamp('taken_at')->nullable()->after('alt');
            }
        });
    }

    public function down(): void
    {
        Schema::table('club_media', function (Blueprint $table) {
            if (Schema::hasColumn('club_media', 'event_id')) {
                $table->dropConstrainedForeignId('event_id');
            }
            if (Schema::hasColumn('club_media', 'taken_at')) {
                $table->dropColumn('taken_at');
            }
        });
    }
};
