<?php

namespace Tests\Feature;

use App\Mail\ClaimProfileMail;
use App\Mail\EventPersonInviteMail;
use App\Mail\GenericHtmlMail;
use App\Mail\LetterApprovalMail;
use App\Mail\MemberAddedMail;
use App\Mail\PasswordResetMail;
use App\Mail\RegistrationConfirmedMail;
use App\Models\Club;
use App\Models\Event;
use App\Models\EventPerson;
use App\Models\Letter;
use App\Models\LetterApproval;
use App\Models\Registration;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class EmailTemplateTest extends TestCase
{
    use RefreshDatabase;

    public function test_all_email_templates_render_google_style_html(): void
    {
        $user = User::create([
            'name' => 'John Student',
            'email' => 'student@example.com',
            'password' => 'password',
        ]);

        $club = Club::create([
            'name' => 'Google Developer Group',
            'slug' => 'gdg-campus',
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $event = Event::create([
            'club_id' => $club->id,
            'created_by' => $user->id,
            'title' => 'Google Cloud Summit 2026',
            'slug' => 'gcp-summit-2026',
            'starts_at' => now()->addDays(5),
            'venue' => 'Main Auditorium',
        ]);

        $registration = Registration::create([
            'event_id' => $event->id,
            'user_id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'ticket_code' => 'SC-GCP2026',
            'status' => 'confirmed',
        ]);

        // 1. Test RegistrationConfirmedMail
        $mailable1 = new RegistrationConfirmedMail($registration);
        $html1 = $mailable1->render();
        $this->assertStringContainsString('SkillCrunch', $html1);
        $this->assertStringContainsString('Google Cloud Summit 2026', $html1);
        $this->assertStringContainsString('SC-GCP2026', $html1);
        $this->assertStringContainsString('Registration confirmed', $html1);
        $this->assertStringContainsString('View your ticket', $html1);
        $this->assertStringContainsString('Event details', $html1);
        $this->assertStringContainsString('Add to Google Calendar', $html1);
        $this->assertStringContainsString('calendar.google.com', $html1);
        $this->assertStringContainsString('Discover events', $html1);
        $this->assertStringContainsString('Privacy', $html1);
        $this->assertStringContainsString('Terms', $html1);
        $this->assertStringContainsString('automated transactional email', $html1);
        $this->assertStringContainsString('All rights reserved', $html1);
        $this->assertStringContainsString('border-radius:999px', $html1);
        $this->assertNotEmpty($mailable1->attachments());
        $attachmentNames = array_map(fn ($a) => $a->as, $mailable1->attachments());
        $this->assertContains('invite.ics', $attachmentNames);
        $this->assertContains('ticket-SC-GCP2026.pdf', $attachmentNames);

        // 2. Test ClaimProfileMail
        $mailable2 = new ClaimProfileMail($user, 'test-claim-token');
        $html2 = $mailable2->render();
        $this->assertStringContainsString('Claim your SkillCrunch Campus profile', $mailable2->envelope()->subject);
        $this->assertStringContainsString('Set a password', $html2);
        $this->assertStringContainsString('Set password', $html2);

        // 3. Test LetterApprovalMail
        $letter = Letter::create([
            'club_id' => $club->id,
            'event_id' => $event->id,
            'title' => 'Permission for Cloud Summit',
            'faculty_name' => 'Dr. Alan Turing',
            'faculty_email' => 'turing@example.com',
            'faculty_designation' => 'Dean of Academics',
            'body_html' => '<p>Permission request text</p>',
            'created_by' => $user->id,
        ]);
        $approval = LetterApproval::create([
            'letter_id' => $letter->id,
            'token' => 'approval-token-123',
            'otp_hash' => Hash::make('123456'),
            'status' => 'pending',
            'expires_at' => now()->addDays(7),
        ]);
        $mailable3 = new LetterApprovalMail($letter, '123456', 'http://localhost:3000/approve/approval-token-123');
        $html3 = $mailable3->render();
        $this->assertStringContainsString('Google Developer Group', $html3);
        $this->assertStringContainsString('Dear Dr. Alan Turing', $html3);
        $this->assertStringContainsString('123456', $html3);
        $this->assertStringContainsString('Review letter', $html3);
        $this->assertStringContainsString('Add to Google Calendar', $html3);
        $this->assertStringContainsString('calendar.google.com', $html3);
        $this->assertStringNotContainsString('Open club page', $html3);

        $resetMail = new PasswordResetMail($user, 'reset-token-123');
        $resetHtml = $resetMail->render();
        $this->assertStringContainsString('Reset your SkillCrunch Campus password', $resetMail->envelope()->subject);
        $this->assertStringContainsString('Choose a new password', $resetHtml);

        $addedMail = new MemberAddedMail($user, $club, 'club_admin', 'welcome-token-123');
        $addedHtml = $addedMail->render();
        $this->assertStringContainsString('You have been added to Google Developer Group', $addedMail->envelope()->subject);
        $this->assertStringContainsString('Set password', $addedHtml);

        $person = EventPerson::create([
            'event_id' => $event->id,
            'kind' => 'speaker',
            'name' => 'Dr. Asha Rao',
            'email' => 'asha@example.com',
            'session_title' => 'Opening keynote',
        ]);
        $inviteMail = new EventPersonInviteMail($person, $event);
        $inviteHtml = $inviteMail->render();
        $this->assertStringContainsString("You're invited to Google Cloud Summit 2026", $inviteMail->envelope()->subject);
        $this->assertStringContainsString('Dr. Asha Rao', $inviteHtml);
        $this->assertStringContainsString('Opening keynote', $inviteHtml);
        $this->assertStringContainsString('View event', $inviteHtml);
        $this->assertStringContainsString('Club page', $inviteHtml);
        $this->assertStringContainsString('Google Developer Group', $inviteHtml);
        $this->assertStringContainsString('Google Developer Group', $html1);
    }

    public function test_generic_campaign_mail_wraps_club_branding(): void
    {
        $user = User::create([
            'name' => 'Owner',
            'email' => 'owner@example.com',
            'password' => 'password',
        ]);
        $club = Club::create([
            'name' => 'Robotics Club',
            'slug' => 'robotics',
            'tagline' => 'Build things',
            'college_name' => 'State College',
            'contact_email' => 'club@robotics.edu',
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $html = (new GenericHtmlMail('Hello from the club', '<p>Body copy</p>', $club))->render();

        $this->assertStringContainsString('Robotics Club', $html);
        $this->assertStringContainsString('Body copy', $html);
        $this->assertStringContainsString('SkillCrunch Campus', $html);
        $this->assertStringContainsString('RC', $html);
        $this->assertStringContainsString('Discover events', $html);
        $this->assertStringContainsString('on behalf of', $html);
        $this->assertStringContainsString('Robotics Club', $html);
        $this->assertStringContainsString('club@robotics.edu', $html);
        $this->assertStringContainsString('Reply directly', $html);

        $envelope = (new GenericHtmlMail('Hello from the club', '<p>Body copy</p>', $club))->envelope();
        $this->assertTrue(
            collect($envelope->replyTo)->contains(fn ($addr) => $addr->address === 'club@robotics.edu')
        );
    }

    public function test_club_logo_is_embedded_in_email_header(): void
    {
        $user = User::create([
            'name' => 'Owner',
            'email' => 'owner@example.com',
            'password' => 'password',
        ]);

        $relative = 'clubs/99/logo.png';
        Storage::disk('public')->put(
            $relative,
            base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='),
        );

        $club = Club::create([
            'name' => 'Design Club',
            'slug' => 'design-club',
            'logo_path' => $relative,
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $html = (new GenericHtmlMail('Logo check', '<p>Hi</p>', $club))->render();

        $this->assertStringContainsString('alt="Design Club"', $html);
        $this->assertTrue(
            str_contains($html, 'cid:') || str_contains($html, 'data:image/'),
            'Expected club logo to be embedded as cid or data URI',
        );
        $this->assertStringNotContainsString('>DC</td>', $html);
    }
}
