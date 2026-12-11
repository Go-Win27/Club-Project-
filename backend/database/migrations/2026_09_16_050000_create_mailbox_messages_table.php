<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mailbox_messages', function (Blueprint $table) {
            $table->id();
            $table->string('mailbox', 64)->index();
            $table->string('folder', 64)->default('INBOX');
            $table->string('direction', 16)->default('inbound'); // inbound|outbound
            $table->unsignedBigInteger('uid')->nullable();
            $table->string('message_id', 512)->nullable()->index();
            $table->string('in_reply_to', 512)->nullable();
            $table->text('references_header')->nullable();
            $table->string('from_email');
            $table->string('from_name')->nullable();
            $table->json('to_emails')->nullable();
            $table->json('cc_emails')->nullable();
            $table->string('subject')->nullable();
            $table->longText('body_text')->nullable();
            $table->longText('body_html')->nullable();
            $table->boolean('is_read')->default(false);
            $table->boolean('is_replied')->default(false);
            $table->string('thread_key', 64)->nullable()->index();
            $table->timestamp('sent_at')->nullable();
            $table->timestamps();

            $table->index(['mailbox', 'folder', 'uid']);
            $table->index(['mailbox', 'sent_at']);
            $table->index(['mailbox', 'message_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mailbox_messages');
    }
};
