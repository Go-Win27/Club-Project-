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
  $html = \App\Support\EmailHtml::resolveLocationPins($html ?? '', $message ?? null);
  $previewText = $preview_text ?? ($clubName.' via SkillCrunch Campus');
  $documentTitle = $clubName;
@endphp
@include('emails.partials.document')
