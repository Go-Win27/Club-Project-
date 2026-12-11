"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { firstError, type ApiSuccess } from "@/lib/api";
import { cn } from "@/lib/cn";
import { platformApi } from "@/lib/super-admin";
import { Button } from "@/components/ui";

type MonitorPayload = {
  status: string;
  generated_at: string;
  checks: { id: string; label: string; ok: boolean; detail: string }[];
  metrics: Record<string, number>;
  funnel: { id: string; label: string; count: number | null; hint?: string }[];
  config: Record<string, string | boolean | null>;
};

type FailedJob = {
  id: number;
  uuid?: string | null;
  queue?: string | null;
  failed_at?: string | null;
  exception?: string | null;
};

function StatusDot({ ok }: { ok: boolean }) {
  return (
    <span
      className={cn("inline-block h-2.5 w-2.5 shrink-0 rounded-full", ok ? "bg-success" : "bg-danger")}
      aria-hidden
    />
  );
}

export default function SuperAdminSystemPage() {
  const [monitor, setMonitor] = useState<MonitorPayload | null>(null);
  const [jobs, setJobs] = useState<FailedJob[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const load = useCallback(() => {
    startTransition(() => {
      void Promise.all([
        platformApi<ApiSuccess<MonitorPayload>>("/platform/system"),
        platformApi<ApiSuccess<{ items: FailedJob[] }>>("/platform/system/failed-jobs"),
      ])
        .then(([sys, failed]) => {
          setMonitor(sys.data);
          setJobs(failed.data.items);
          setError(null);
        })
        .catch((err) => setError(firstError(err)));
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function retry(id: number | string) {
    setError(null);
    try {
      if (id === "all") {
        await platformApi("/platform/system/failed-jobs/retry-all", { method: "POST" });
      } else {
        await platformApi(`/platform/system/failed-jobs/${id}/retry`, { method: "POST" });
      }
      setToast("Retry queued.");
      load();
    } catch (err) {
      setError(firstError(err));
    }
  }

  const metrics = monitor?.metrics ?? {};

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">System</h1>
          <p className="mt-1 text-sm text-muted">
            Health checks, platform metrics, and failed job recovery.
            {monitor?.generated_at ? ` · ${new Date(monitor.generated_at).toLocaleString()}` : ""}
          </p>
        </div>
        <Button type="button" variant="secondary" disabled={pending} onClick={load}>
          {pending ? "Refreshing…" : "Refresh"}
        </Button>
      </header>

      {error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-semibold text-danger">
          {error}
        </p>
      ) : null}
      {toast ? (
        <p className="rounded-xl border border-line bg-surface px-3 py-2.5 text-sm font-semibold text-ink">{toast}</p>
      ) : null}

      {monitor ? (
        <>
          <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-3">
            <StatusDot ok={monitor.status === "ok"} />
            <p className="text-sm font-extrabold uppercase tracking-wide text-ink">{monitor.status}</p>
          </div>

          <section className="space-y-2">
            <h2 className="text-lg font-extrabold text-ink">Checks</h2>
            <ul className="space-y-2">
              {monitor.checks.map((c) => (
                <li key={c.id} className="flex items-start gap-3 rounded-xl border border-line bg-surface px-4 py-3">
                  <StatusDot ok={c.ok} />
                  <div className="min-w-0">
                    <p className="font-bold text-ink">{c.label}</p>
                    <p className="mt-0.5 break-all text-sm text-muted">{c.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-extrabold text-ink">Metrics</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {Object.entries(metrics).map(([key, value]) => (
                <div key={key} className="rounded-xl border border-line bg-surface px-3 py-3">
                  <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-muted">
                    {key.replaceAll("_", " ")}
                  </p>
                  <p className="mt-1 text-lg font-extrabold tabular-nums text-ink">{value}</p>
                </div>
              ))}
            </div>
          </section>
        </>
      ) : null}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-ink">Failed jobs</h2>
          {jobs.length ? (
            <Button type="button" size="sm" variant="secondary" onClick={() => void retry("all")}>
              Retry all
            </Button>
          ) : null}
        </div>
        {!jobs.length ? (
          <p className="rounded-xl border border-dashed border-line bg-surface px-4 py-8 text-sm text-muted">
            No failed jobs.
          </p>
        ) : (
          <ul className="space-y-2">
            {jobs.map((job) => (
              <li key={job.id} className="rounded-xl border border-line bg-surface px-4 py-3">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-bold text-ink">
                      #{job.id} · {job.queue || "default"}
                    </p>
                    <p className="mt-1 break-all text-[13px] text-muted">{job.exception}</p>
                  </div>
                  <Button type="button" size="sm" onClick={() => void retry(job.uuid || job.id)}>
                    Retry
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
