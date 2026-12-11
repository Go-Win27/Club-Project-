<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>
        @page { margin: 42px 48px 36px 48px; }
        * { box-sizing: border-box; }
        body {
            font-family: DejaVu Sans, sans-serif;
            color: #1a1d2e;
            font-size: 12.5px;
            line-height: 1.55;
            margin: 0;
        }
        table { border-collapse: collapse; }
        .page { width: 100%; position: relative; }
        .head { width: 100%; margin: 0 0 6px; }
        .head td { vertical-align: top; padding: 0 0 12px; }
        .brand { width: 62%; }
        .contact { width: 38%; text-align: right; font-size: 10px; color: #6b7190; line-height: 1.5; }
        .logo-cell { width: 54px; padding-right: 12px; vertical-align: middle; }
        .logo { width: 46px; height: 46px; }
        .club { font-size: 16px; font-weight: bold; color: #1a1d2e; line-height: 1.2; }
        .college { font-size: 11px; color: #6b7190; margin-top: 3px; }
        .tagline { font-size: 10px; color: #3d4fb2; font-style: italic; margin-top: 2px; }
        .kicker { font-size: 9px; font-weight: bold; letter-spacing: 1px; text-transform: uppercase; color: #3d4fb2; margin-bottom: 4px; }
        .rule { border-top: 2px solid #3d4fb2; height: 0; margin: 0 0 12px; }
        .meta { width: 100%; margin: 0 0 16px; font-size: 11px; color: #6b7190; }
        .meta td { vertical-align: top; padding: 0; }
        .meta-left { width: 50%; text-align: left; }
        .meta-right { width: 50%; text-align: right; }
        .meta strong { color: #1a1d2e; }
        .to { margin: 0 0 14px; }
        .to p { margin: 0; line-height: 1.5; }
        .subject { margin: 0 0 14px; padding: 0 0 8px; border-bottom: 1px solid #e4e8f4; }
        .subject-label { font-weight: bold; }
        .body { margin: 0; }
        .body p { margin: 0 0 10px; text-align: left; }
        .body p:last-child { margin-bottom: 0; }
        .sign { width: 100%; margin-top: 32px; }
        .sign-left { width: 55%; }
        .sign-right { width: 45%; text-align: left; }
        .closing { margin: 0 0 8px; font-size: 12.5px; }
        .sign-img { max-width: 168px; max-height: 52px; margin: 0 0 2px; display: block; }
        .sign-line { width: 168px; border-top: 1px solid #c5cce8; margin: 2px 0 8px; }
        .sign-name { font-size: 12.5px; font-weight: bold; line-height: 1.25; }
        .sign-title { font-size: 10.5px; color: #6b7190; margin-top: 1px; line-height: 1.3; }
        .sign-for { font-size: 10.5px; color: #6b7190; margin-top: 3px; }
        .sign-sub { font-size: 10px; color: #6b7190; margin-top: 2px; }
        .foot { margin-top: 26px; padding-top: 8px; border-top: 1px solid #e4e8f4; font-size: 9px; color: #8b91a8; text-align: center; }
        .decision-stamp {
            position: absolute;
            left: 36px;
            bottom: 110px;
            width: 128px;
            height: 128px;
            border-radius: 64px;
            border-width: 3px;
            border-style: solid;
            text-align: center;
            opacity: 0.88;
            background: rgba(255, 255, 255, 0.55);
        }
        .decision-stamp.is-approved {
            border-color: #0f766e;
            color: #0f766e;
        }
        .decision-stamp.is-rejected {
            border-color: #be123c;
            color: #be123c;
        }
        .decision-stamp-inner {
            padding-top: 28px;
            line-height: 1.15;
        }
        .decision-stamp-label {
            font-size: 13px;
            font-weight: bold;
            letter-spacing: 1.5px;
            text-transform: uppercase;
        }
        .decision-stamp-by {
            margin-top: 8px;
            font-size: 8px;
            letter-spacing: 0.4px;
            text-transform: uppercase;
            opacity: 0.85;
        }
        .decision-stamp-name {
            margin-top: 3px;
            padding: 0 10px;
            font-size: 9.5px;
            font-weight: bold;
            line-height: 1.25;
        }
        .decision-stamp-date {
            margin-top: 4px;
            font-size: 8px;
            opacity: 0.8;
        }
    </style>
</head>
<body>
@php
    $ref = 'SC/'.$club->id.'/'.str_pad((string) $letter->id, 4, '0', STR_PAD_LEFT);
    $date = optional($letter->created_at)?->timezone('Asia/Kolkata')?->format('d F Y') ?? now('Asia/Kolkata')->format('d F Y');
    $socials = is_array($club->socials) ? $club->socials : [];
    $socialLabels = [
        'instagram' => 'Instagram',
        'linkedin' => 'LinkedIn',
        'twitter' => 'X',
        'youtube' => 'YouTube',
        'discord' => 'Discord',
        'whatsapp' => 'WhatsApp',
    ];
    $socialBits = [];
    foreach ($socialLabels as $key => $label) {
        $value = trim((string) ($socials[$key] ?? ''));
        if ($value === '') {
            continue;
        }
        $handle = preg_replace('#^https?://(www\.)?#i', '', $value) ?? $value;
        $handle = rtrim($handle, '/');
        if (str_contains($handle, '/')) {
            $parts = array_values(array_filter(explode('/', $handle)));
            $handle = end($parts) ?: $handle;
        }
        $handle = ltrim((string) $handle, '@');
        $socialBits[] = $label.': @'.$handle;
    }
    $contactBits = array_values(array_filter([
        $club->contact_email,
        $club->website,
        ...$socialBits,
    ]));
    $plainBody = trim(preg_replace('/\s+/', ' ', strip_tags(html_entity_decode($letter->body_html ?? '', ENT_QUOTES, 'UTF-8'))) ?? '');
    $bodyHasTo = (bool) preg_match('/^to[\s,]/i', $plainBody);
    $showRecipient = filled($letter->faculty_name) && ! $bodyHasTo;
    $hasSignature = ! empty($signaturePath);
    $signerName = trim((string) ($club->signature_name ?? ''));
    $signerTitle = trim((string) ($club->signature_title ?? ''));
    $showStamp = in_array($letter->status, ['approved', 'rejected'], true);
    $stampDate = null;
    if ($letter->status === 'approved') {
        $stampDate = optional($letter->latestApproval?->approved_at ?? $letter->updated_at)
            ?->timezone('Asia/Kolkata')
            ?->format('d M Y');
    } elseif ($letter->status === 'rejected') {
        $stampDate = optional($letter->latestApproval?->rejected_at ?? $letter->updated_at)
            ?->timezone('Asia/Kolkata')
            ?->format('d M Y');
    }
@endphp
<div class="page">
    <table class="head">
        <tr>
            <td class="brand">
                <table>
                    <tr>
                        @if(!empty($logoPath))
                            <td class="logo-cell">
                                <img class="logo" src="{{ $logoPath }}" alt="">
                            </td>
                        @endif
                        <td>
                            <div class="club">{{ $club->name }}</div>
                            @if($club->college_name)
                                <div class="college">{{ $club->college_name }}</div>
                            @endif
                            @if($club->tagline)
                                <div class="tagline">{{ $club->tagline }}</div>
                            @endif
                        </td>
                    </tr>
                </table>
            </td>
            <td class="contact">
                <div class="kicker">Official correspondence</div>
                @foreach($contactBits as $bit)
                    <div>{{ $bit }}</div>
                @endforeach
                @if(empty($contactBits) && $club->college_name)
                    <div>{{ $club->college_name }}</div>
                @endif
            </td>
        </tr>
    </table>

    <div class="rule"></div>

    <table class="meta">
        <tr>
            <td class="meta-left"><strong>Ref.</strong> {{ $ref }}</td>
            <td class="meta-right"><strong>Date</strong> {{ $date }}</td>
        </tr>
    </table>

    @if($showRecipient)
        <div class="to">
            <p>To,</p>
            <p><strong>{{ $letter->faculty_name }}</strong></p>
            @if($letter->faculty_designation)
                <p>{{ $letter->faculty_designation }}</p>
            @endif
            @if($club->college_name)
                <p>{{ $club->college_name }}</p>
            @endif
        </div>
    @endif

    @if($letter->title)
        <div class="subject"><span class="subject-label">Subject:</span> {{ $letter->title }}</div>
    @endif

    <div class="body">{!! $letter->body_html !!}</div>

    @if($hasSignature)
        <table class="sign">
            <tr>
                <td class="sign-left"></td>
                <td class="sign-right">
                    <div class="closing">Yours faithfully,</div>
                    <img class="sign-img" src="{{ $signaturePath }}" alt="">
                    <div class="sign-line"></div>
                    @if($signerName !== '')
                        <div class="sign-name">{{ $signerName }}</div>
                        @if($signerTitle !== '')
                            <div class="sign-title">{{ $signerTitle }}</div>
                        @endif
                        <div class="sign-for">{{ $club->name }}</div>
                    @else
                        <div class="sign-name">For {{ $club->name }}</div>
                    @endif
                    @if($club->college_name)
                        <div class="sign-sub">{{ $club->college_name }}</div>
                    @endif
                </td>
            </tr>
        </table>
    @endif

    @if($showStamp)
        <div class="decision-stamp {{ $letter->status === 'approved' ? 'is-approved' : 'is-rejected' }}">
            <div class="decision-stamp-inner">
                <div class="decision-stamp-label">{{ $letter->status === 'approved' ? 'Approved' : 'Rejected' }}</div>
                <div class="decision-stamp-by">By</div>
                <div class="decision-stamp-name">{{ $letter->faculty_name }}</div>
                @if($stampDate)
                    <div class="decision-stamp-date">{{ $stampDate }}</div>
                @endif
            </div>
        </div>
    @endif

    <div class="foot">
        Generated via SkillCrunch Campus · Ref. {{ $ref }}
        @if($letter->status === 'approved')
            · Approved by {{ $letter->faculty_name }}
        @elseif($letter->status === 'rejected')
            · Rejected by {{ $letter->faculty_name }}
        @endif
    </div>
</div>
</body>
</html>
