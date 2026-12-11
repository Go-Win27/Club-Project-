"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { eventApi, firstError, type EventPrize, type Registration } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { Badge, Button, EmptyState, Field, Input, Select, Toast } from "@/components/ui";

export default function EventPrizesPage() {
  const { id } = useParams<{ id: string }>();
  const { token, club } = useAuthStore();
  const [prizes, setPrizes] = useState<EventPrize[]>([]);
  const [regs, setRegs] = useState<Registration[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", rank: "", prize_label: "", max_winners: "1" });
  const [assign, setAssign] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);
  const [assigningId, setAssigningId] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token || !club) return;
    try {
      const [prizeRes, regRes] = await Promise.all([
        eventApi.prizes(token, club.id, Number(id)),
        eventApi.registrations(token, club.id, Number(id), "?status=confirmed"),
      ]);
      setPrizes(prizeRes.data ?? []);
      setRegs(regRes.data.items ?? []);
    } catch (err) {
      setError(firstError(err));
      setPrizes([]);
      setRegs([]);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, id]);

  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

  async function create(e: FormEvent) {
    e.preventDefault();
    if (!token || !club) return;
    setError(null);
    setSaving(true);
    try {
      await eventApi.savePrize(token, club.id, Number(id), {
        name: form.name,
        rank: form.rank ? Number(form.rank) : null,
        prize_label: form.prize_label || null,
        max_winners: Number(form.max_winners || 1),
      });
      setForm({ name: "", rank: "", prize_label: "", max_winners: "1" });
      setMessage("Prize added.");
      await load();
    } catch (err) {
      setError(firstError(err));
    } finally {
      setSaving(false);
    }
  }

  async function exportCsv() {
    if (!token || !club) return;
    const blob = await eventApi.exportWinners(token, club.id, Number(id));
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `winners-${id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="animate-rise page-main">
      <div className="mb-4 flex justify-end">
        <Button size="sm" variant="secondary" onClick={exportCsv}>
          Export winners
        </Button>
      </div>
      <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        <form onSubmit={create} className="surface-panel grid gap-3 p-3">
          <h2 className="text-sm font-extrabold text-ink">Add prize</h2>
          <Field label="Name">
            <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Winner" />
          </Field>
          <Field label="Rank">
            <Input type="number" min={1} value={form.rank} onChange={(e) => setForm({ ...form, rank: e.target.value })} />
          </Field>
          <Field label="Prize label">
            <Input value={form.prize_label} onChange={(e) => setForm({ ...form, prize_label: e.target.value })} placeholder="₹5,000 + certificate" />
          </Field>
          <Field label="Max winners">
            <Input type="number" min={1} value={form.max_winners} onChange={(e) => setForm({ ...form, max_winners: e.target.value })} />
          </Field>
          <Button type="submit" loading={saving} disabled={saving}>
            {saving ? "Saving…" : "Save prize"}
          </Button>
          <Toast message={error} tone="danger" />
          <Toast message={message} />
        </form>
        <div className="space-y-3">
          {prizes.length === 0 ? (
            <EmptyState title="No prizes yet" body="Create prize categories, then assign confirmed registrants as winners." />
          ) : (
            prizes.map((prize) => (
              <div key={prize.id} className="surface-panel p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-semibold text-ink">{prize.name}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {prize.prize_label || "No label"} · max {prize.max_winners}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="text-xs font-bold text-danger disabled:opacity-50"
                    disabled={busyId === `prize-${prize.id}`}
                    onClick={async () => {
                      if (!token || !club) return;
                      if (!confirm(`Delete ${prize.name}?`)) return;
                      setBusyId(`prize-${prize.id}`);
                      setError(null);
                      try {
                        await eventApi.destroyPrize(token, club.id, Number(id), prize.id);
                        setMessage("Prize deleted.");
                        await load();
                      } catch (err) {
                        setError(firstError(err));
                      } finally {
                        setBusyId(null);
                      }
                    }}
                  >
                    {busyId === `prize-${prize.id}` ? "Deleting…" : "Delete"}
                  </button>
                </div>
                <div className="mt-3 grid gap-2">
                  {(prize.winners ?? []).map((winner) => (
                    <div key={winner.id} className="flex items-center justify-between rounded-lg bg-canvas px-3 py-2 text-sm">
                      <span>
                        <strong>{winner.name}</strong>
                        <span className="text-muted"> · {winner.email}</span>
                      </span>
                      <button
                        type="button"
                        className="text-xs font-bold text-danger disabled:opacity-50"
                        disabled={busyId === `winner-${winner.id}`}
                        onClick={async () => {
                          if (!token || !club) return;
                          setBusyId(`winner-${winner.id}`);
                          setError(null);
                          try {
                            await eventApi.unassignWinner(token, club.id, Number(id), prize.id, winner.id);
                            setMessage("Winner removed.");
                            await load();
                          } catch (err) {
                            setError(firstError(err));
                          } finally {
                            setBusyId(null);
                          }
                        }}
                      >
                        {busyId === `winner-${winner.id}` ? "Removing…" : "Remove"}
                      </button>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex gap-2">
                  <Select className="flex-1" value={assign[prize.id] ?? ""} onChange={(e) => setAssign({ ...assign, [prize.id]: e.target.value })}>
                    <option value="">Assign winner</option>
                    {regs.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} {r.checked_in_at ? "(checked in)" : ""}
                      </option>
                    ))}
                  </Select>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={assigningId === prize.id || !assign[prize.id]}
                    onClick={async () => {
                      if (!token || !club || !assign[prize.id]) return;
                      setAssigningId(prize.id);
                      setError(null);
                      try {
                        await eventApi.assignWinner(token, club.id, Number(id), prize.id, { registration_id: Number(assign[prize.id]) });
                        setMessage("Winner assigned.");
                        setAssign({ ...assign, [prize.id]: "" });
                        await load();
                      } catch (err) {
                        setError(firstError(err));
                      } finally {
                        setAssigningId(null);
                      }
                    }}
                  >
                    {assigningId === prize.id ? "Assigning…" : "Assign"}
                  </Button>
                </div>
                {prize.rank ? <Badge className="mt-2">Rank {prize.rank}</Badge> : null}
              </div>
            ))
          )}
        </div>
      </div>
    </main>
  );
}
