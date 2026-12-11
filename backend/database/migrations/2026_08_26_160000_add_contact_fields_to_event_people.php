<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('event_people', function (Blueprint $table) {
            $table->string('email')->nullable()->after('organization');
            $table->json('socials')->nullable()->after('email');
            $table->timestamp('invited_at')->nullable()->after('sort_order');
        });
    }

    public function down(): void
    {
        Schema::table('event_people', function (Blueprint $table) {
            $table->dropColumn(['email', 'socials', 'invited_at']);
        });
    }
};
