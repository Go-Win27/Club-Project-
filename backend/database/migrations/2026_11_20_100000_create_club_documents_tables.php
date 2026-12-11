<?php

use App\Enums\Permission as PermissionEnum;
use App\Enums\PlatformRole;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * Club document vault: folders + private files with a 30-day trash.
 * Also grants documents.manage to owner/admin roles, because post-deploy
 * does not re-run RolePermissionSeeder on production.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('document_folders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('club_id')->constrained()->cascadeOnDelete();
            $table->string('name', 80);
            $table->unsignedInteger('sort_order')->default(0);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['club_id', 'name']);
        });

        Schema::create('club_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('club_id')->constrained()->cascadeOnDelete();
            $table->foreignId('folder_id')->nullable()->constrained('document_folders')->nullOnDelete();
            $table->foreignId('event_id')->nullable()->constrained()->nullOnDelete();
            $table->string('title', 160);
            $table->text('description')->nullable();
            $table->string('original_name', 255);
            $table->string('path', 500);
            $table->string('mime', 160);
            $table->string('extension', 12);
            $table->unsignedBigInteger('size_bytes');
            $table->unsignedSmallInteger('page_count')->nullable();
            $table->string('academic_year', 9)->nullable();
            $table->date('document_date')->nullable();
            $table->json('tags')->nullable();
            $table->string('visibility', 16)->default('members');
            $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('deleted_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['club_id', 'deleted_at']);
            $table->index(['club_id', 'folder_id']);
            $table->index(['club_id', 'academic_year']);
        });

        Schema::table('clubs', function (Blueprint $table) {
            $table->timestamp('documents_initialized_at')->nullable();
        });

        $this->grantManagePermission();
    }

    public function down(): void
    {
        Schema::table('clubs', function (Blueprint $table) {
            $table->dropColumn('documents_initialized_at');
        });
        Schema::dropIfExists('club_documents');
        Schema::dropIfExists('document_folders');
    }

    private function grantManagePermission(): void
    {
        $tables = config('permission.table_names', []);
        if (! Schema::hasTable($tables['permissions'] ?? 'permissions') || ! Schema::hasTable($tables['roles'] ?? 'roles')) {
            return;
        }

        $registrar = app(PermissionRegistrar::class);
        $registrar->forgetCachedPermissions();

        $permission = Permission::findOrCreate(PermissionEnum::DocumentsManage->value, 'web');

        foreach ([PlatformRole::PlatformAdmin, PlatformRole::ClubOwner, PlatformRole::ClubAdmin] as $roleEnum) {
            $role = Role::query()->where('name', $roleEnum->value)->where('guard_name', 'web')->first();
            if ($role && ! $role->hasPermissionTo($permission)) {
                $role->givePermissionTo($permission);
            }
        }

        $registrar->forgetCachedPermissions();
    }
};
