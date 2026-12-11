export function AuthFallback({ label = "Loading…" }: { label?: string }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-6">
      <div className="text-center">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-primary/20 border-t-primary" />
        <p className="mt-4 text-sm font-semibold text-muted">{label}</p>
      </div>
    </main>
  );
}
