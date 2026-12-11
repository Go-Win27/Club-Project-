<?php

namespace Tests\Feature;

use App\Mail\RegistrationConfirmedMail;
use App\Mail\RegistrationStatusMail;
use App\Models\Club;
use App\Models\Event;
use App\Models\Registration;
use App\Models\User;
use App\Services\TicketPdfService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Mail\Mailables\Attachment;
use Tests\TestCase;

class TicketPdfMailTest extends TestCase
{
    use RefreshDatabase;

    public function test_ticket_pdf_service_renders_pdf_for_confirmed_registration(): void
    {
        $registration = $this->confirmedRegistration();

        $pdf = app(TicketPdfService::class)->output($registration);

        $this->assertNotNull($pdf);
        $this->assertStringStartsWith('%PDF', $pdf);
        $this->assertSame('ticket-SC-GCP2026.pdf', app(TicketPdfService::class)->filename($registration));
    }

    public function test_ticket_pdf_service_skips_unconfirmed_registration(): void
    {
        $registration = $this->confirmedRegistration(['status' => 'pending', 'ticket_code' => null]);

        $this->assertNull(app(TicketPdfService::class)->output($registration));
    }

    public function test_confirmation_mail_attaches_calendar_and_ticket_pdf(): void
    {
        $registration = $this->confirmedRegistration();
        $mailable = new RegistrationConfirmedMail($registration);

        $attachments = $mailable->attachments();
        $this->assertCount(2, $attachments);

        $names = array_map(
            fn (Attachment $attachment) => $attachment->as,
            $attachments,
        );

        $this->assertContains('invite.ics', $names);
        $this->assertContains('ticket-SC-GCP2026.pdf', $names);
    }

    public function test_pending_status_mail_does_not_attach_ticket_pdf(): void
    {
        $registration = $this->confirmedRegistration([
            'status' => 'pending',
            'ticket_code' => null,
            'qr_payload' => null,
        ]);

        $mailable = new RegistrationStatusMail(
            registration: $registration,
            templateKey: 'email.registration_pending',
            attachCalendar: false,
        );

        $this->assertSame([], $mailable->attachments());
    }

    /**
     * @param  array<string, mixed>  $overrides
     */
    private function confirmedRegistration(array $overrides = []): Registration
    {
        $user = User::create([
            'name' => 'John Student',
            'email' => 'student@example.com',
            'password' => 'password',
        ]);

        $club = Club::create([
            'name' => 'Campus Club',
            'slug' => 'campus-club',
            'status' => 'active',
            'created_by' => $user->id,
        ]);

        $event = Event::create([
            'club_id' => $club->id,
            'created_by' => $user->id,
            'title' => 'Open House',
            'slug' => 'open-house',
            'starts_at' => now()->addDays(5),
            'venue' => 'Main Hall',
        ]);

        return Registration::create(array_merge([
            'event_id' => $event->id,
            'user_id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'ticket_code' => 'SC-GCP2026',
            'qr_payload' => 'https://example.com/t/SC-GCP2026',
            'status' => 'confirmed',
        ], $overrides))->fresh(['event.club', 'ticketType']);
    }
}
