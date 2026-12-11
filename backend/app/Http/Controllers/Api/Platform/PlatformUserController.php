<?php

namespace App\Http\Controllers\Api\Platform;

use App\Http\Controllers\Controller;
use App\Mail\PasswordResetMail;
use App\Models\User;
use App\Services\PasswordResetService;
use App\Support\ApiResponse;
use App\Support\TransactionalMail;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PlatformUserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));
        $status = $request->query('status');

        $query = User::query()->latest('id');

        if ($q !== '') {
            $query->where(function ($builder) use ($q) {
                $builder->where('name', 'like', "%{$q}%")
                    ->orWhere('email', 'like', "%{$q}%")
                    ->orWhere('phone', 'like', "%{$q}%")
                    ->orWhere('college_name', 'like', "%{$q}%");
            });
        }

        if (is_string($status) && $status !== '' && $status !== 'all') {
            $query->where('status', $status);
        }

        $items = $query->limit(100)->get()->map(fn (User $user) => [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'college_name' => $user->college_name,
            'status' => $user->status,
            'slug' => $user->slug,
            'last_login_at' => $user->last_login_at?->toIso8601String(),
            'created_at' => $user->created_at?->toIso8601String(),
        ]);

        return ApiResponse::success(['items' => $items]);
    }

    public function update(Request $request, User $user): JsonResponse
    {
        $data = $request->validate([
            'status' => ['required', 'string', 'in:active,inactive,suspended'],
        ]);

        $user->update(['status' => $data['status']]);

        return ApiResponse::success([
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'status' => $user->status,
        ], 'User updated.');
    }

    public function sendPasswordReset(User $user, PasswordResetService $resets): JsonResponse
    {
        if ($user->status !== 'active') {
            return ApiResponse::error('Only active users can receive a password reset.', 422);
        }

        $token = $resets->createToken($user);
        TransactionalMail::send($user->email, new PasswordResetMail($user, $token));

        return ApiResponse::success(null, 'Password reset email sent.');
    }
}
