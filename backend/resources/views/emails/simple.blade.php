@php
  $viewData = get_defined_vars();
  if (isset($__data) && is_array($__data)) {
      $viewData = array_merge($viewData, $__data);
  }
  $brand = (isset($brand) && is_array($brand) && $brand !== [])
      ? ($brand + \App\Support\EmailBrand::for(null))
      : \App\Support\EmailBrand::resolve($viewData);
  $theme = \App\Support\EmailBrand::theme();
  $passedAccent = isset($accent) && is_string($accent) && trim($accent) !== '' ? $accent : null;
  $accent = \App\Support\EmailBrand::normalizeHex(
      $passedAccent ?? ($brand['accent'] ?? $theme['accent']),
      $theme['accent'],
  );
  $clubName = ($brand['club_name'] ?? null) ?: 'SkillCrunch Campus';
  $clubInitials = $brand['club_initials'] ?? 'SC';
  $clubLogoUrl = $brand['club_logo_url'] ?? null;
  if ($clubLogoUrl && ! \App\Support\MediaUrl::isEmailSafeUrl($clubLogoUrl)) {
      $clubLogoUrl = null;
  }
  $clubLogoPath = $brand['club_logo_path'] ?? null;
  $homeUrl = \App\Support\FrontendUrl::make('/');
  $eyebrow = $eyebrow ?? '';
  $title = $title ?? 'Notification';
  $body = $body ?? '';
  $ctaUrl = $ctaUrl ?? null;
  $ctaLabel = $ctaLabel ?? 'Open';
  $secondaryLabel = $secondaryLabel ?? '';
  $secondaryUrl = $secondaryUrl ?? '';
  $previewText = $preview_text ?? (trim((string) $title) !== '' ? (string) $title : ($clubName.' via SkillCrunch Campus'));
  $html = (($body_mode ?? '') === 'mailbox')
      ? \App\Support\EmailHtml::mailboxNotice(
          (string) $body,
          (string) ($ctaUrl ? $ctaLabel : ''),
          (string) ($ctaUrl ?? ''),
          $accent,
          (string) $secondaryLabel,
          (string) $secondaryUrl,
      )
      : \App\Support\EmailHtml::notice(
          (string) $eyebrow,
          (string) $title,
          (string) $body,
          (string) ($ctaUrl ? $ctaLabel : ''),
          (string) ($ctaUrl ?? ''),
          $accent,
          (string) $secondaryLabel,
          (string) $secondaryUrl,
      );
  $documentTitle = trim((string) ($title ?: ($preview_text ?? 'SkillCrunch Campus')));
@endphp
@include('emails.partials.document')
