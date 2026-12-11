<?php

namespace Tests\Feature;

use App\Mail\PartnershipInviteMail;
use App\Mail\PartnershipRequestOpsMail;
use App\Mail\PartnershipRequestReceivedMail;
use App\Mail\PartnershipRequestRejectedMail;
use App\Models\InviteLink;
use App\Models\PartnershipRequest;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class PartnershipRequestTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_submit_creates_request_and_queues_emails(): void
    {
        Mail::fake();

        $res = $this->postJson('/api/v1/public/partnership-requests', [
            'name' => 'Asha Rao',
            'email' => 'asha@college.edu',
            'phone' => '+919999000011',
            'club_name' => 'Design Club',
            'college_name' => 'NIT Campus',
            'social_url' => 'https://instagram.com/designclub',
        ]);

        $res->assertOk()->assertJsonPath('success', true);

        $this->assertDatabaseHas('partnership_requests', [
            'email' => 'asha@college.edu',
            'club_name' => 'Design Club',
            'status' => PartnershipRequest::STATUS_PENDING,
        ]);

        Mail::assertSent(PartnershipRequestOpsMail::class);
        Mail::assertSent(PartnershipRequestReceivedMail::class);

        Mail::assertSent(PartnershipRequestReceivedMail::class, function (PartnershipRequestReceivedMail $mail) {
            $from = $mail->envelope()->from;

            return $mail->usesMailer('partnership')
                && $from instanceof Address
                && $from->address === config('campus.partnership_inbox');
        });
        Mail::assertSent(PartnershipRequestOpsMail::class, function (PartnershipRequestOpsMail $mail) {
            $from = $mail->envelope()->from;

            return $mail->usesMailer('partnership')
                && $from instanceof Address
                && $from->address === config('campus.partnership_inbox');
        });
    }

    public function test_duplicate_submit_within_a_day_does_not_requeue_mail(): void
    {
        Mail::fake();

        $payload = [
            'name' => 'Asha Rao',
            'email' => 'asha@college.edu',
            'phone' => '+919999000011',
            'club_name' => 'Design Club',
            'college_name' => 'NIT Campus',
        ];

        $this->postJson('/api/v1/public/partnership-requests', $payload)->assertOk();
        Mail::assertSent(PartnershipRequestOpsMail::class, 1);

        $this->postJson('/api/v1/public/partnership-requests', $payload)->assertOk();
        $this->assertSame(1, PartnershipRequest::query()->count());
        Mail::assertSent(PartnershipRequestOpsMail::class, 1);
    }

    public function test_ops_invite_creates_single_use_invite_and_emails_club(): void
    {
        Mail::fake();
        config(['campus.monitor_password' => '092003']);

        $request = PartnershipRequest::factory()->create();

        $res = $this->postJson(
            "/api/v1/ops/partnership-requests/{$request->id}/invite",
            [],
            ['X-Monitor-Password' => '092003'],
        );

        $res->assertOk()->assertJsonPath('data.status', PartnershipRequest::STATUS_INVITE_SENT);

        $request->refresh();
        $this->assertNotNull($request->invite_link_id);

        $invite = InviteLink::query()->findOrFail($request->invite_link_id);
        $this->assertSame('platform_club_onboarding', $invite->type);
        $this->assertSame(1, $invite->max_uses);
        $this->assertSame($request->id, data_get($invite->meta, 'partnership_request_id'));

        Mail::assertSent(PartnershipInviteMail::class);
    }

    public function test_ops_reject_marks_rejected_and_emails_club(): void
    {
        Mail::fake();
        config(['campus.monitor_password' => '092003']);

        $request = PartnershipRequest::factory()->create();

        $this->postJson(
            "/api/v1/ops/partnership-requests/{$request->id}/reject",
            ['notes' => 'Try again next semester'],
            ['X-Monitor-Password' => '092003'],
        )->assertOk();

        $this->assertSame(PartnershipRequest::STATUS_REJECTED, $request->fresh()->status);
        Mail::assertSent(PartnershipRequestRejectedMail::class);
    }

    public function test_ops_requires_password(): void
    {
        $request = PartnershipRequest::factory()->create();

        $this->getJson('/api/v1/ops/partnership-requests')->assertUnauthorized();
        $this->postJson("/api/v1/ops/partnership-requests/{$request->id}/invite")->assertUnauthorized();
    }

    public function test_register_club_with_partnership_invite_marks_onboarded(): void
    {
        Mail::fake();
        config(['campus.monitor_password' => '092003']);

        $request = PartnershipRequest::factory()->create([
            'email' => 'owner@college.edu',
            'club_name' => 'Robotics Club',
            'college_name' => 'IIT Test',
        ]);

        $this->postJson(
            "/api/v1/ops/partnership-requests/{$request->id}/invite",
            [],
            ['X-Monitor-Password' => '092003'],
        )->assertOk();

        $code = $request->fresh()->inviteLink->code;

        $this->postJson('/api/v1/auth/register-club', [
            'invite_code' => $code,
            'name' => 'Club Owner',
            'email' => 'owner@college.edu',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'club_name' => 'Robotics Club',
            'college_name' => 'IIT Test',
            'client' => 'web',
            'device_name' => 'phpunit',
        ])->assertCreated();

        $this->assertSame(PartnershipRequest::STATUS_ONBOARDED, $request->fresh()->status);
    }

    public function test_validation_requires_core_fields(): void
    {
        $this->postJson('/api/v1/public/partnership-requests', [
            'name' => 'Only name',
        ])->assertStatus(422);
    }

    public function test_validation_rejects_invalid_phone(): void
    {
        $this->postJson('/api/v1/public/partnership-requests', [
            'name' => 'Asha Rao',
            'email' => 'asha@college.edu',
            'phone' => 'not-a-phone',
            'club_name' => 'Design Club',
            'college_name' => 'NIT Campus',
        ])->assertStatus(422)->assertJsonValidationErrors(['phone']);

        $this->postJson('/api/v1/public/partnership-requests', [
            'name' => 'Asha Rao',
            'email' => 'asha@college.edu',
            'phone' => '9876543210',
            'club_name' => 'Design Club',
            'college_name' => 'NIT Campus',
        ])->assertStatus(422)->assertJsonValidationErrors(['phone']);
    }
}
