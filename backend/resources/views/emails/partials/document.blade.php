{{-- Shared outbound email document chrome (used by html + simple). --}}
@php
  /** @var array<string, string> $theme */
  $font = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  $bodyAttrs = 'class="email-bg" style="margin:0;padding:0;background-color:'.e($theme['canvas']).';font-family:'.$font.';color:'.e($theme['ink']).';-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;"';
  $previewAttrs = 'style="display:none;max-height:0;overflow:hidden;font-size:1px;line-height:1px;color:'.e($theme['canvas']).';opacity:0;"';
  $shellBgAttrs = 'role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" class="email-bg" style="background-color:'.e($theme['canvas']).';width:100%;"';
  $cardAttrs = 'role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" class="email-card" style="max-width:560px;width:100%;background-color:'.e($theme['surface']).';border:1px solid '.e($theme['line']).';border-radius:'.e($theme['card_radius']).';overflow:hidden;"';
  $bodyCellAttrs = 'class="email-body" style="padding:4px 0 0 0;font-size:15px;line-height:1.6;color:'.e($theme['body']).';font-family:'.$font.';"';
@endphp
<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="x-apple-disable-message-reformatting">
  <title>{{ $documentTitle }}</title>
  @include('emails.partials.styles', ['accent' => $accent])
</head>
<body {!! $bodyAttrs !!}>
  <div {!! $previewAttrs !!}>{{ $previewText }}&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;&#847;&zwnj;&nbsp;</div>
  <table {!! $shellBgAttrs !!}>
    <tr>
      <td align="center" class="email-shell" style="padding:36px 20px 44px 20px;">
        <!--[if mso]><table role="presentation" border="0" cellspacing="0" cellpadding="0" width="560"><tr><td><![endif]-->
        <table {!! $cardAttrs !!}>
          <tr>
            <td class="email-pad" style="padding:40px 44px 36px 44px;">
              <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="width:100%;">
                @include('emails.partials.header', compact('clubName', 'clubLogoUrl', 'clubLogoPath', 'clubInitials', 'accent'))
                <tr>
                  <td {!! $bodyCellAttrs !!}>
                    {!! $html !!}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          @include('emails.partials.footer', [
            'clubName' => $clubName,
            'homeUrl' => $homeUrl,
            'footer_tone' => $footer_tone ?? 'transactional',
            'from_address' => $from_address ?? null,
            'reply_to_address' => $reply_to_address ?? null,
            'reply_to_club_name' => $reply_to_club_name ?? null,
          ])
        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>
