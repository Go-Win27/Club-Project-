<?php

namespace Database\Factories;

use App\Models\PartnershipRequest;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<PartnershipRequest>
 */
class PartnershipRequestFactory extends Factory
{
    protected $model = PartnershipRequest::class;

    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'phone' => fake()->numerify('+91##########'),
            'club_name' => fake()->words(3, true).' Club',
            'college_name' => fake()->company().' College',
            'social_url' => fake()->optional(0.4)->url(),
            'status' => PartnershipRequest::STATUS_PENDING,
            'notes' => null,
            'ip' => '127.0.0.1',
            'user_agent' => 'PHPUnit',
        ];
    }

    public function inviteSent(): static
    {
        return $this->state(fn () => [
            'status' => PartnershipRequest::STATUS_INVITE_SENT,
        ]);
    }

    public function onboarded(): static
    {
        return $this->state(fn () => [
            'status' => PartnershipRequest::STATUS_ONBOARDED,
        ]);
    }

    public function rejected(): static
    {
        return $this->state(fn () => [
            'status' => PartnershipRequest::STATUS_REJECTED,
        ]);
    }
}
