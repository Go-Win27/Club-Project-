<?php

namespace App\Services;

use App\Models\Registration;
use App\Support\EventEmailFormat;
use App\Support\FrontendUrl;
use App\Support\MediaUrl;
use Barryvdh\DomPDF\Facade\Pdf;
use chillerlan\QRCode\Output\QRGdImagePNG;
use chillerlan\QRCode\QRCode;
use chillerlan\QRCode\QROptions;
use Throwable;

class TicketPdfService
{
    /**
     * Render a printable ticket PDF for a confirmed registration.
     */
    public function output(Registration $registration): ?string
    {
        $registration->loadMissing(['event.club', 'ticketType']);

        if (! $registration->ticket_code || ! $registration->isConfirmed()) {
            return null;
        }

        $event = $registration->event;
        if (! $event) {
            return null;
        }

        $club = $event->club;
        $dates = EventEmailFormat::for($event);
        $ticketUrl = FrontendUrl::ticket($registration->ticket_code);
        $qrPayload = $registration->qr_payload ?: $ticketUrl;

        try {
            $pdf = Pdf::loadView('pdf.ticket', [
                'registration' => $registration,
                'event' => $event,
                'club' => $club,
                'dates' => $dates,
                'ticketUrl' => $ticketUrl,
                'ticketType' => $registration->ticketType?->name ?: 'General',
                'qrDataUri' => $this->qrDataUri($qrPayload),
                'logoPath' => MediaUrl::localFile($club?->logo_path),
            ])->setPaper('a4', 'portrait');

            return $pdf->output();
        } catch (Throwable $e) {
            report($e);

            return null;
        }
    }

    public function filename(Registration $registration): string
    {
        $code = preg_replace('/[^A-Za-z0-9\-]+/', '-', (string) $registration->ticket_code) ?: 'ticket';

        return 'ticket-'.$code.'.pdf';
    }

    private function qrDataUri(string $payload): string
    {
        $options = new QROptions([
            'outputInterface' => QRGdImagePNG::class,
            'scale' => 6,
            'outputBase64' => true,
        ]);

        return (new QRCode($options))->render($payload);
    }
}
