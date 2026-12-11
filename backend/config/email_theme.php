<?php

/**
 * Shared outbound email visual theme.
 *
 * Defaults match the Campus product UI (`frontend/src/app/globals.css`).
 * Override any token with EMAIL_THEME_* env vars without touching templates.
 */
return [
    /** Primary CTA / link / badge fill — maps to --primary */
    'accent' => env('EMAIL_THEME_ACCENT', '#3d4fb2'),
    /** Chip text / deep emphasis — maps to --primary-deep */
    'accent_deep' => env('EMAIL_THEME_ACCENT_DEEP', '#2a378a'),
    /** Chip / soft surfaces — maps to --primary-soft */
    'accent_soft' => env('EMAIL_THEME_ACCENT_SOFT', '#eef0fb'),
    /** Outer email canvas — maps to --canvas */
    'canvas' => env('EMAIL_THEME_CANVAS', '#f7f8fc'),
    /** Card / content surface — maps to --surface */
    'surface' => env('EMAIL_THEME_SURFACE', '#ffffff'),
    /** Headings / strong text — maps to --ink */
    'ink' => env('EMAIL_THEME_INK', '#1a1d2e'),
    /** Body copy */
    'body' => env('EMAIL_THEME_BODY', '#3a3f55'),
    /** Secondary / muted labels — maps to --muted */
    'muted' => env('EMAIL_THEME_MUTED', '#6b7190'),
    /** Fine print */
    'faint' => env('EMAIL_THEME_FAINT', '#8b91a8'),
    /** Borders / rules — maps to --line */
    'line' => env('EMAIL_THEME_LINE', '#e6e8f2'),
    /** Footer strip behind legal links */
    'footer_bg' => env('EMAIL_THEME_FOOTER_BG', '#f0f2f8'),
    /** Filled + outline button radius — maps to --radius-btn */
    'button_radius' => env('EMAIL_THEME_BUTTON_RADIUS', '999px'),
    /** Card corner radius — maps to --radius */
    'card_radius' => env('EMAIL_THEME_CARD_RADIUS', '16px'),
    /** Logo / initials badge radius — maps to --radius-sm */
    'badge_radius' => env('EMAIL_THEME_BADGE_RADIUS', '10px'),
];
