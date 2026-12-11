<?php

namespace App\Http\Requests\Partnership;

use Illuminate\Foundation\Http\FormRequest;

class StorePartnershipRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'email' => ['required', 'email', 'max:190'],
            // E.164-style international number from the country picker (+ and 8–15 digits).
            'phone' => ['required', 'string', 'max:20', 'regex:/^\+[1-9]\d{7,14}$/'],
            'club_name' => ['required', 'string', 'min:2', 'max:160'],
            'college_name' => ['required', 'string', 'min:2', 'max:190'],
            'social_url' => ['nullable', 'url', 'max:500'],
            // Honeypot — bots fill this; humans leave empty.
            'website' => ['nullable', 'max:0'],
        ];
    }

    public function messages(): array
    {
        return [
            'phone.regex' => 'Enter a valid phone number with country code.',
            'website.max' => 'Unable to submit this request.',
        ];
    }
}
