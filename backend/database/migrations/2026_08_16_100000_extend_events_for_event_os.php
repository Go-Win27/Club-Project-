<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('events', function (Blueprint $table) {
            $table->foreignId('certificate_template_id')->nullable()->after('certificate_trigger')->constrained('templates')->nullOnDelete();
        });

        Schema::table('event_staff', function (Blueprint $table) {
            $table->string('duty')->nullable()->after('role');
        });

        Schema::create('event_people', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('kind')->default('speaker');
            $table->string('name');
            $table->string('designation')->nullable();
            $table->string('organization')->nullable();
            $table->text('bio')->nullable();
            $table->string('photo_path')->nullable();
            $table->string('session_title')->nullable();
            $table->boolean('is_public')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('event_prizes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->unsignedInteger('rank')->nullable();
            $table->string('description')->nullable();
            $table->string('prize_label')->nullable();
            $table->unsignedInteger('max_winners')->default(1);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('event_winners', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->foreignId('prize_id')->constrained('event_prizes')->cascadeOnDelete();
            $table->foreignId('registration_id')->constrained()->cascadeOnDelete();
            $table->text('notes')->nullable();
            $table->timestamp('announced_at')->nullable();
            $table->timestamps();

            $table->unique(['prize_id', 'registration_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('event_winners');
        Schema::dropIfExists('event_prizes');
        Schema::dropIfExists('event_people');

        Schema::table('event_staff', function (Blueprint $table) {
            $table->dropColumn('duty');
        });

        Schema::table('events', function (Blueprint $table) {
            $table->dropConstrainedForeignId('certificate_template_id');
        });
    }
};
