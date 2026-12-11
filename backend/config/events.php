<?php

return [

    // Online / hybrid events: the Join button unlocks this many minutes before start…
    'online_join_lead_minutes' => (int) env('EVENTS_ONLINE_JOIN_LEAD_MINUTES', 15),

    // …and stays open this long after the scheduled end (sessions often overrun).
    'online_join_grace_minutes' => (int) env('EVENTS_ONLINE_JOIN_GRACE_MINUTES', 30),

    // When an event has no end time, keep Join open this long after the start.
    'online_join_default_hours' => (int) env('EVENTS_ONLINE_JOIN_DEFAULT_HOURS', 4),
];
