<?php

namespace App\Support;

use App\Models\Event;
use Carbon\Carbon;
use Carbon\CarbonInterface;

class EventEmailFormat
{
    /**
     * @return array{
     *     starts_at: string,
     *     starts_month: string,
     *     starts_day: string,
     *     starts_date_label: string,
     *     starts_time_label: string,
     *     venue: string
     * }
     */
    public static function for(?Event $event): array
    {
        $tz = $event?->timezone ?: 'Asia/Kolkata';
        $start = $event?->starts_at?->timezone($tz);
        $end = $event?->ends_at?->timezone($tz);

        if (! $start) {
            return [
                'starts_at' => 'Date TBA',
                'starts_month' => 'TBA',
                'starts_day' => '–',
                'starts_date_label' => 'Date TBA',
                'starts_time_label' => '',
                'venue' => ($event ? trim($event->venueLabel()) : '') ?: 'TBA',
            ];
        }

        return [
            'starts_at' => $start->format('d M Y, h:i A'),
            'starts_month' => strtoupper($start->format('M')),
            'starts_day' => $start->format('j'),
            'starts_date_label' => $start->format('l, j F'),
            'starts_time_label' => self::timeLabel($start, $end, $tz),
            'venue' => ($event ? trim($event->venueLabel()) : '') ?: 'TBA',
        ];
    }

    /**
     * Demo/preview dates: use the event when dated, otherwise a sample date so calendar badges never render empty.
     *
     * @return array{
     *     starts_at: string,
     *     starts_month: string,
     *     starts_day: string,
     *     starts_date_label: string,
     *     starts_time_label: string,
     *     venue: string
     * }
     */
    public static function forDemo(?Event $event): array
    {
        if ($event?->starts_at) {
            $dates = self::for($event);
            if ($dates['venue'] === 'TBA') {
                $dates['venue'] = 'Main auditorium';
            }

            return $dates;
        }

        $tz = $event?->timezone ?: 'Asia/Kolkata';
        $start = Carbon::parse('2026-09-15 21:00:00', $tz);
        $end = Carbon::parse('2026-09-15 22:00:00', $tz);

        return [
            'starts_at' => $start->format('d M Y, h:i A'),
            'starts_month' => strtoupper($start->format('M')),
            'starts_day' => $start->format('j'),
            'starts_date_label' => $start->format('l, j F'),
            'starts_time_label' => self::timeLabel($start, $end, $tz),
            'venue' => ($event ? trim($event->venueLabel()) : '') ?: 'Main auditorium',
        ];
    }

    private static function timeLabel(?CarbonInterface $start, ?CarbonInterface $end, string $tz): string
    {
        if (! $start) {
            return '';
        }

        $tzLabel = match ($tz) {
            'Asia/Kolkata' => 'IST',
            default => $start->format('T'),
        };

        $from = $start->format('g:i a');

        if ($end) {
            if ($end->isSameDay($start)) {
                return $from.' – '.$end->format('g:i a').' '.$tzLabel;
            }

            return $from.' – '.$end->format('j M, g:i a').' '.$tzLabel;
        }

        return $from.' '.$tzLabel;
    }
}
