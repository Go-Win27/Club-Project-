"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { firstError, type ApiSuccess } from "@/lib/api";
import { sitePaths } from "@/lib/site";
import { platformApi } from "@/lib/super-admin";
import { Button, Field, SearchInput } from "@/components/ui";

type ClubRow = {
  id: number;
  name: string;
  slug: string;
  college_name?: string | null;
  contact_email?: string | null;
  status: string;
  is_public: boolean;
  members_count: number;
  events_count: number;
  created_at?: string | null;
};

export default function SuperAdminClubsPage() {
  const [items, setItems] = useState<ClubRow[]>([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [actingId, setActingId] = useState<number | null>(null);

  const load = useCallback((query: string, filter: string) => {
    startTransition(() => {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (filter && filter !== "all") params.set("status", filter);
      void platformApi<ApiSuccess<{ items: ClubRow[] }>>(`/platform/clubs?${params}`)
        .then((res) => {
          setItems(res.data.items);
          setError(null);
        })
        .catch((err) => setError(firstError(err)));
    });
  }, []);

  useEffect(() => {
    load(q, status);
    // Search is Enter/button-driven; do not refetch on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional
  }, [load, status]);

  async function patch(id: number, body: Record<string, unknown>) {
    setActingId(id);
    setError(null);
    try {
      await platformApi(`/platform/clubs/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      setToast("Club updated.");
      load(q, status);
    } catch (err) {
      setError(firstError(err));
    } finally {
      setActingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Clubs</h1>
        <p className="mt-1 text-sm text-muted">Suspend, activate, or toggle public visibility.</p>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Field label="Search">
            <SearchInput
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Name, slug, college…"
              onKeyDown={(e) => {
                if (e.key === "Enter") load(q, status);
              }}
            />
          </Field>
        </div>
        <Field label="Status">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="field-input"
          >
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="suspended">Suspended</option>
          </select>
        </Field>
        <Button type="button" variant="secondary" disabled={pending} onClick={() => load(q, status)}>
          {pending ? "Searching…" : "Search"}
        </Button>
      </div>

      {error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-semibold text-danger">
          {error}
        </p>
      ) : null}
      {toast ? (
        <p className="rounded-xl border border-line bg-surface px-3 py-2.5 text-sm font-semibold text-ink">{toast}</p>
      ) : null}

      {!items.length ? (
        <p className="rounded-xl border border-dashed border-line bg-surface px-4 py-8 text-sm text-muted">
          No clubs found.
        </p>
      ) : (
        <ul className="space-y-3">
          {items.map((row) => (
            <li key={row.id} className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="font-extrabold text-ink">{row.name}</p>
                  <p className="mt-0.5 text-sm text-muted">
                    {row.college_name || "—"} · {row.members_count} members · {row.events_count} events
                  </p>
                  <p className="mt-2 text-[12px] font-semibold uppercase tracking-wide text-muted">
                    {row.status} · {row.is_public ? "public" : "private"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant="secondary" href={sitePaths.club(row.slug)}>
                    Open
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={actingId === row.id}
                    onClick={() => void patch(row.id, { is_public: !row.is_public })}
                  >
                    {row.is_public ? "Make private" : "Make public"}
                  </Button>
                  {row.status !== "active" ? (
                    <Button
                      type="button"
                      size="sm"
                      disabled={actingId === row.id}
                      onClick={() => void patch(row.id, { status: "active" })}
                    >
                      Activate
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="danger"
                      disabled={actingId === row.id}
                      onClick={() => void patch(row.id, { status: "suspended" })}
                    >
                      Suspend
                    </Button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
