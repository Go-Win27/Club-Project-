<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            if (! Schema::hasColumn('events', 'allow_club_membership_request')) {
                $table->boolean('allow_club_membership_request')->default(true)->after('registration_mode');
            }
        });

        Schema::table('registrations', function (Blueprint $table) {
            if (! Schema::hasColumn('registrations', 'requested_club_membership')) {
                $table->boolean('requested_club_membership')->default(false)->after('custom_answers');
            }
        });

        Schema::table('club_members', function (Blueprint $table) {
            $table->string('membership_status')->default('active')->change();
        });
    }

    public function down(): void
    {
        Schema::table('registrations', function (Blueprint $table) {
            if (Schema::hasColumn('registrations', 'requested_club_membership')) {
                $table->dropColumn('requested_club_membership');
            }
        });

        Schema::table('events', function (Blueprint $table) {
            if (Schema::hasColumn('events', 'allow_club_membership_request')) {
                $table->dropColumn('allow_club_membership_request');
            }
        });
    }
};
