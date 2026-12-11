<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Spatie\Permission\PermissionRegistrar;
use Symfony\Component\HttpFoundation\Response;

class SetPermissionsClubContext
{
    public function handle(Request $request, Closure $next): Response
    {
        $clubId = $request->header('X-Club-Id');

        if (! $clubId) {
            $club = $request->route('club');
            if (is_object($club) && isset($club->id)) {
                $clubId = $club->id;
            } elseif (is_numeric($club)) {
                $clubId = $club;
            }
        }

        if (! $clubId) {
            foreach (['event', 'letter', 'campaign', 'template'] as $param) {
                $model = $request->route($param);
                if (is_object($model) && isset($model->club_id)) {
                    $clubId = $model->club_id;
                    break;
                }
            }
        }

        if ($clubId) {
            app(PermissionRegistrar::class)->setPermissionsTeamId((int) $clubId);
        }

        return $next($request);
    }
}
