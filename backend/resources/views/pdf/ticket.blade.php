<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <style>
        @page { size: A4 portrait; margin: 28pt 32pt; }
        * { box-sizing: border-box; }
        body {
            margin: 0;
            padding: 0;
            font-family: DejaVu Sans, sans-serif;
            color: #1a1d2e;
            font-size: 11pt;
        }
        .pass {
            border: 1.5pt solid #c5cce8;
            border-radius: 10pt;
            overflow: hidden;
        }
        .header {
            background: #2a378a;
            color: #ffffff;
            padding: 18pt 20pt 16pt;
        }
        .club {
            font-size: 8.5pt;
            font-weight: bold;
            letter-spacing: 1.6pt;
            text-transform: uppercase;
            color: rgba(255,255,255,0.72);
            margin: 0 0 6pt;
        }
        .title {
            font-size: 18pt;
            font-weight: bold;
            line-height: 1.2;
            margin: 0;
        }
        .admit {
            display: inline-block;
            margin-top: 10pt;
            padding: 3pt 9pt;
            border: 1pt solid rgba(255,255,255,0.35);
            border-radius: 999pt;
            font-size: 7.5pt;
            font-weight: bold;
            letter-spacing: 1.2pt;
            text-transform: uppercase;
            color: rgba(255,255,255,0.95);
        }
        .meta {
            width: 100%;
            border-collapse: collapse;
            margin-top: 14pt;
            border-top: 1pt solid rgba(255,255,255,0.18);
        }
        .meta td {
            width: 50%;
            padding: 10pt 12pt 0 0;
            vertical-align: top;
        }
        .meta .label {
            font-size: 7.5pt;
            font-weight: bold;
            letter-spacing: 1.2pt;
            text-transform: uppercase;
            color: rgba(255,255,255,0.65);
            margin: 0 0 3pt;
        }
        .meta .value {
            font-size: 10.5pt;
            font-weight: bold;
            color: #ffffff;
            margin: 0;
            line-height: 1.3;
        }
        .body {
            padding: 18pt 20pt 20pt;
            background: #ffffff;
        }
        .guest-table { width: 100%; border-collapse: collapse; }
        .guest-table td { vertical-align: top; padding: 0; }
        .guest-label {
            font-size: 7.5pt;
            font-weight: bold;
            letter-spacing: 1.2pt;
            text-transform: uppercase;
            color: #6b7190;
            margin: 0 0 4pt;
        }
        .guest-name {
            font-size: 14pt;
            font-weight: bold;
            margin: 0;
            line-height: 1.2;
        }
        .guest-email {
            font-size: 9.5pt;
            color: #6b7190;
            margin: 3pt 0 0;
        }
        .status {
            text-align: right;
            white-space: nowrap;
        }
        .badge {
            display: inline-block;
            padding: 4pt 9pt;
            border-radius: 999pt;
            background: #e8f7f0;
            color: #0f766e;
            font-size: 8pt;
            font-weight: bold;
            letter-spacing: 0.8pt;
            text-transform: uppercase;
        }
        .qr-wrap {
            text-align: center;
            margin: 22pt 0 8pt;
        }
        .qr-frame {
            display: inline-block;
            padding: 10pt;
            border: 1pt solid #e4e8f4;
            border-radius: 10pt;
            background: #ffffff;
        }
        .qr {
            width: 150pt;
            height: 150pt;
        }
        .code-label {
            font-size: 7.5pt;
            font-weight: bold;
            letter-spacing: 1.2pt;
            text-transform: uppercase;
            color: #6b7190;
            margin: 12pt 0 4pt;
            text-align: center;
        }
        .code {
            font-family: DejaVu Sans Mono, monospace;
            font-size: 12pt;
            font-weight: bold;
            letter-spacing: 2.5pt;
            text-align: center;
            margin: 0;
        }
        .hint {
            margin: 18pt 0 0;
            padding-top: 12pt;
            border-top: 1pt solid #e4e8f4;
            font-size: 8.5pt;
            color: #6b7190;
            line-height: 1.45;
            text-align: center;
        }
        .logo {
            width: 28pt;
            height: 28pt;
            border-radius: 6pt;
            vertical-align: middle;
            margin-right: 8pt;
        }
    </style>
</head>
<body>
    <div class="pass">
        <div class="header">
            <p class="club">
                @if($logoPath)
                    <img class="logo" src="{{ $logoPath }}" alt="">
                @endif
                {{ $club?->name ?: 'Event ticket' }}
            </p>
            <h1 class="title">{{ $event->title }}</h1>
            <span class="admit">Admit one</span>

            <table class="meta">
                <tr>
                    <td>
                        <p class="label">When</p>
                        <p class="value">
                            {{ $dates['starts_date_label'] ?: 'Date TBA' }}
                            @if(!empty($dates['starts_time_label']))
                                <br>{{ $dates['starts_time_label'] }}
                            @endif
                        </p>
                    </td>
                    <td>
                        <p class="label">Where</p>
                        <p class="value">{{ $dates['venue'] }}</p>
                    </td>
                </tr>
                <tr>
                    <td>
                        <p class="label">Type</p>
                        <p class="value">{{ $ticketType }}</p>
                    </td>
                    <td>
                        <p class="label">Status</p>
                        <p class="value">Confirmed</p>
                    </td>
                </tr>
            </table>
        </div>

        <div class="body">
            <table class="guest-table">
                <tr>
                    <td>
                        <p class="guest-label">Guest</p>
                        <p class="guest-name">{{ $registration->name }}</p>
                        <p class="guest-email">{{ $registration->email }}</p>
                    </td>
                    <td class="status">
                        <span class="badge">Valid</span>
                    </td>
                </tr>
            </table>

            <div class="qr-wrap">
                <div class="qr-frame">
                    <img class="qr" src="{{ $qrDataUri }}" alt="Ticket QR">
                </div>
                <p class="code-label">Ticket code</p>
                <p class="code">{{ $registration->ticket_code }}</p>
            </div>

            <p class="hint">
                Show this QR at check-in, or open your digital ticket online.<br>
                {{ $ticketUrl }}
            </p>
        </div>
    </div>
</body>
</html>
