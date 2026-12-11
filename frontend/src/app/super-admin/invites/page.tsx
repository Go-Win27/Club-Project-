"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { firstError, type ApiSuccess } from "@/lib/api";
import { platformApi } from "@/lib/super-admin";
import { Button, Field, Input } from "@/components/ui";

type InviteRow = {
  id: number;
  code: string;
  label: string | null;
  max_uses: number | null;
  uses_count: number;
  is_active: boolean;
  is_valid: boolean;
  expires_at?: string | null;
  onboard_url: string;
  created_at?: string | null;
};

export default function SuperAdminInvitesPage() {
  const [items, setItems] = useState<InviteRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [label, setLabel] = useState("");
  const [code, setCode] = useState("");
  const [maxUses, setMaxUses] = useState("1");
  const [expiresAt, setExpiresAt] = useState("");
  const [creating, setCreating] = useState(false);

  const load = useCallback(() => {
    startTransition(() => {
      void platformApi<ApiSuccess<{ items: InviteRow[] }>>("/platform/invites")
        .then((res) => {
          setItems(res.data.items);
          setError(null);
        })
        .catch((err) => setError(firstError(err)));
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function createInvite(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      await platformApi("/platform/invites", {
        method: "POST",
        body: JSON.stringify({
          label: label.trim() || null,
          code: code.trim() || null,
          max_uses: maxUses ? Number(maxUses) : null,
          expires_at: expiresAt || null,
        }),
      });
      setLabel("");
      setCode("");
      setMaxUses("1");
      setExpiresAt("");
      setToast("Invite created.");
      load();
    } catch (err) {
      setError(firstError(err));
    } finally {
      setCreating(false);
    }
  }

  async function deactivate(id: number) {
    setError(null);
    try {
      await platformApi(`/platform/invites/${id}/deactivate`, { method: "POST" });
      setToast("Invite deactivated.");
      load();
    } catch (err) {
      setError(firstError(err));
    }
  }

  async function copyUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setToast("Link copied.");
    } catch {
      setToast(url);
    }
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Invite codes</h1>
          <p className="mt-1 text-sm text-muted">Platform club onboarding links.</p>
        </div>
        <Button type="button" variant="secondary" disabled={pending} onClick={load}>
          {pending ? "Refreshing…" : "Refresh"}
        </Button>
      </header>

      <form onSubmit={createInvite} className="space-y-3 rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <p className="text-sm font-extrabold text-ink">Create invite</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Label">
            <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Early access batch" />
          </Field>
          <Field label="Custom code (optional)">
            <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="auto-generated if empty" />
          </Field>
          <Field label="Max uses">
            <Input
              type="number"
              min={1}
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
              placeholder="Unlimited if empty"
            />
          </Field>
          <Field label="Expires at (optional)">
            <Input type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
          </Field>
        </div>
        <Button type="submit" disabled={creating}>
          {creating ? "Creating…" : "Create invite"}
        </Button>
      </form>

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
          No platform invites yet.
        </p>
      ) : (
        <ul className="space-y-3">
          {items.map((row) => (
            <li key={row.id} className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="font-extrabold text-ink">{row.label || "Platform invite"}</p>
                  <p className="mt-1 font-mono text-sm text-ink">{row.code}</p>
                  <p className="mt-2 text-[12px] font-semibold uppercase tracking-wide text-muted">
                    {row.is_valid ? "valid" : "invalid"} · uses {row.uses_count}
                    {row.max_uses != null ? `/${row.max_uses}` : ""}
                    {row.expires_at ? ` · expires ${new Date(row.expires_at).toLocaleString()}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" size="sm" variant="secondary" onClick={() => void copyUrl(row.onboard_url)}>
                    Copy link
                  </Button>
                  {row.is_active ? (
                    <Button type="button" size="sm" variant="danger" onClick={() => void deactivate(row.id)}>
                      Deactivate
                    </Button>
                  ) : null}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
