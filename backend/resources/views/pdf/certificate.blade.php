<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>
        @page { size: A4 landscape; margin: 0; }
        * { box-sizing: border-box; }
        html, body {
            margin: 0;
            padding: 0;
        }
        body {
            font-family: DejaVu Sans, sans-serif;
            color: #1a1d2e;
        }
        .page {
            position: relative;
            width: 841.89pt;
            height: 595.28pt;
        }
        .border-outer {
            position: absolute;
            top: 18pt;
            left: 18pt;
            right: 18pt;
            bottom: 18pt;
            border: 2.5pt solid #2a378a;
            border-radius: 8pt;
        }
        .border-inner {
            position: absolute;
            top: 24pt;
            left: 24pt;
            right: 24pt;
            bottom: 24pt;
            border: 1pt solid #c5cce8;
            border-radius: 5pt;
        }
        .top {
            position: absolute;
            top: 42pt;
            left: 56pt;
            right: 56pt;
            text-align: center;
        }
        .main {
            position: absolute;
            top: 155pt;
            left: 64pt;
            right: 64pt;
            text-align: center;
        }
        .bottom {
            position: absolute;
            bottom: 40pt;
            left: 56pt;
            right: 56pt;
            text-align: center;
        }
        .brand {
            color: #2a378a;
            font-size: 9pt;
            letter-spacing: 2.4pt;
            text-transform: uppercase;
            font-weight: bold;
            margin: 0 0 12pt;
        }
        .issuer-table {
            margin: 0 auto;
        }
        .issuer-table td {
            vertical-align: middle;
            text-align: left;
            padding: 0;
        }
        .logo-wrap {
            width: 28pt;
            height: 28pt;
            padding: 0;
        }
        .logo-spacer {
            width: 10pt;
            height: 1pt;
            padding: 0;
            font-size: 1pt;
            line-height: 1pt;
        }
        .logo {
            width: 28pt;
            height: 28pt;
            display: block;
        }
        .logo-fallback {
            width: 28pt;
            height: 28pt;
            border-radius: 6pt;
            background: #2a378a;
            color: #ffffff;
            font-size: 12pt;
            font-weight: bold;
            line-height: 28pt;
            text-align: center;
        }
        .club-name {
            font-size: 16pt;
            font-weight: bold;
            margin: 0;
            color: #1a1d2e;
            letter-spacing: -0.3pt;
            line-height: 1.1;
        }
        .muted {
            color: #6b7190;
            font-size: 9.5pt;
            margin: 2pt 0 0;
            letter-spacing: 0.2pt;
            font-weight: bold;
        }
        .ornament {
            width: 48pt;
            height: 2.5pt;
            background: #2a378a;
            margin: 0 auto 14pt;
        }
        h1 {
            font-size: 28pt;
            margin: 0 0 14pt;
            letter-spacing: -0.5pt;
            color: #1a1d2e;
            font-weight: bold;
            line-height: 1.15;
        }
        .body {
            font-size: 13.5pt;
            line-height: 1.55;
            color: #1a1d2e;
            max-width: 520pt;
            margin: 0 auto;
        }
        .body p {
            margin: 0 0 6pt;
        }
        .signoff {
            width: 100%;
            max-width: 420pt;
            margin: 0 auto;
            border-collapse: collapse;
        }
        .signoff td {
            width: 50%;
            vertical-align: bottom;
            padding: 0 10pt;
        }
        .signoff .left { text-align: left; }
        .signoff .right { text-align: right; }
        .sign-img {
            height: 40pt;
            max-width: 160pt;
            margin-bottom: 4pt;
        }
        .sign-line {
            display: inline-block;
            width: 118pt;
            border-bottom: 1pt solid #9aa1b8;
            margin: 14pt 0 8pt;
        }
        .sign-value {
            margin: 0;
            font-size: 11.5pt;
            font-weight: bold;
            color: #1a1d2e;
            line-height: 1.25;
        }
        .sign-title {
            margin: 1pt 0 0;
            font-size: 9.5pt;
            color: #6b7190;
            line-height: 1.3;
        }
        .sign-label {
            margin: 3pt 0 0;
            font-size: 8pt;
            letter-spacing: 1.5pt;
            text-transform: uppercase;
            color: #6b7190;
            font-weight: bold;
        }
        .sponsors {
            margin-top: 14pt;
            padding-top: 10pt;
            border-top: 1pt solid #e4e8f4;
        }
        .sponsors-label {
            font-size: 8pt;
            letter-spacing: 1.6pt;
            text-transform: uppercase;
            color: #8b91a8;
            font-weight: bold;
            margin: 0 0 8pt;
        }
        .sponsor-logo {
            height: 22pt;
            max-width: 80pt;
            margin: 0 8pt 3pt;
            vertical-align: middle;
        }
        .sponsor-name {
            display: inline-block;
            font-size: 10pt;
            color: #4b5168;
            font-weight: bold;
            margin: 0 8pt 3pt;
            vertical-align: middle;
        }
        .footer {
            margin-top: 12pt;
            padding-top: 8pt;
            border-top: 1pt solid #e4e8f4;
            font-size: 8.5pt;
            color: #6b7190;
            letter-spacing: 0.3pt;
        }
        .footer strong { color: #1a1d2e; }
    </style>
</head>
<body>
@php
    /** @var \Illuminate\Support\Collection<int, object>|array $sponsors */
    $sponsors = $sponsors ?? [];
    $initial = mb_strtoupper(mb_substr((string) ($club->name ?? 'C'), 0, 1));
    $issuedLabel = $issuedAt ?? null;
@endphp
<div class="page">
    <div class="border-outer"></div>
    <div class="border-inner"></div>

    <div class="top">
        <p class="brand">SkillCrunch Campus · Verified certificate</p>
        <table class="issuer-table" cellpadding="0" cellspacing="0">
            <tr>
                <td class="logo-wrap">
                    @if(!empty($logoPath))
                        <img class="logo" src="{{ $logoPath }}" alt="">
                    @else
                        <div class="logo-fallback">{{ $initial }}</div>
                    @endif
                </td>
                <td class="logo-spacer">&nbsp;</td>
                <td>
                    <p class="club-name">{{ $club->name }}</p>
                    @if($club->college_name)
                        <p class="muted">{{ $club->college_name }}</p>
                    @endif
                </td>
            </tr>
        </table>
    </div>

    <div class="main">
        <div class="ornament"></div>
        <h1>{{ $title }}</h1>
        <div class="body">{!! $body !!}</div>
    </div>

    <div class="bottom">
        <table class="signoff" cellpadding="0" cellspacing="0">
            <tr>
                <td class="left">
                    <p class="sign-value">{{ $issuedLabel ?: 'Issue date on award' }}</p>
                    <p class="sign-label">Date</p>
                </td>
                <td class="right">
                    @if(!empty($signaturePath))
                        <img class="sign-img" src="{{ $signaturePath }}" alt="">
                    @else
                        <span class="sign-line"></span>
                    @endif
                    @php
                        $certSigner = trim((string) ($club->signature_name ?? ''));
                        $certTitle = trim((string) ($club->signature_title ?? ''));
                    @endphp
                    <p class="sign-value">{{ $certSigner !== '' ? $certSigner : $club->name }}</p>
                    @if($certSigner !== '' && $certTitle !== '')
                        <p class="sign-title">{{ $certTitle }}</p>
                    @endif
                    <p class="sign-label">Authorised signatory</p>
                </td>
            </tr>
        </table>

        @if(count($sponsors) > 0)
            <div class="sponsors">
                <p class="sponsors-label">Proudly supported by</p>
                @foreach($sponsors as $sponsor)
                    @if(!empty($sponsor['logoPath']))
                        <img class="sponsor-logo" src="{{ $sponsor['logoPath'] }}" alt="{{ $sponsor['name'] ?? '' }}">
                    @elseif(!empty($sponsor['name']))
                        <span class="sponsor-name">{{ $sponsor['name'] }}</span>
                    @endif
                @endforeach
            </div>
        @endif

        <p class="footer">
            Serial <strong>{{ $serial }}</strong>
            · Verify at {{ $verifyUrl }}
        </p>
    </div>
</div>
</body>
</html>
