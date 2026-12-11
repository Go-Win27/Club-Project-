<?php

use App\Http\Controllers\Api\AttendanceController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CampaignController;
use App\Http\Controllers\Api\CertificateController;
use App\Http\Controllers\Api\CheckInController;
use App\Http\Controllers\Api\ClubController;
use App\Http\Controllers\Api\ClubDocumentController;
use App\Http\Controllers\Api\ClubMediaController;
use App\Http\Controllers\Api\ClubMemberController;
use App\Http\Controllers\Api\DocumentFolderController;
use App\Http\Controllers\Api\EventController;
use App\Http\Controllers\Api\EventInviteController;
use App\Http\Controllers\Api\EventPersonController;
use App\Http\Controllers\Api\EventPrizeController;
use App\Http\Controllers\Api\EventSponsorController;
use App\Http\Controllers\Api\GeoController;
use App\Http\Controllers\Api\InviteController;
use App\Http\Controllers\Api\LetterController;
use App\Http\Controllers\Api\MonitorController;
use App\Http\Controllers\Api\OnlineEventController;
use App\Http\Controllers\Api\PartnershipRequestController;
use App\Http\Controllers\Api\Platform\PlatformClubController;
use App\Http\Controllers\Api\Platform\PlatformEmailController;
use App\Http\Controllers\Api\Platform\PlatformInviteController;
use App\Http\Controllers\Api\Platform\PlatformOverviewController;
use App\Http\Controllers\Api\Platform\PlatformSupportTicketController;
use App\Http\Controllers\Api\Platform\PlatformSystemController;
use App\Http\Controllers\Api\Platform\PlatformUserController;
use App\Http\Controllers\Api\PublicClubController;
use App\Http\Controllers\Api\PublicEventController;
use App\Http\Controllers\Api\PublicTicketController;
use App\Http\Controllers\Api\RegistrationController;
use App\Http\Controllers\Api\StudentProfileController;
use App\Http\Controllers\Api\TemplateController;
use App\Support\ApiResponse;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/health', fn () => ApiResponse::success([
        'status' => 'ok',
        'service' => 'SkillCrunch Campus API',
        'version' => 'v1',
        'clients' => ['web', 'ios', 'android'],
    ]));

    Route::get('/monitor', MonitorController::class);

    Route::post('/public/partnership-requests', [PartnershipRequestController::class, 'store']);
    Route::post('/public/support-tickets', [PlatformSupportTicketController::class, 'store']);

    Route::middleware('monitor.password')->prefix('ops')->group(function () {
        Route::get('/partnership-requests', [PartnershipRequestController::class, 'index']);
        Route::post('/partnership-requests/{partnershipRequest}/invite', [PartnershipRequestController::class, 'invite']);
        Route::post('/partnership-requests/{partnershipRequest}/reject', [PartnershipRequestController::class, 'reject']);
    });

    Route::middleware('monitor.password')->prefix('platform')->group(function () {
        Route::get('/overview', PlatformOverviewController::class);

        Route::get('/partnership-requests', [PartnershipRequestController::class, 'index']);
        Route::post('/partnership-requests/{partnershipRequest}/invite', [PartnershipRequestController::class, 'invite']);
        Route::post('/partnership-requests/{partnershipRequest}/reject', [PartnershipRequestController::class, 'reject']);

        Route::get('/invites', [PlatformInviteController::class, 'index']);
        Route::post('/invites', [PlatformInviteController::class, 'store']);
        Route::post('/invites/{invite}/deactivate', [PlatformInviteController::class, 'deactivate']);

        Route::get('/clubs', [PlatformClubController::class, 'index']);
        Route::patch('/clubs/{club}', [PlatformClubController::class, 'update']);

        Route::get('/users', [PlatformUserController::class, 'index']);
        Route::patch('/users/{user}', [PlatformUserController::class, 'update']);
        Route::post('/users/{user}/send-password-reset', [PlatformUserController::class, 'sendPasswordReset']);

        Route::get('/emails/recent', [PlatformEmailController::class, 'recent']);
        Route::post('/emails/send', [PlatformEmailController::class, 'send']);
        Route::get('/mailboxes', [PlatformEmailController::class, 'mailboxes']);
        Route::post('/mailboxes/compose', [PlatformEmailController::class, 'compose']);
        Route::post('/mailboxes/sync-all', [PlatformEmailController::class, 'syncAll']);
        Route::post('/mailboxes/{mailbox}/sync', [PlatformEmailController::class, 'sync']);
        Route::get('/mailboxes/{mailbox}/messages', [PlatformEmailController::class, 'messages']);
        Route::get('/mailboxes/{mailbox}/messages/{message}', [PlatformEmailController::class, 'showMessage']);
        Route::post('/mailboxes/{mailbox}/messages/{message}/reply', [PlatformEmailController::class, 'reply']);

        Route::get('/support-tickets', [PlatformSupportTicketController::class, 'index']);
        Route::post('/support-tickets/{ticket}/reply', [PlatformSupportTicketController::class, 'reply']);
        Route::post('/support-tickets/{ticket}/close', [PlatformSupportTicketController::class, 'close']);

        Route::get('/system', [PlatformSystemController::class, 'show']);
        Route::get('/system/failed-jobs', [PlatformSystemController::class, 'failedJobs']);
        Route::post('/system/failed-jobs/{id}/retry', [PlatformSystemController::class, 'retryJob']);
        Route::post('/system/failed-jobs/retry-all', [PlatformSystemController::class, 'retryAllFailed']);
    });

    Route::post('/invites/validate', [InviteController::class, 'validateCode']);
    Route::post('/auth/register-club', [AuthController::class, 'registerClub']);
    Route::post('/auth/login', [AuthController::class, 'login']);
    Route::post('/auth/forgot-password', [AuthController::class, 'forgotPassword']);
    Route::post('/auth/reset-password', [AuthController::class, 'resetPassword']);
    Route::post('/auth/join-club', [AuthController::class, 'joinClub']);
    Route::post('/auth/claim-profile', [StudentProfileController::class, 'claim']);

    Route::get('/public/clubs', [PublicClubController::class, 'index']);
    Route::get('/public/clubs/{slug}', [PublicClubController::class, 'show']);
    Route::get('/public/events/{slug}', [PublicEventController::class, 'show']);
    Route::post('/public/events/{slug}/register', [PublicEventController::class, 'register']);
    Route::get('/public/tickets/{code}', [PublicTicketController::class, 'show']);
    // Online events: ticket code → meeting link (join window only; marks attendance).
    Route::post('/public/tickets/{code}/join', [OnlineEventController::class, 'join']);
    Route::get('/public/online-events', [OnlineEventController::class, 'hub']);
    Route::get('/public/students/{slug}', [StudentProfileController::class, 'show']);
    Route::get('/public/certificates/{code}', [CertificateController::class, 'verify']);
    Route::get('/public/letters/{token}', [LetterController::class, 'preview']);
    Route::post('/public/letters/{token}/decide', [LetterController::class, 'decide']);
    Route::get('/public/attendance/{token}', [AttendanceController::class, 'lookup']);
    Route::post('/public/attendance/{token}', [AttendanceController::class, 'mark']);

    // Document vault file stream — authorised by a short-lived relative signature
    // issued from /clubs/{club}/documents/{document}/link after a membership check.
    Route::get('/documents/{document}/file', [ClubDocumentController::class, 'file'])
        ->whereNumber('document')
        ->middleware('signed:relative')
        ->name('documents.file');

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::post('/auth/logout', [AuthController::class, 'logout']);
        Route::post('/auth/logout-all', [AuthController::class, 'logoutAll']);
        Route::post('/auth/switch-club', [AuthController::class, 'switchClub']);
        Route::post('/auth/accept-invite', [AuthController::class, 'acceptInvite']);

        Route::get('/me/profile', [StudentProfileController::class, 'me']);
        Route::post('/me/profile', [StudentProfileController::class, 'update']);
        Route::post('/me/credentials', [StudentProfileController::class, 'storeCredential']);
        Route::post('/me/credentials/{credential}', [StudentProfileController::class, 'updateCredential']);
        Route::delete('/me/credentials/{credential}', [StudentProfileController::class, 'destroyCredential']);
        Route::get('/geo/search', [GeoController::class, 'search']);
        Route::post('/geo/from-url', [GeoController::class, 'fromUrl']);

        Route::get('/clubs', [ClubController::class, 'index']);
        Route::get('/clubs/{club}', [ClubController::class, 'show']);
        Route::patch('/clubs/{club}', [ClubController::class, 'update']);
        Route::get('/clubs/{club}/dashboard', [ClubController::class, 'dashboard']);
        Route::post('/clubs/{club}/media', [ClubMediaController::class, 'store']);
        Route::get('/clubs/{club}/media', [ClubMediaController::class, 'index']);
        Route::patch('/clubs/{club}/media/{mediaItem}', [ClubMediaController::class, 'update']);
        Route::delete('/clubs/{club}/media/{mediaItem}', [ClubMediaController::class, 'destroy']);
        Route::delete('/clubs/{club}/signature', [ClubMediaController::class, 'destroySignature']);

        Route::get('/clubs/{club}/members', [ClubMemberController::class, 'index']);
        Route::get('/clubs/{club}/access', [ClubMemberController::class, 'catalog']);
        Route::post('/clubs/{club}/members', [ClubMemberController::class, 'store']);
        Route::post('/clubs/{club}/members/{member}', [ClubMemberController::class, 'update']);
        Route::post('/clubs/{club}/members/{member}/approve', [ClubMemberController::class, 'approve']);
        Route::post('/clubs/{club}/members/{member}/reject', [ClubMemberController::class, 'reject']);
        Route::delete('/clubs/{club}/members/{member}', [ClubMemberController::class, 'destroy']);
        Route::get('/clubs/{club}/invites', [ClubMemberController::class, 'invites']);
        Route::post('/clubs/{club}/invites', [ClubMemberController::class, 'invite']);
        Route::delete('/clubs/{club}/invites/{invite}', [ClubMemberController::class, 'revokeInvite']);

        Route::get('/clubs/{club}/events', [EventController::class, 'index']);
        Route::post('/clubs/{club}/events', [EventController::class, 'store']);
        Route::get('/events/{event}', [EventController::class, 'show']);
        Route::post('/events/{event}', [EventController::class, 'update']);
        Route::post('/events/{event}/cover', [EventController::class, 'updateCover']);
        Route::post('/events/{event}/publish', [EventController::class, 'publish']);
        Route::post('/events/{event}/launch', [EventController::class, 'launch']);
        Route::post('/events/{event}/unpublish', [EventController::class, 'unpublish']);
        Route::post('/events/{event}/complete', [EventController::class, 'complete']);
        Route::post('/events/{event}/cancel', [EventController::class, 'cancel']);
        Route::get('/events/{event}/analytics', [EventController::class, 'analytics']);
        Route::delete('/events/{event}', [EventController::class, 'destroy']);
        Route::post('/events/{event}/staff', [EventController::class, 'addStaff']);
        Route::delete('/events/{event}/staff/{staff}', [EventController::class, 'removeStaff']);

        Route::get('/events/{event}/people', [EventPersonController::class, 'index']);
        Route::post('/events/{event}/people', [EventPersonController::class, 'store']);
        Route::post('/events/{event}/people/{person}', [EventPersonController::class, 'update']);
        Route::delete('/events/{event}/people/{person}', [EventPersonController::class, 'destroy']);

        Route::get('/events/{event}/prizes', [EventPrizeController::class, 'index']);
        Route::post('/events/{event}/prizes', [EventPrizeController::class, 'store']);
        Route::get('/events/{event}/prizes/export', [EventPrizeController::class, 'export']);
        Route::post('/events/{event}/prizes/{prize}', [EventPrizeController::class, 'update']);
        Route::delete('/events/{event}/prizes/{prize}', [EventPrizeController::class, 'destroy']);
        Route::post('/events/{event}/prizes/{prize}/winners', [EventPrizeController::class, 'assign']);
        Route::delete('/events/{event}/prizes/{prize}/winners/{winner}', [EventPrizeController::class, 'unassign']);

        Route::get('/events/{event}/sponsors', [EventSponsorController::class, 'index']);
        Route::post('/events/{event}/sponsors', [EventSponsorController::class, 'store']);
        Route::post('/events/{event}/sponsors/{sponsor}', [EventSponsorController::class, 'update']);
        Route::delete('/events/{event}/sponsors/{sponsor}', [EventSponsorController::class, 'destroy']);

        Route::get('/events/{event}/invites', [EventInviteController::class, 'index']);
        Route::post('/events/{event}/invites', [EventInviteController::class, 'store']);
        Route::delete('/events/{event}/invites/{invite}', [EventInviteController::class, 'destroy']);

        Route::get('/events/{event}/registrations', [RegistrationController::class, 'index']);
        Route::get('/events/{event}/registrations/export', [RegistrationController::class, 'export']);
        Route::post('/events/{event}/registrations/bulk', [RegistrationController::class, 'bulk']);
        Route::get('/events/{event}/registrations/{registration}', [RegistrationController::class, 'show']);
        Route::post('/events/{event}/registrations/{registration}/approve', [RegistrationController::class, 'approve']);
        Route::post('/events/{event}/registrations/{registration}/reject', [RegistrationController::class, 'reject']);
        Route::post('/events/{event}/registrations/{registration}/cancel', [RegistrationController::class, 'cancel']);
        Route::post('/events/{event}/check-in', [CheckInController::class, 'store']);
        Route::get('/events/{event}/attendance', [AttendanceController::class, 'index']);
        Route::post('/events/{event}/registrations/{registration}/certificate', [CertificateController::class, 'issue']);
        Route::post('/events/{event}/certificates', [CertificateController::class, 'issueAll']);
        Route::get('/events/{event}/certificates', [CertificateController::class, 'eventIndex']);

        Route::get('/clubs/{club}/templates', [TemplateController::class, 'index']);
        Route::post('/clubs/{club}/templates', [TemplateController::class, 'store']);
        Route::post('/clubs/{club}/templates/preview', [TemplateController::class, 'preview']);
        Route::patch('/clubs/{club}/templates/{template}', [TemplateController::class, 'update']);
        Route::post('/clubs/{club}/templates/{template}/reset', [TemplateController::class, 'reset']);
        Route::delete('/clubs/{club}/templates/{template}', [TemplateController::class, 'destroy']);

        Route::get('/clubs/{club}/campaigns', [CampaignController::class, 'index']);
        Route::post('/clubs/{club}/campaigns', [CampaignController::class, 'store']);
        Route::post('/clubs/{club}/campaigns/demo', [CampaignController::class, 'demo']);
        Route::post('/clubs/{club}/campaigns/{campaign}/send', [CampaignController::class, 'send']);
        Route::delete('/clubs/{club}/campaigns/{campaign}', [CampaignController::class, 'destroy']);

        Route::get('/clubs/{club}/certificates', [CertificateController::class, 'index']);

        Route::get('/clubs/{club}/letters', [LetterController::class, 'index']);
        Route::post('/clubs/{club}/letters', [LetterController::class, 'store']);
        Route::patch('/clubs/{club}/letters/{letter}', [LetterController::class, 'update']);
        Route::post('/clubs/{club}/letters/{letter}/send', [LetterController::class, 'send']);

        // Document vault: any active member views + uploads; documents.manage does the rest.
        Route::get('/clubs/{club}/documents', [ClubDocumentController::class, 'index']);
        Route::post('/clubs/{club}/documents', [ClubDocumentController::class, 'store']);
        Route::patch('/clubs/{club}/documents/{document}', [ClubDocumentController::class, 'update'])->whereNumber('document');
        Route::delete('/clubs/{club}/documents/{document}', [ClubDocumentController::class, 'destroy'])->whereNumber('document');
        Route::post('/clubs/{club}/documents/{document}/restore', [ClubDocumentController::class, 'restore'])->whereNumber('document');
        Route::delete('/clubs/{club}/documents/{document}/purge', [ClubDocumentController::class, 'purge'])->whereNumber('document');
        Route::get('/clubs/{club}/documents/{document}/link', [ClubDocumentController::class, 'link'])->whereNumber('document');
        Route::post('/clubs/{club}/document-folders', [DocumentFolderController::class, 'store']);
        Route::patch('/clubs/{club}/document-folders/{folder}', [DocumentFolderController::class, 'update']);
        Route::delete('/clubs/{club}/document-folders/{folder}', [DocumentFolderController::class, 'destroy']);
    });
});
