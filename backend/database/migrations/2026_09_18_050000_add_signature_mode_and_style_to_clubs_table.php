<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('clubs', function (Blueprint $table) {
            $table->string('signature_mode', 20)->nullable()->after('signature_title');
            $table->string('signature_style', 40)->nullable()->after('signature_mode');
        });
    }

    public function down(): void
    {
        Schema::table('clubs', function (Blueprint $table) {
            $table->dropColumn(['signature_mode', 'signature_style']);
        });
    }
};
