"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { eventApi, firstError, type EventInvite } from "@/lib/api";
import { useEventWorkspace } from "@/components/events/EventWorkspace";
import { useAuthStore } from "@/store/auth";
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  SearchInput,
  Sheet,
  Skeleton,
  StatCard,
  Tabs,
  Toast,
  Select,
} from "@/components/ui";
import { copyText } from "@/lib/format";
import { toAppUrl } from "@/lib/site";
import { IconLink, IconPlus } from "@/components/icons";
import { cn } from "@/lib/cn";

const TYPES = [
  {
    id: "event_registration",
    label: "Registration",
    hint: "A tracked link for people to sign up.",
  },
  {
    id: "event_volunteer",
    label: "Volunteer",
    hint: "A join link that assigns event crew.",
  },
] as const;

const ROLES = [
  { id: "volunteer", label: "Volunteer" },
  { id: "checkin", label: "Check-in" },
  { id: "manager", label: "Manager" },
] as const;

type TypeId = (typeof TYPES)[number]["id"] | "all";

function typeLabel(type: string) {
  return TYPES.find((item) => item.id === type)?.label ?? type.replaceAll("_", " ");
}

function roleLabel(role?: string | null) {
  return ROLES.find((item) => item.id === role)?.label ?? role?.replaceAll("_", " ") ?? "Volunteer";
}

