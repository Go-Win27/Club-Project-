<?php

namespace App\Http\Requests\Club;

use Illuminate\Foundation\Http\FormRequest;

class UpdateClubRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['sometimes', 'string', 'max:160'],
            'college_name' => ['nullable', 'string', 'max:160'],
            'description' => ['nullable', 'string', 'max:4000'],
            'tagline' => ['nullable', 'string', 'max:180'],
            'signature_name' => ['nullable', 'string', 'max:120'],
            'signature_title' => ['nullable', 'string', 'max:120'],
            'signature_mode' => ['nullable', 'string', 'in:upload,styled'],
            'signature_style' => ['nullable', 'string', 'max:40'],
            'website' => ['nullable', 'url', 'max:255'],
            'contact_email' => ['nullable', 'email', 'max:255'],
            'is_public' => ['sometimes', 'boolean'],
            'socials' => ['sometimes', 'array'],
            'socials.instagram' => ['nullable', 'string', 'max:255'],
            'socials.linkedin' => ['nullable', 'string', 'max:255'],
            'socials.twitter' => ['nullable', 'string', 'max:255'],
            'socials.youtube' => ['nullable', 'string', 'max:255'],
            'socials.discord' => ['nullable', 'string', 'max:255'],
            'socials.whatsapp' => ['nullable', 'string', 'max:255'],
        ];
    }
}
