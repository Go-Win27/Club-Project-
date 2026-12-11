<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\Certificate;
use App\Models\Club;
use App\Models\ClubMember;
use App\Models\EmailCampaign;
use App\Models\EmailMessage;
use App\Models\Event;
use App\Models\InviteLink;
use App\Models\Letter;
use App\Models\Registration;
use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Throwable;

class MonitorController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $provided = (string) ($request->header('X-Monitor-Password')
            ?? $request->query('password')
            ?? '');
        $expected = (string) config('campus.monitor_password');

        if ($expected === '' || ! hash_equals($expected, $provided)) {
            return ApiResponse::error('Unauthorized.', 401, null, 'MONITOR_UNAUTHORIZED');
        }

        $checks = [];
        $dbOk = false;
        $dbDetail = 'unreachable';

        try {
            DB::select('select 1 as ok');
            $dbOk = true;
            $dbDetail = DB::connection()->getDriverName().' connected';
        } catch (Throwable $e) {
            $dbDetail = $e->getMessage();
        }

        $checks[] = $this->check('database', 'Database', $dbOk, $dbDetail);
        $checks[] = $this->check('app', 'Application', true, config('app.env').' · debug '.(config('app.debug') ? 'on' : 'off'));
        $checks[] = $this->check(
            'mail',
            'Mail config',
            filled(config('mail.mailers.smtp.username')) && filled(config('mail.mailers.smtp.password')),
            (string) config('mail.mailers.smtp.host').' as '.(string) config('mail.from.address')
        );
        $checks[] = $this->check(
            'queue',
            'Queue',
            filled(config('queue.default')),
            (string) config('queue.default')
        );
        $checks[] = $this->check(
            'frontend_url',
            'Frontend URL',
            filled(config('campus.frontend_url')),
            (string) (config('campus.frontend_url') ?: 'unset')
        );
        $checks[] = $this->check(
            'storage_link',
            'Storage link',
            is_link(public_path('storage')) || file_exists(public_path('storage')),
            is_link(public_path('storage')) ? 'public/storage → linked' : (file_exists(public_path('storage')) ? 'present' : 'missing')
        );

        $metrics = [
            'clubs' => 0,
            'clubs_public' => 0,
            'users' => 0,
            'members_active' => 0,
            'members_pending' => 0,
            'events' => 0,
            'events_published' => 0,
            'events_draft' => 0,
            'events_upcoming' => 0,
            'registrations' => 0,
            'registrations_pending' => 0,
            'registrations_confirmed' => 0,
            'registrations_waitlisted' => 0,
            'registrations_cancelled' => 0,
            'checkins' => 0,
            'attendances' => 0,
            'certificates' => 0,
            'emails_campaigns_sent' => 0,
            'emails_messages' => 0,
            'letters' => 0,
            'letters_pending' => 0,
            'invite_links' => 0,
            'jobs_pending' => 0,
            'jobs_failed' => 0,
        ];

        $clubs = [];
        $series = [];
        $funnel = [];

        if ($dbOk) {
            $metrics['clubs'] = Club::query()->count();
            $metrics['clubs_public'] = Club::query()->where('is_public', true)->count();
            $metrics['users'] = User::query()->count();
            $metrics['members_active'] = ClubMember::query()->where('membership_status', 'active')->count();
            $metrics['members_pending'] = ClubMember::query()->where('membership_status', 'pending')->count();
            $metrics['events'] = Event::query()->count();
            $metrics['events_published'] = Event::query()->where('status', 'published')->count();
            $metrics['events_draft'] = Event::query()->where('status', 'draft')->count();
            $metrics['events_upcoming'] = Event::query()
                ->where('status', 'published')
                ->where('starts_at', '>=', now())
                ->count();
            $metrics['registrations'] = Registration::query()->count();
            $metrics['registrations_pending'] = Registration::query()->where('status', 'pending')->count();
            $metrics['registrations_confirmed'] = Registration::query()->where('status', 'confirmed')->count();
            $metrics['registrations_waitlisted'] = Registration::query()->where('status', 'waitlisted')->count();
            $metrics['registrations_cancelled'] = Registration::query()->where('status', 'cancelled')->count();
            $metrics['checkins'] = Registration::query()->whereNotNull('checked_in_at')->count();
            $metrics['attendances'] = Attendance::query()->count();
            $metrics['certificates'] = Certificate::query()->count();
            $metrics['emails_campaigns_sent'] = EmailCampaign::query()->where('status', 'sent')->count();
            $metrics['emails_messages'] = EmailMessage::query()->count();
            $metrics['letters'] = Letter::query()->count();
            $metrics['letters_pending'] = Letter::query()->whereIn('status', ['sent', 'draft'])->count();
            $metrics['invite_links'] = InviteLink::query()->count();

            if (Schema::hasTable('jobs')) {
                $metrics['jobs_pending'] = (int) DB::table('jobs')->count();
            }
            if (Schema::hasTable('failed_jobs')) {
                $metrics['jobs_failed'] = (int) DB::table('failed_jobs')->count();
            }

            $clubs = Club::query()
                ->withCount([
                    'memberships as members_count' => fn ($q) => $q->where('membership_status', 'active'),
                    'events as events_count',
                ])
                ->orderByDesc('id')
                ->limit(25)
                ->get(['id', 'name', 'slug', 'status', 'is_public', 'college_name', 'created_at'])
                ->map(fn (Club $club) => [
                    'id' => $club->id,
                    'name' => $club->name,
                    'slug' => $club->slug,
                    'status' => $club->status,
                    'is_public' => (bool) $club->is_public,
                    'college_name' => $club->college_name,
                    'members_count' => (int) $club->members_count,
                    'events_count' => (int) $club->events_count,
                    'created_at' => $club->created_at?->toIso8601String(),
                ])
                ->all();

            for ($i = 13; $i >= 0; $i--) {
                $day = now()->startOfDay()->subDays($i);
                $series[] = [
                    'date' => $day->toDateString(),
                    'clubs' => Club::query()->whereDate('created_at', $day)->count(),
                    'registrations' => Registration::query()->whereDate('created_at', $day)->count(),
                    'checkins' => Registration::query()->whereDate('checked_in_at', $day)->count(),
                ];
            }

            $funnel = [
                ['id' => 'visitors_frontend', 'label' => 'A · Frontend live', 'count' => null, 'hint' => 'Checked in browser'],
                ['id' => 'api_health', 'label' => 'B · API health', 'count' => null, 'hint' => 'Checked in browser'],
                ['id' => 'clubs', 'label' => 'C · Clubs registered', 'count' => $metrics['clubs']],
                ['id' => 'members', 'label' => 'D · Active members', 'count' => $metrics['members_active']],
                ['id' => 'events', 'label' => 'E · Events created', 'count' => $metrics['events']],
                ['id' => 'published', 'label' => 'F · Events published', 'count' => $metrics['events_published']],
                ['id' => 'registrations', 'label' => 'G · Registrations', 'count' => $metrics['registrations']],
                ['id' => 'confirmed', 'label' => 'H · Confirmed tickets', 'count' => $metrics['registrations_confirmed']],
                ['id' => 'checkins', 'label' => 'I · Check-ins', 'count' => $metrics['checkins']],
                ['id' => 'certificates', 'label' => 'J · Certificates', 'count' => $metrics['certificates']],
                ['id' => 'emails', 'label' => 'K · Email campaigns sent', 'count' => $metrics['emails_campaigns_sent']],
                ['id' => 'letters', 'label' => 'L · Letters', 'count' => $metrics['letters']],
            ];
        }

        $allOk = collect($checks)->every(fn (array $c) => $c['ok']);

        return ApiResponse::success([
            'status' => $allOk ? 'ok' : 'degraded',
            'generated_at' => now()->toIso8601String(),
            'checks' => $checks,
            'metrics' => $metrics,
            'funnel' => $funnel,
            'series' => $series,
            'clubs' => $clubs,
            'config' => [
                'app_name' => config('app.name'),
                'app_env' => config('app.env'),
                'app_debug' => (bool) config('app.debug'),
                'app_url' => config('app.url'),
                'frontend_url' => config('campus.frontend_url'),
                'mail_from' => config('mail.from.address'),
                'queue' => config('queue.default'),
                'cache' => config('cache.default'),
                'php' => PHP_VERSION,
                'laravel' => app()->version(),
            ],
        ]);
    }

    /** @return array{id: string, label: string, ok: bool, detail: string} */
    private function check(string $id, string $label, bool $ok, string $detail): array
    {
        return [
            'id' => $id,
            'label' => $label,
            'ok' => $ok,
            'detail' => $detail,
        ];
    }
}
