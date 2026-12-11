{{-- Shared email theme CSS — generated in PHP to avoid Blade-in-CSS editor false positives. --}}
{!! \App\Support\EmailBrand::headStyles(isset($accent) && is_string($accent) ? $accent : null) !!}
