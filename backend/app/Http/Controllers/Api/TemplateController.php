<?php

namespace App\Http\Controllers\Api;

use App\Enums\Permission;
use App\Http\Controllers\Api\Concerns\AuthorizesClubAccess;
use App\Http\Controllers\Controller;
use App\Models\Club;
use App\Models\Event;
use App\Models\Template;
use App\Services\DefaultTemplateService;
use App\Services\EmailRenderService;
use App\Services\MergeTagService;
use App\Support\ApiResponse;
use App\Support\ClubSocials;
use App\Support\EmailHtml;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Throwable;

class TemplateController extends Controller
{
    use AuthorizesClubAccess;

    public function index(Request $request, Club $club): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, [
            Permission::TemplatesManage->value,
            Permission::EmailsSend->value,
            Permission::CertificatesIssue->value,
            Permission::LettersCreate->value,
        ])) {
            return $denied;
        }

        try {
            app(DefaultTemplateService::class)->seedForClub($club, $request->user());
        } catch (Throwable $e) {
            // Never blank Emails/Templates/Letters because seeding raced or timed out.
            report($e);
        }

        $query = $club->templates()->orderBy('type')->orderBy('name');
        if ($type = $request->string('type')->toString()) {
            $query->where('type', $type);
        }

        return ApiResponse::success($query->get());
    }

    public function store(Request $request, Club $club): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::TemplatesManage->value)) {
            return $denied;
        }

        $data = $this->validatedPayload($request, creating: true);
        $data = $this->compilePayload($data);

        $template = Template::create([
            ...$data,
            'club_id' => $club->id,
            'updated_by' => $request->user()->id,
        ]);

        return ApiResponse::success($template, 'Template saved.', 201);
    }

    public function update(Request $request, Club $club, Template $template): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::TemplatesManage->value)) {
            return $denied;
        }
        abort_unless($template->club_id === $club->id, 404);

        $data = $this->compilePayload($this->validatedPayload($request, creating: false));

        $template->update([...$data, 'updated_by' => $request->user()->id]);

        return ApiResponse::success($template->fresh(), 'Template updated.');
    }

    public function reset(Request $request, Club $club, Template $template, DefaultTemplateService $defaults): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::TemplatesManage->value)) {
            return $denied;
        }
        abort_unless($template->club_id === $club->id, 404);

        $definition = $defaults->definitionFor($template);
        if (! $definition) {
            return ApiResponse::error('This template has no default to restore.', 422, null, 'VALIDATION_ERROR');
        }

        return ApiResponse::success(
            $defaults->applyDefinition($template, $definition, $request->user()),
            'Template restored to the default.',
        );
    }

    public function destroy(Request $request, Club $club, Template $template): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, Permission::TemplatesManage->value)) {
            return $denied;
        }
        abort_unless($template->club_id === $club->id, 404);
        abort_if($template->is_default, 422, 'Starter templates cannot be deleted. Duplicate them instead.');
        $template->delete();

        return ApiResponse::success(null, 'Template deleted.');
    }

    /**
     * Render the exact HTML document that would be sent (emails/html shell + compose).
     */
    public function preview(Request $request, Club $club, EmailRenderService $renderer, MergeTagService $mergeTags): JsonResponse
    {
        if ($denied = $this->authorizeClub($request, $club, [
            Permission::TemplatesManage->value,
            Permission::EmailsSend->value,
            Permission::CertificatesIssue->value,
        ])) {
            return $denied;
        }

        $data = $request->validate([
            'template_id' => ['nullable', 'integer'],
            'event_id' => ['nullable', 'integer'],
            'subject' => ['nullable', 'string', 'max:180'],
            'body_html' => ['nullable', 'string'],
            'theme' => ['nullable', 'array'],
            'theme.group' => ['nullable', 'string', 'max:40'],
            'theme.accent' => ['nullable', 'string', 'max:9'],
            'theme.eyebrow' => ['nullable', 'string', 'max:120'],
            'theme.heading' => ['nullable', 'string', 'max:180'],
            'theme.intro' => ['nullable', 'string', 'max:2000'],
            'theme.body' => ['nullable', 'string', 'max:8000'],
            'theme.cta_label' => ['nullable', 'string', 'max:80'],
            'theme.cta_url' => ['nullable', 'string', 'max:240'],
            'theme.secondary_label' => ['nullable', 'string', 'max:80'],
            'theme.secondary_url' => ['nullable', 'string', 'max:240'],
            'theme.google_calendar_url' => ['nullable', 'string', 'max:500'],
            'theme.show_details' => ['nullable', 'boolean'],
            'vars' => ['nullable', 'array'],
        ]);

        $template = null;
        if (! empty($data['template_id'])) {
            $template = Template::query()
                ->where('club_id', $club->id)
                ->where('id', $data['template_id'])
                ->firstOrFail();
        }

        $event = null;
        if (! empty($data['event_id'])) {
            $event = Event::query()
                ->where('club_id', $club->id)
                ->where('id', $data['event_id'])
                ->first();
        }

        $theme = array_key_exists('theme', $data)
            ? (is_array($data['theme'] ?? null) ? $data['theme'] : null)
            : ($template?->theme);
        $bodyHtml = array_key_exists('body_html', $data)
            ? ($data['body_html'] ?? null)
            : $template?->body_html;
        $subject = (string) ($data['subject'] ?? $template?->subject ?? 'SkillCrunch Campus');

        $vars = $mergeTags->eventVars(is_array($data['vars'] ?? null) ? $data['vars'] : []);
        if ($event) {
            $vars = array_merge($vars, $mergeTags->eventVars([
                'event_name' => $event->title ?? '',
                'venue' => $event->venue ?? '',
                'club_name' => $club->name ?? '',
            ]));
        }

        // Real club social links, with explicit preview vars kept on top when provided.
        $vars = array_merge(
            $vars,
            ClubSocials::vars($club),
            is_array($data['vars'] ?? null) ? $data['vars'] : [],
        );

        $html = $renderer->renderDocument($club, $subject, $theme, $bodyHtml, $vars, $event);

        return ApiResponse::success([
            'html' => $html,
            'subject' => trim(strip_tags($mergeTags->render($subject, $vars))) ?: $subject,
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function validatedPayload(Request $request, bool $creating): array
    {
        $nameRule = $creating ? ['required', 'string', 'max:160'] : ['sometimes', 'string', 'max:160'];
        $bodyRule = $creating ? ['required_without:theme', 'nullable', 'string'] : ['sometimes', 'nullable', 'string'];

        return $request->validate([
            'type' => [$creating ? 'required' : 'sometimes', 'in:email,letter,certificate'],
            'name' => $nameRule,
            'subject' => ['nullable', 'string', 'max:180'],
            'body_html' => $bodyRule,
            'theme' => ['nullable', 'array'],
            'theme.group' => ['nullable', 'string', 'max:40'],
            'theme.accent' => ['nullable', 'string', 'max:9'],
            'theme.eyebrow' => ['nullable', 'string', 'max:120'],
            'theme.heading' => ['nullable', 'string', 'max:180'],
            'theme.intro' => ['nullable', 'string', 'max:2000'],
            'theme.body' => ['nullable', 'string', 'max:8000'],
            'theme.cta_label' => ['nullable', 'string', 'max:80'],
            'theme.cta_url' => ['nullable', 'string', 'max:240'],
            'theme.secondary_label' => ['nullable', 'string', 'max:80'],
            'theme.secondary_url' => ['nullable', 'string', 'max:240'],
            'theme.google_calendar_url' => ['nullable', 'string', 'max:500'],
            'theme.show_details' => ['nullable', 'boolean'],
            'is_default' => ['sometimes', 'boolean'],
        ]);
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function compilePayload(array $data): array
    {
        $defaults = app(DefaultTemplateService::class);
        $renderer = app(EmailRenderService::class);

        if (isset($data['theme']) && is_array($data['theme'])) {
            if ($defaults->hasInvitationTheme($data['theme'])) {
                $data['theme'] = $renderer->normalizeTheme($data['theme']);
                // Theme is source of truth — always recompose so DB matches send path.
                $data['body_html'] = EmailHtml::compose($data['theme']);
            } else {
                $data['theme']['accent'] = EmailHtml::hex((string) ($data['theme']['accent'] ?? ''));
                $data['theme']['show_details'] = (bool) ($data['theme']['show_details'] ?? false);
                if (blank($data['body_html'] ?? null)) {
                    $data['body_html'] = EmailHtml::compose($data['theme']);
                }
            }
        }

        if (isset($data['subject']) || isset($data['theme']) || isset($data['body_html'])) {
            $data['merge_fields'] = EmailHtml::mergeFieldsFrom(
                (string) ($data['subject'] ?? ''),
                is_array($data['theme'] ?? null) ? $data['theme'] : [],
                (string) ($data['body_html'] ?? ''),
            );
        }

        return $data;
    }
}
