<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('partnership_requests', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('email');
            $table->string('phone', 40);
            $table->string('club_name');
            $table->string('college_name');
            $table->string('social_url')->nullable();
            $table->string('status', 32)->default('pending')->index();
            $table->foreignId('invite_link_id')->nullable()->constrained('invite_links')->nullOnDelete();
            $table->text('notes')->nullable();
            $table->string('ip', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->timestamps();

            $table->index(['email', 'club_name']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('partnership_requests');
    }
};
