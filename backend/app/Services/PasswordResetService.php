<?php

namespace App\Services;

use App\Models\Club;
use App\Models\User;
use App\Support\ClubAccess;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Spatie\Permission\PermissionRegistrar;

class PasswordResetService
{
    public function createToken(User $user): string
    {
        $token = Str::random(64);

        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => strtolower($user->email)],
            ['token' => Hash::make($token), 'created_at' => now()]
        );

        return $token;
    }

    public function consume(string $email, string $token): User
    {
        $email = strtolower($email);
        $row = DB::table('password_reset_tokens')->where('email', $email)->first();

        if (! $row || ! Hash::check($token, $row->token)) {
            throw ValidationException::withMessages([
                'token' => ['This reset link is invalid or expired.'],
            ]);
        }

        $expireMinutes = (int) config('auth.passwords.users.expire', 60);
        if ($row->created_at && Carbon::parse($row->created_at)->lt(now()->subMinutes($expireMinutes))) {
            DB::table('password_reset_tokens')->where('email', $email)->delete();
            throw ValidationException::withMessages([
                'token' => ['This reset link has expired. Request a new one.'],
            ]);
        }

        $user = User::where('email', $email)->firstOrFail();
        DB::table('password_reset_tokens')->where('email', $email)->delete();

        return $user;
    }

    /**
     * @return array{
     *     user: User,
     *     club: Club|null,
     *     clubs: Collection<int, Club>,
     *     active_club_id: int|null,
     *     token: string|null,
     *     token_type: string,
     *     roles: Collection<int, string>,
     *     permissions: Collection<int, string>
     * }
     */
    public function sessionFor(User $user, string $tokenName, bool $createToken = true): array
    {
        $clubs = $user->clubs()->wherePivot('membership_status', 'active')->get();
        $club = ClubAccess::preferredClub($user, $clubs);

        if ($club) {
            app(PermissionRegistrar::class)->setPermissionsTeamId($club->id);
        } else {
            app(PermissionRegistrar::class)->setPermissionsTeamId(null);
        }

        return [
            'user' => $user,
            'club' => $club,
            'clubs' => $clubs,
            'active_club_id' => $club?->id,
            'token' => $createToken ? $user->createToken($tokenName)->plainTextToken : null,
            'token_type' => 'Bearer',
            'roles' => $user->getRoleNames()->values(),
            'permissions' => $user->getAllPermissions()->pluck('name')->values(),
        ];
    }
}
