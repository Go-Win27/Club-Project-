<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // Events already marked cancelled may still have open registrations.
        $eventIds = DB::table('events')->where('status', 'cancelled')->pluck('id');

        if ($eventIds->isEmpty()) {
            return;
        }

        $registrationIds = DB::table('registrations')
            ->whereIn('event_id', $eventIds)
            ->whereIn('status', ['confirmed', 'pending', 'waitlisted'])
            ->pluck('id');

        if ($registrationIds->isEmpty()) {
            return;
        }

        DB::table('attendances')->whereIn('registration_id', $registrationIds)->delete();

        DB::table('registrations')
            ->whereIn('id', $registrationIds)
            ->update([
                'status' => 'cancelled',
                'checked_in_at' => null,
                'checked_in_by' => null,
                'updated_at' => now(),
            ]);
    }

    public function down(): void
    {
        // Irreversible data cleanup.
    }
};
