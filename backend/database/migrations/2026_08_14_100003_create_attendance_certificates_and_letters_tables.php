<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('attendances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('registration_id')->constrained()->cascadeOnDelete();
            $table->decimal('lat', 10, 7)->nullable();
            $table->decimal('lng', 10, 7)->nullable();
            $table->unsignedInteger('accuracy')->nullable();
            $table->string('selfie_path')->nullable();
            $table->string('source')->default('qr_checkin'); // qr_checkin|self_geo_camera
            $table->timestamp('marked_at')->nullable();
            $table->timestamps();

            $table->unique(['registration_id', 'source'], 'attendances_registration_source_unique');
        });

        Schema::create('certificates', function (Blueprint $table) {
            $table->id();
            $table->foreignId('registration_id')->constrained()->cascadeOnDelete();
            $table->foreignId('template_id')->nullable()->constrained()->nullOnDelete();
            $table->string('pdf_path')->nullable();
            $table->string('serial')->unique();
            $table->string('verify_code')->unique();
            $table->timestamp('issued_at')->nullable();
            $table->timestamps();
        });

        Schema::create('letters', function (Blueprint $table) {
            $table->id();
            $table->foreignId('club_id')->constrained()->cascadeOnDelete();
            $table->foreignId('event_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('template_id')->nullable()->constrained()->nullOnDelete();
            $table->string('title');
            $table->longText('body_html');
            $table->string('faculty_name');
            $table->string('faculty_email');
            $table->string('faculty_designation')->nullable();
            $table->string('status')->default('draft'); // draft|sent|approved|rejected|expired
            $table->string('pdf_path')->nullable();
            $table->foreignId('created_by')->constrained('users')->cascadeOnDelete();
            $table->timestamps();
        });

        Schema::create('letter_approvals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('letter_id')->constrained()->cascadeOnDelete();
            $table->string('token')->unique();
            $table->string('otp_hash');
            $table->timestamp('expires_at');
            $table->timestamp('approved_at')->nullable();
            $table->timestamp('rejected_at')->nullable();
            $table->string('ip')->nullable();
            $table->string('user_agent')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('letter_approvals');
        Schema::dropIfExists('letters');
        Schema::dropIfExists('certificates');
        Schema::dropIfExists('attendances');
    }
};
