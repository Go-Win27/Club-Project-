<?php

namespace Tests\Feature;

use App\Enums\PlatformRole;
use App\Mail\LetterApprovalMail;
use App\Mail\LetterApprovedFacultyMail;
use App\Models\Club;
use App\Models\ClubMember;
use App\Models\Event;
use App\Models\Letter;
use App\Models\LetterApproval;
use App\Models\TicketType;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

class LetterApprovalEmailTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(RolePermissionSeeder::class);
        Storage::fake('public');
    }

    public function test_sending_letter_requires_signature_then_sends_email_immediately(): void
    {
        Mail::fake();

        [$owner, $club] = $this->clubOwner();
        $event = Event::create([
            'club_id' => $club->id,
            'created_by' => $owner->id,
            'title' => 'Tech Fest',
            'slug' => 'tech-fest',
            'status' => 'published',
            'venue' => 'Main hall',
            'starts_at' => now()->addDay(),
            'ends_at' => now()->addDays(2),
        ]);
        TicketType::create([
            'event_id' => $event->id,
            'name' => 'General',
            'price_cents' => 0,
            'is_active' => true,
        ]);

        $letter = Letter::create([
            'club_id' => $club->id,
            'event_id' => $event->id,
            'title' => 'Permission for Tech Fest',
            'body_html' => '<p>Please approve.</p>',
            'faculty_name' => 'Dr. Dean',
            'faculty_email' => 'dean@college.edu',
            'faculty_designation' => 'Dean',
            'status' => 'draft',
            'created_by' => $owner->id,
        ]);

        $this->actingAs($owner);
        $this->postJson("/api/v1/clubs/{$club->id}/letters/{$letter->id}/send")
            ->assertStatus(422)
            ->assertJsonValidationErrors(['signature']);

        Mail::assertNothingSent();

        $sigPath = 'clubs/'.$club->id.'/signature.png';
        Storage::disk('public')->put($sigPath, 'fake-png');
        $club->update([
            'signature_path' => $sigPath,
            'signature_name' => 'Club President',
            'signature_title' => 'President',
            'signature_mode' => 'upload',
        ]);

        $this->postJson("/api/v1/clubs/{$club->id}/letters/{$letter->id}/send")
            ->assertOk()
            ->assertJsonPath('data.status', 'sent');

        Mail::assertSent(LetterApprovalMail::class, function (LetterApprovalMail $mail) {
            return $mail->hasTo('dean@college.edu')
                && strlen($mail->otp) === 6
                && str_contains($mail->approveUrl, '/approve/')
                && count($mail->attachments()) === 1;
        });

        $html = (new LetterApprovalMail(
            $letter->fresh(['club', 'event']),
            '123456',
            'https://campus.skillcrunch.in/approve/abc'
        ))->render();

        $this->assertStringContainsString('123456', $html);
        $this->assertStringContainsString('Review letter', $html);
        $this->assertStringContainsString('Tech Fest', $html);
        $this->assertStringContainsString('PDF copy of the letter is attached', $html);

        $envelope = (new LetterApprovalMail(
            $letter->fresh(['club', 'event']),
            '123456',
            'https://campus.skillcrunch.in/approve/abc'
        ))->envelope();

        $this->assertTrue(
            collect($envelope->replyTo)->contains(fn ($addr) => $addr->address === 'club@letter.edu'),
            'Permission letter replies should go to the club contact email.'
        );
    }

    public function test_approving_letter_emails_faculty_stamped_pdf_copy(): void
    {
        Mail::fake();

        [$owner, $club] = $this->clubOwner();
        $sigPath = 'clubs/'.$club->id.'/signature.png';
        Storage::disk('public')->put($sigPath, 'fake-png');
        $club->update([
            'signature_path' => $sigPath,
            'signature_name' => 'Club President',
            'signature_title' => 'President',
        ]);

        $letter = Letter::create([
            'club_id' => $club->id,
            'title' => 'Permission for Tech Fest',
            'body_html' => '<p>Please approve.</p>',
            'faculty_name' => 'Dr. Dean',
            'faculty_email' => 'dean@college.edu',
            'faculty_designation' => 'Dean',
            'status' => 'sent',
            'created_by' => $owner->id,
            'pdf_path' => null,
        ]);

        $otp = '654321';
        $token = 'faculty-approve-token';
        LetterApproval::create([
            'letter_id' => $letter->id,
            'token' => $token,
            'otp_hash' => Hash::make($otp),
            'expires_at' => now()->addDay(),
        ]);

        $this->postJson("/api/v1/public/letters/{$token}/decide", [
            'otp' => $otp,
            'action' => 'approve',
        ])->assertOk()->assertJsonPath('data.status', 'approved');

        Mail::assertSent(LetterApprovedFacultyMail::class, function (LetterApprovedFacultyMail $mail) use ($letter) {
            return $mail->hasTo('dean@college.edu')
                && $mail->letter->id === $letter->id
                && $mail->letter->status === 'approved'
                && count($mail->attachments()) === 1;
        });

        $letter->refresh();
        $this->assertSame('approved', $letter->status);
        $this->assertNotEmpty($letter->pdf_path);
        $this->assertTrue(Storage::disk('public')->exists($letter->pdf_path));
    }

    /**
     * @return array{0: User, 1: Club}
     */
    private function clubOwner(): array
    {
        $owner = User::create([
            'name' => 'Owner',
            'email' => 'owner-letter@example.com',
            'password' => 'password123',
            'status' => 'active',
        ]);
        $club = Club::create([
            'name' => 'Letter Club',
            'slug' => 'letter-club',
            'status' => 'active',
            'contact_email' => 'club@letter.edu',
            'created_by' => $owner->id,
        ]);
        ClubMember::create([
            'club_id' => $club->id,
            'user_id' => $owner->id,
            'membership_status' => 'active',
            'joined_at' => now(),
        ]);
        app(PermissionRegistrar::class)->setPermissionsTeamId($club->id);
        $owner->assignRole(PlatformRole::ClubOwner->value);

        return [$owner, $club];
    }
}