export default function EventInvitesPage() {
  const { id } = useParams<{ id: string }>();
  const { event } = useEventWorkspace();
  const { token, club } = useAuthStore();
  const [invites, setInvites] = useState<EventInvite[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<TypeId>("all");
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<number | null>(null);
  const [form, setForm] = useState({
    type: "event_registration",
    label: "",
    max_uses: "",
    ticket_type_id: "",
    role: "volunteer",
    duty: "",
  });

  const load = useCallback(async () => {
    if (!token || !club) return;
    const res = await eventApi.invites(token, club.id, Number(id));
    setInvites(res.data);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, id]);

  useEffect(() => {
    if (!token || !club) return;
    load()
      .catch(() => undefined)
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, load]);

  const active = invites.filter((invite) => invite.is_active);
  const counts = useMemo(() => {
    const next = { all: invites.length, event_registration: 0, event_volunteer: 0 };
    for (const invite of invites) {
      if (invite.type in next) next[invite.type as keyof typeof next] += 1;
    }
    return next;
  }, [invites]);

  const displayed = useMemo(() => {
    const q = query.trim().toLowerCase();
    return invites.filter((invite) => {
      if (tab !== "all" && invite.type !== tab) return false;
      if (!q) return true;
      return `${invite.label} ${invite.type} ${invite.role ?? ""} ${invite.duty ?? ""}`.toLowerCase().includes(q);
    });
  }, [invites, query, tab]);

  function openCreate() {
    setFormError(null);
    setForm({
      type: "event_registration",
      label: "",
      max_uses: "",
      ticket_type_id: "",
      role: "volunteer",
      duty: "",
    });
    setOpen(true);
  }

  async function create(e: FormEvent) {
    e.preventDefault();
    if (!token || !club) return;
    setFormError(null);
    setCreating(true);
    try {
      const res = await eventApi.createEventInvite(token, club.id, Number(id), {
        type: form.type,
        label: form.label.trim() || undefined,
        max_uses: form.max_uses ? Number(form.max_uses) : null,
        ticket_type_id: form.type === "event_registration" && form.ticket_type_id ? Number(form.ticket_type_id) : null,
        role: form.type === "event_volunteer" ? form.role : undefined,
        duty: form.duty.trim() || undefined,
      });
      await copyText(toAppUrl(res.data.url));
      setOpen(false);
      setSuccess("Invite created and copied.");
      load();
    } catch (err) {
      setFormError(firstError(err));
    } finally {
      setCreating(false);
    }
  }

  async function revoke(invite: EventInvite) {
    if (!token || !club) return;
    try {
      await eventApi.revokeInvite(token, club.id, Number(id), invite.id);
      setRevokingId(null);
      setSuccess("Invite revoked.");
      load();
    } catch (err) {
      setError(firstError(err));
    }
  }

  return (
    <main className="animate-rise page-main page-stack">
      <Toast message={error} tone="danger" />
      <Toast message={success} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-muted">Tracked registration and volunteer links you can share once and measure.</p>
        <Button size="sm" onClick={openCreate}>
          <IconPlus size={14} />
          Create invite
        </Button>
      </div>

      {loading && invites.length === 0 ? (
        <div className="page-stack">
          <div className="grid gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((index) => (
              <Skeleton key={index} className="h-[5.75rem] rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-40 rounded-xl" />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard
              label="Active"
              value={active.length}
              caption={active.length ? "Links people can still use" : "No live invite links"}
            />
            {TYPES.map((item) => (
              <StatCard
                key={item.id}
                label={item.label}
                value={counts[item.id]}
                caption={item.hint}
                active={tab === item.id}
                onClick={() => setTab(tab === item.id ? "all" : item.id)}
              />
            ))}
          </div>

          <div className="cu-toolbar">
            <Tabs
              variant="bare"
              className="min-w-0 flex-1"
              value={tab}
              onChange={(next) => setTab(next as TypeId)}
              items={[
                { id: "all", label: "All", count: counts.all },
                ...TYPES.map((item) => ({ id: item.id, label: item.label, count: counts[item.id] })),
              ]}
            />
            <SearchInput
              className="cu-search w-full sm:w-56 sm:shrink-0"
              placeholder="Search invites"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          {displayed.length === 0 ? (
            <EmptyState
              icon={<IconLink size={18} />}
              title={invites.length === 0 ? "No invite links yet" : "No matching invites"}
              body={
                invites.length === 0
                  ? "Create a registration or volunteer link to share a tracked URL."
                  : "Try another type or search."
              }
              action={invites.length === 0 ? "Create invite" : undefined}
              onAction={invites.length === 0 ? openCreate : undefined}
            />
          ) : (
            <div className="surface-panel divide-y divide-line overflow-hidden">
              {displayed.map((invite) => {
                const revoking = revokingId === invite.id;
                return (
                  <div key={invite.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-ink">{invite.label || typeLabel(invite.type)}</p>
                        <Badge tone={invite.type === "event_volunteer" ? "primary" : "muted"}>{typeLabel(invite.type)}</Badge>
                        <Badge tone={invite.is_active ? "success" : "danger"}>{invite.is_active ? "Active" : "Revoked"}</Badge>
                      </div>
                      <p className="mt-0.5 truncate text-[13px] text-muted">
                        Used {invite.uses_count}
                        {invite.max_uses ? ` / ${invite.max_uses}` : ""} times
                        {invite.type === "event_volunteer" ? ` · ${roleLabel(invite.role)}` : ""}
                        {invite.duty ? ` · ${invite.duty}` : ""}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          await copyText(toAppUrl(invite.url));
                          setSuccess("Link copied.");
                        }}
                      >
                        Copy
                      </Button>
                      {invite.is_active ? (
                        revoking ? (
                          <>
                            <Button size="sm" variant="secondary" onClick={() => setRevokingId(null)}>
                              Keep
                            </Button>
                            <Button size="sm" variant="danger" onClick={() => revoke(invite)}>
                              Revoke
                            </Button>
                          </>
                        ) : (
                          <Button size="sm" variant="ghost" onClick={() => setRevokingId(invite.id)}>
                            Revoke
                          </Button>
                        )
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      <Sheet
        open={open}
        onClose={() => {
          if (!creating) setOpen(false);
        }}
        busy={creating}
        title="Create invite"
        subtitle="We’ll copy the link after it’s created."
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1 sm:flex-none" disabled={creating} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button className="flex-1" form="event-invite-form" type="submit" disabled={creating}>
              {creating ? "Creating..." : "Create & copy link"}
            </Button>
          </div>
        }
      >
        <form id="event-invite-form" onSubmit={create} className="grid gap-5">
          <Toast message={formError} tone="danger" autoHideMs={false} />
          <div>
            <p className="field-label">Link type</p>
            <div className="grid gap-2">
              {TYPES.map((item) => {
                const active = form.type === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setForm({ ...form, type: item.id })}
                    className={cn(
                      "rounded-2xl border px-3.5 py-3 text-left transition",
                      active
                        ? "border-primary/40 bg-primary-soft text-primary shadow-[var(--shadow-sm)]"
                        : "border-line bg-white text-ink hover:border-primary/25",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold">{item.label}</span>
                      <span
                        className={cn(
                          "flex h-4 w-4 items-center justify-center rounded-full border",
                          active ? "border-primary bg-primary" : "border-line bg-white",
                        )}
                      >
                        {active ? <span className="h-1.5 w-1.5 rounded-full bg-white" /> : null}
                      </span>
                    </span>
                    <span className={cn("mt-1 block text-[12px] leading-snug", active ? "text-primary/80" : "text-muted")}>
                      {item.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <Field label="Label" hint="Internal name, so you can tell links apart.">
            <Input
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
              placeholder={form.type === "event_volunteer" ? "Campus ambassadors" : "Early-bird signup"}
            />
          </Field>
          <Field label="Max uses" hint="Leave blank for unlimited.">
            <Input
              type="number"
              min={1}
              value={form.max_uses}
              onChange={(e) => setForm({ ...form, max_uses: e.target.value })}
              placeholder="Unlimited"
            />
          </Field>
          {form.type === "event_registration" ? (
            <Field label="Ticket type" hint="Optional. Lock the link to one ticket.">
              <Select value={form.ticket_type_id} onChange={(e) => setForm({ ...form, ticket_type_id: e.target.value })}>
                <option value="">Any ticket</option>
                {(event?.ticket_types ?? []).map((ticket) => (
                  <option key={ticket.id} value={ticket.id}>
                    {ticket.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <>
              <div>
                <p className="field-label">Volunteer role</p>
                <div className="grid grid-cols-3 gap-2">
                  {ROLES.map((item) => {
                    const active = form.role === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setForm({ ...form, role: item.id })}
                        className={cn(
                          "rounded-xl border px-2 py-2.5 text-center text-[13px] font-bold transition",
                          active
                            ? "border-primary/40 bg-primary-soft text-primary"
                            : "border-line bg-white text-ink hover:border-primary/25",
                        )}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <Field label="Duty" hint="Optional. Assigned when they join.">
                <Input
                  value={form.duty}
                  onChange={(e) => setForm({ ...form, duty: e.target.value })}
                  placeholder="Registration desk"
                />
              </Field>
            </>
          )}
        </form>
      </Sheet>
    </main>
  );
}
