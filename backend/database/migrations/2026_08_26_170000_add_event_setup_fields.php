<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('email_campaigns', function (Blueprint $table) {
            $table->boolean('send_on_publish')->default(false)->after('status');
        });

        Schema::table('event_prizes', function (Blueprint $table) {
            $table->string('scope')->default('individual')->after('rank');
        });
    }

    public function down(): void
    {
        Schema::table('email_campaigns', function (Blueprint $table) {
            $table->dropColumn('send_on_publish');
        });

        Schema::table('event_prizes', function (Blueprint $table) {
            $table->dropColumn('scope');
        });
    }
};
