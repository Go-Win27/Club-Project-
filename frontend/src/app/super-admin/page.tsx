"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";
import { firstError, type ApiSuccess } from "@/lib/api";
import { sitePaths } from "@/lib/site";
import { fetchPlatformOverview, type PlatformOverview } from "@/lib/super-admin";
import { Button } from "@/components/ui";

const CARDS = [
  {
    key: "partnerships",
    title: "Partnerships",
    href: sitePaths.superAdminPartnerships,
    fields: [
      { id: "pending", label: "Pending" },
      { id: "invite_sent", label: "Invite sent" },
    ],
  },
  {
    key: "support",
    title: "Support",
    href: sitePaths.superAdminSupport,
    fields: [
      { id: "open", label: "Open" },
      { id: "replied", label: "Replied" },
    ],
  },
] as const;

export default function SuperAdminOverviewPage() {
  const [data, setData] = useState<PlatformOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const load = useCallback(() => {
    startTransition(() => {
      void fetchPlatformOverview()
        .then((res: ApiSuccess<PlatformOverview>) => {
          setData(res.data);
          setError(null);
        })
        .catch((err) => setError(firstError(err)));
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Overview</h1>
          <p className="mt-1 text-sm text-muted">Queues that need attention across the platform.</p>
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

      <div className="grid gap-4 sm:grid-cols-2">
        {CARDS.map((card) => {
          const counts = (data?.[card.key] ?? {}) as Record<string, number>;
          return (
            <Link
              key={card.key}
              href={card.href}
              className="rounded-2xl border border-line bg-surface p-5 transition hover:border-primary/40"
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted">{card.title}</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                {card.fields.map((f) => (
                  <div key={f.id}>
                    <p className="text-[12px] font-semibold text-muted">{f.label}</p>
                    <p className="mt-1 text-2xl font-extrabold tabular-nums text-ink">{counts[f.id] ?? "—"}</p>
                  </div>
                ))}
              </div>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: sitePaths.superAdminInvites, label: "Invite codes" },
          { href: sitePaths.superAdminClubs, label: "Clubs" },
          { href: sitePaths.superAdminEmail, label: "Custom email" },
          { href: sitePaths.superAdminSystem, label: "System health" },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="rounded-xl border border-line bg-surface px-4 py-3 text-sm font-bold text-ink hover:border-primary/40"
          >
            {item.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
