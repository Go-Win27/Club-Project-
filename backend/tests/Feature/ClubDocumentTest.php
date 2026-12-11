<?php

namespace Tests\Feature;

use App\Enums\PlatformRole;
use App\Models\Club;
use App\Models\ClubDocument;
use App\Models\ClubMember;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\TestResponse;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class ClubDocumentTest extends TestCase
{
    use RefreshDatabase;

    private Club $club;

    private User $owner;

    private User $member;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        Storage::fake('documents');

        $this->owner = $this->user('owner@example.com');
        $this->club = Club::create([
            'name' => 'Robotics Club',
            'slug' => 'robotics-club',
            'status' => 'active',
            'created_by' => $this->owner->id,
        ]);
        $this->join($this->owner, PlatformRole::ClubOwner->value);

        // Plain member: no Club OS permissions at all.
        $this->member = $this->user('member@example.com');
        $this->join($this->member, PlatformRole::ClubMember->value);
    }

    public function test_member_sees_default_folders_and_can_upload(): void
    {
        $index = $this->as($this->member)->getJson($this->url())->assertOk();

        $this->assertContains('Permission letters', collect($index->json('meta.folders'))->pluck('name'));
        $this->assertFalse($index->json('meta.abilities.manage'));
        $this->assertTrue($index->json('meta.abilities.upload'));

        $folderId = collect($index->json('meta.folders'))->firstWhere('name', 'Bills & receipts')['id'];

        $upload = $this->upload($this->member, [
            'file' => UploadedFile::fake()->create('Canteen bill.pdf', 120, 'application/pdf'),
            'folder_id' => $folderId,
            'academic_year' => '2026-27',
            'document_date' => '2026-09-12',
            'tags' => ['Finance', ' finance ', '#TechFest'],
        ])->assertCreated();

        $upload->assertJsonPath('data.title', 'Canteen bill')
            ->assertJsonPath('data.kind', 'pdf')
            ->assertJsonPath('data.folder.name', 'Bills & receipts')
            ->assertJsonPath('data.tags', ['finance', 'techfest'])
            ->assertJsonPath('data.visibility', 'members')
            ->assertJsonPath('data.can_edit', true);

        $doc = ClubDocument::findOrFail($upload->json('data.id'));
        Storage::disk('documents')->assertExists($doc->path);
        $this->assertStringStartsWith('clubs/'.$this->club->id.'/', $doc->path);
        $this->assertArrayNotHasKey('path', $upload->json('data'));

        $this->as($this->owner)->getJson($this->url().'?folder='.$folderId.'&year=2026-27&tag=finance')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.counts.all', 1);
    }

    public function test_default_folders_are_created_only_once(): void
    {
        $this->as($this->owner)->getJson($this->url())->assertOk();
        $folder = $this->club->documentFolders()->where('name', 'Meeting minutes')->firstOrFail();

        $this->as($this->owner)->deleteJson($this->url('document-folders/'.$folder->id))->assertOk();
        $this->as($this->owner)->getJson($this->url())->assertOk();

        $this->assertFalse($this->club->documentFolders()->where('name', 'Meeting minutes')->exists());
    }

    public function test_non_member_is_blocked(): void
    {
        $stranger = $this->user('stranger@example.com');

        $this->as($stranger)->getJson($this->url())->assertForbidden();
        $this->upload($stranger, ['file' => UploadedFile::fake()->create('x.pdf', 10, 'application/pdf')])->assertForbidden();
    }

    public function test_admin_only_documents_are_hidden_from_other_members(): void
    {
        $secret = $this->upload($this->owner, [
            'file' => UploadedFile::fake()->create('Bank details.pdf', 10, 'application/pdf'),
            'visibility' => 'admins',
        ])->assertCreated()->json('data.id');

        $own = $this->upload($this->member, [
            'file' => UploadedFile::fake()->create('My scan.pdf', 10, 'application/pdf'),
            'visibility' => 'admins',
        ])->assertCreated()->json('data.id');

        $ids = collect($this->as($this->member)->getJson($this->url())->assertOk()->json('data'))->pluck('id');
        $this->assertNotContains($secret, $ids);
        $this->assertContains($own, $ids, 'Uploaders always see their own files.');

        $this->as($this->member)->getJson($this->url("documents/{$secret}/link"))->assertNotFound();
        $this->as($this->member)->patchJson($this->url("documents/{$secret}"), ['title' => 'x'])->assertNotFound();

        $this->assertCount(2, $this->as($this->owner)->getJson($this->url())->json('data'));
    }

    public function test_members_edit_only_their_own_documents(): void
    {
        $ownerDoc = $this->upload($this->owner, ['file' => UploadedFile::fake()->create('MoU.pdf', 10, 'application/pdf')])->json('data.id');
        $memberDoc = $this->upload($this->member, ['file' => UploadedFile::fake()->create('Minutes.pdf', 10, 'application/pdf')])->json('data.id');

        $this->as($this->member)->patchJson($this->url("documents/{$ownerDoc}"), ['title' => 'Hacked'])->assertForbidden();
        $this->as($this->member)->deleteJson($this->url("documents/{$ownerDoc}"))->assertForbidden();

        $this->as($this->member)->patchJson($this->url("documents/{$memberDoc}"), [
            'title' => 'Meeting minutes — 12 Sep',
            'tags' => ['Core team'],
        ])->assertOk()
            ->assertJsonPath('data.title', 'Meeting minutes — 12 Sep')
            ->assertJsonPath('data.tags', ['core team']);

        // Owner (documents.manage) can edit anyone's file.
        $this->as($this->owner)->patchJson($this->url("documents/{$memberDoc}"), ['visibility' => 'admins'])
            ->assertOk()
            ->assertJsonPath('data.visibility', 'admins');
    }

    public function test_trash_restore_and_permanent_delete(): void
    {
        $id = $this->upload($this->member, ['file' => UploadedFile::fake()->create('Report.pdf', 10, 'application/pdf')])->json('data.id');
        $path = ClubDocument::findOrFail($id)->path;

        $this->as($this->member)->deleteJson($this->url("documents/{$id}"))->assertOk();
        $this->as($this->member)->getJson($this->url())->assertJsonCount(0, 'data')->assertJsonPath('meta.counts.trash', 1);
        $this->as($this->member)->getJson($this->url().'?trash=1')->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $id);
        Storage::disk('documents')->assertExists($path);

        $this->as($this->member)->postJson($this->url("documents/{$id}/restore"))->assertOk();
        $this->as($this->member)->getJson($this->url())->assertJsonCount(1, 'data');

        $this->as($this->member)->deleteJson($this->url("documents/{$id}"))->assertOk();

        // Only managers can delete forever.
        $this->as($this->member)->deleteJson($this->url("documents/{$id}/purge"))->assertForbidden();
        $this->as($this->owner)->deleteJson($this->url("documents/{$id}/purge"))->assertOk();

        $this->assertNull(ClubDocument::withTrashed()->find($id));
        Storage::disk('documents')->assertMissing($path);
    }

    public function test_expired_trash_is_purged_by_scheduled_command(): void
    {
        $old = $this->upload($this->owner, ['file' => UploadedFile::fake()->create('old.pdf', 10, 'application/pdf')])->json('data.id');
        $recent = $this->upload($this->owner, ['file' => UploadedFile::fake()->create('recent.pdf', 10, 'application/pdf')])->json('data.id');

        $this->as($this->owner)->deleteJson($this->url("documents/{$old}"))->assertOk();
        $this->as($this->owner)->deleteJson($this->url("documents/{$recent}"))->assertOk();
        ClubDocument::withTrashed()->whereKey($old)->update(['deleted_at' => now()->subDays(31)]);

        $this->artisan('documents:purge-trash')->assertSuccessful();

        $this->assertNull(ClubDocument::withTrashed()->find($old));
        $this->assertNotNull(ClubDocument::withTrashed()->find($recent));
    }

    public function test_signed_link_streams_file_and_rejects_tampering(): void
    {
        $id = $this->upload($this->member, ['file' => UploadedFile::fake()->create('Letter.pdf', 10, 'application/pdf')])->json('data.id');

        $link = $this->as($this->member)->getJson($this->url("documents/{$id}/link"))->assertOk();
        $view = $link->json('data.view_path');
        $download = $link->json('data.download_path');
        $this->assertStringStartsWith("/documents/{$id}/file?", $view);

        $this->flushHeaders();
        Auth::forgetGuards();

        $response = $this->get('/api/v1'.$view)->assertOk();
        $this->assertStringContainsString('inline', (string) $response->headers->get('Content-Disposition'));
        $this->assertSame('nosniff', $response->headers->get('X-Content-Type-Options'));

        $this->assertStringContainsString('attachment', (string) $this->get('/api/v1'.$download)->assertOk()->headers->get('Content-Disposition'));

        $this->get("/api/v1/documents/{$id}/file")->assertForbidden();
        $this->get('/api/v1'.str_replace('download=1', 'download=0', $download))->assertForbidden();
    }

    public function test_office_files_are_always_downloaded_not_rendered(): void
    {
        $id = $this->upload($this->member, [
            'file' => UploadedFile::fake()->create('Budget.xlsx', 10, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'),
        ])->assertCreated()->assertJsonPath('data.kind', 'office')->json('data.id');

        $view = $this->as($this->member)->getJson($this->url("documents/{$id}/link"))->json('data.view_path');
        $this->flushHeaders();
        Auth::forgetGuards();

        $response = $this->get('/api/v1'.$view)->assertOk();
        $this->assertStringContainsString('attachment', (string) $response->headers->get('Content-Disposition'));
        $this->assertSame('application/octet-stream', $response->headers->get('Content-Type'));
    }

    public function test_dangerous_files_are_rejected(): void
    {
        $this->upload($this->member, ['file' => UploadedFile::fake()->create('shell.php', 1, 'application/x-php')])
            ->assertStatus(422);

        // HTML disguised with a .pdf name: real content sniffing must catch it.
        $tmp = tempnam(sys_get_temp_dir(), 'doc');
        file_put_contents($tmp, '<!DOCTYPE html><html><body><script>alert(1)</script></body></html>');
        $this->upload($this->member, ['file' => new UploadedFile($tmp, 'invoice.pdf', null, null, true)])
            ->assertStatus(422);

        $this->assertSame(0, ClubDocument::withTrashed()->count());
    }

    public function test_storage_quota_is_enforced(): void
    {
        config(['documents.club_quota_mb' => 1]);

        $this->upload($this->member, ['file' => UploadedFile::fake()->create('a.pdf', 700, 'application/pdf')])->assertCreated();
        $this->upload($this->member, ['file' => UploadedFile::fake()->create('b.pdf', 700, 'application/pdf')])
            ->assertStatus(422)
            ->assertJsonPath('code', 'STORAGE_FULL');
    }

    public function test_folders_are_managed_by_managers_and_deleting_keeps_files(): void
    {
        $this->as($this->member)->postJson($this->url('document-folders'), ['name' => 'Random'])->assertForbidden();

        $folderId = $this->as($this->owner)->postJson($this->url('document-folders'), ['name' => 'Hackathon 2026'])
            ->assertCreated()
            ->json('data.id');
        $this->as($this->owner)->postJson($this->url('document-folders'), ['name' => 'Hackathon 2026'])->assertStatus(422);

        $docId = $this->upload($this->member, [
            'file' => UploadedFile::fake()->create('Rules.pdf', 10, 'application/pdf'),
            'folder_id' => $folderId,
        ])->json('data.id');

        $this->as($this->owner)->deleteJson($this->url('document-folders/'.$folderId))->assertOk();

        $this->assertNull(ClubDocument::findOrFail($docId)->folder_id);
        $this->as($this->member)->getJson($this->url().'?folder=unfiled')->assertJsonCount(1, 'data');
    }

    public function test_folder_and_event_must_belong_to_the_same_club(): void
    {
        $other = Club::create(['name' => 'Other', 'slug' => 'other', 'status' => 'active', 'created_by' => $this->owner->id]);
        $foreignFolder = $other->documentFolders()->create(['name' => 'Theirs']);

        $this->upload($this->member, [
            'file' => UploadedFile::fake()->create('x.pdf', 10, 'application/pdf'),
            'folder_id' => $foreignFolder->id,
        ])->assertStatus(422)->assertJsonValidationErrors('folder_id');
    }

    // ── helpers ──────────────────────────────────────────────────────────

    private function url(string $suffix = 'documents'): string
    {
        return "/api/v1/clubs/{$this->club->id}/{$suffix}";
    }

    private function as(User $user): self
    {
        $this->flushHeaders();
        Auth::forgetGuards();

        return $this->withToken($user->createToken('web:test')->plainTextToken)
            ->withHeaders(['X-Club-Id' => (string) $this->club->id]);
    }

    private function upload(User $user, array $payload): TestResponse
    {
        return $this->as($user)->post($this->url(), $payload, ['Accept' => 'application/json']);
    }

    private function user(string $email): User
    {
        return User::create([
            'name' => ucfirst(strtok($email, '@')),
            'email' => $email,
            'password' => 'password123',
            'status' => 'active',
        ]);
    }

    private function join(User $user, string $role): void
    {
        ClubMember::create([
            'club_id' => $this->club->id,
            'user_id' => $user->id,
            'membership_status' => 'active',
            'joined_at' => now(),
        ]);

        app(PermissionRegistrar::class)->setPermissionsTeamId($this->club->id);
        $user->assignRole($role);
    }
}
