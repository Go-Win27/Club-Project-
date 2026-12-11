<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('templates', function (Blueprint $table) {
            $table->string('key')->nullable()->after('type');
            $table->json('theme')->nullable()->after('merge_fields');
            $table->unique(['club_id', 'key']);
        });
    }

    public function down(): void
    {
        Schema::table('templates', function (Blueprint $table) {
            $table->dropUnique(['club_id', 'key']);
            $table->dropColumn(['key', 'theme']);
        });
    }
};
