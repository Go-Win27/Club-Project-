<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('clubs', function (Blueprint $table) {
            if (! Schema::hasColumn('clubs', 'tagline')) {
                $table->string('tagline')->nullable()->after('description');
            }
            if (! Schema::hasColumn('clubs', 'socials')) {
                $table->json('socials')->nullable()->after('website');
            }
            if (! Schema::hasColumn('clubs', 'is_public')) {
                $table->boolean('is_public')->default(true)->after('status');
            }
        });

        Schema::table('club_members', function (Blueprint $table) {
            if (! Schema::hasColumn('club_members', 'title')) {
                $table->string('title')->nullable()->after('membership_status');
            }
            if (! Schema::hasColumn('club_members', 'bio')) {
                $table->text('bio')->nullable();
            }
            if (! Schema::hasColumn('club_members', 'avatar_path')) {
                $table->string('avatar_path')->nullable();
            }
            if (! Schema::hasColumn('club_members', 'is_public')) {
                $table->boolean('is_public')->default(true);
            }
            if (! Schema::hasColumn('club_members', 'display_order')) {
                $table->unsignedInteger('display_order')->default(0);
            }
        });

        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'slug')) {
                $table->string('slug')->nullable()->unique();
            }
            if (! Schema::hasColumn('users', 'bio')) {
                $table->text('bio')->nullable();
            }
            if (! Schema::hasColumn('users', 'socials')) {
                $table->json('socials')->nullable();
            }
            if (! Schema::hasColumn('users', 'is_profile_public')) {
                $table->boolean('is_profile_public')->default(true);
            }
        });

        if (! Schema::hasTable('club_media')) {
            Schema::create('club_media', function (Blueprint $table) {
                $table->id();
                $table->foreignId('club_id')->constrained()->cascadeOnDelete();
                $table->string('kind');
                $table->string('path');
                $table->string('alt')->nullable();
                $table->unsignedInteger('sort_order')->default(0);
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('club_media');
    }
};
