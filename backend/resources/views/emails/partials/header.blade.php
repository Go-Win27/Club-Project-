@php
  $theme = \App\Support\EmailBrand::theme();
  $accent = \App\Support\EmailBrand::normalizeHex(
      is_string($accent ?? null) && trim((string) $accent) !== '' ? (string) $accent : $theme['accent'],
      $theme['accent'],
  );
  $clubName = trim((string) ($clubName ?? 'SkillCrunch Campus')) ?: 'SkillCrunch Campus';
  $clubInitials = trim((string) ($clubInitials ?? '')) ?: \App\Support\EmailBrand::initials($clubName);
  $badgeRadius = $theme['badge_radius'];
  $font = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  $badgeStyle = 'width:36px;height:36px;background-color:'.e($accent).';border-radius:'.e($badgeRadius).';color:#ffffff;font-size:13px;font-weight:700;line-height:36px;text-align:center;font-family:'.$font.';';
  $badgeAttrs = 'align="center" valign="middle" bgcolor="'.e($accent).'" width="36" height="36" style="'.$badgeStyle.'"';
  $logoImgAttrs = 'width="36" height="36" border="0" style="display:block;width:36px;height:36px;border:0;border-radius:'.e($badgeRadius).';"';
  $clubNameAttrs = 'class="email-ink" style="font-size:15px;font-weight:700;line-height:1.25;color:'.e($theme['ink']).';letter-spacing:-0.01em;"';
  $platformAttrs = 'class="email-muted" style="margin-top:2px;font-size:12px;line-height:1.35;color:'.e($theme['muted']).';font-weight:500;"';
  $logoSrc = null;
  if (! empty($clubLogoPath) && is_string($clubLogoPath) && is_file($clubLogoPath)) {
      if (isset($message) && is_object($message) && method_exists($message, 'embed')) {
          $logoSrc = $message->embed($clubLogoPath);
      } else {
          $mime = @mime_content_type($clubLogoPath) ?: 'image/png';
          $logoSrc = 'data:'.$mime.';base64,'.base64_encode((string) file_get_contents($clubLogoPath));
      }
  } elseif (! empty($clubLogoUrl)) {
      $logoSrc = $clubLogoUrl;
  }
@endphp
<tr>
  <td style="padding:0 0 24px 0;">
    <table role="presentation" border="0" cellspacing="0" cellpadding="0" width="100%">
      <tr>
        <td valign="middle" width="36" style="width:36px;padding:0;">
          @if($logoSrc)
            <img src="{{ $logoSrc }}" alt="{{ $clubName }}" {!! $logoImgAttrs !!}>
          @else
            <table role="presentation" border="0" cellspacing="0" cellpadding="0" width="36" height="36" style="width:36px;height:36px;">
              <tr>
                <td {!! $badgeAttrs !!}>{{ $clubInitials }}</td>
              </tr>
            </table>
          @endif
        </td>
        <td valign="middle" style="padding:0 0 0 10px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
          <div {!! $clubNameAttrs !!}>
            {{ $clubName }}
          </div>
          @if(strcasecmp($clubName, 'SkillCrunch Campus') !== 0)
            <div {!! $platformAttrs !!}>
              SkillCrunch Campus
            </div>
          @endif
        </td>
      </tr>
    </table>
  </td>
</tr>
