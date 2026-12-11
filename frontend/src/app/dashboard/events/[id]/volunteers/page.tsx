"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { clubApi, eventApi, firstError, type ClubMember, type EventStaff } from "@/lib/api";
import { useEventWorkspace } from "@/components/events/EventWorkspace";
import { useAuthStore } from "@/store/auth";
import {
  Avatar,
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
import { IconPlus, IconVolunteers } from "@/components/icons";
import { cn } from "@/lib/cn";

const ROLES = [
  { id: "volunteer", label: "Volunteer", hint: "General floor and ops crew." },
  { id: "checkin", label: "Check-in", hint: "Scan tickets at the door." },
  { id: "manager", label: "Manager", hint: "Coordinate the team on the day." },
] as const;

type RoleId = (typeof ROLES)[number]["id"] | "all";

function roleLabel(role: string) {
  return ROLES.find((item) => item.id === role)?.label ?? role.replaceAll("_", " ");
}

function roleTone(role: string): "primary" | "success" | "warning" | "muted" {
  if (role === "manager") return "warning";
  if (role === "checkin") return "primary";
  if (role === "volunteer") return "success";
  return "muted";
}

export default function EventVolunteersPage() {
  const { event, reload } = useEventWorkspace();
  const { token, club } = useAuthStore();
  const [members, setMembers] = useState<ClubMember[]>([]);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<RoleId>("all");
  const [open, setOpen] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<number | null>(null);
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState("volunteer");
  const [duty, setDuty] = useState("");

  useEffect(() => {
    if (!token || !club) return;
    clubApi.members(token, club.id).then((res) => setMembers(res.data.filter((m) => m.membership_status === "active")));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id]);

  const crew = useMemo(() => event?.staff ?? [], [event?.staff]);

  const counts = useMemo(() => {
    const next = { all: crew.length, volunteer: 0, checkin: 0, manager: 0 };
    for (const person of crew) {
      if (person.role in next) next[person.role as keyof typeof next] += 1;
    }
    return next;
  }, [crew]);

  const displayed = useMemo(() => {
    const q = query.trim().toLowerCase();
    return crew.filter((person) => {
      if (tab !== "all" && person.role !== tab) return false;
      if (!q) return true;
      return `${person.name ?? ""} ${person.email ?? ""} ${person.duty ?? ""} ${person.role}`.toLowerCase().includes(q);
    });
  }, [crew, query, tab]);

  const memberByUser = useMemo(() => {
    const map = new Map<number, ClubMember>();
    for (const member of members) map.set(member.user_id, member);
    return map;
  }, [members]);

  const assignedIds = new Set(crew.map((person) => person.user_id));

  function openAssign() {
    setFormError(null);
    setUserId("");
    setRole("volunteer");
    setDuty("");
    setOpen(true);
  }

  async function assign(e: FormEvent) {
    e.preventDefault();
    if (!token || !club || !event || !userId) return;
    setFormError(null);
    setAssigning(true);
    try {
      await eventApi.addStaff(token, club.id, event.id, {
        user_id: Number(userId),
        role,
        duty: duty.trim() || undefined,
      });
      setOpen(false);
      setSuccess("Crew assigned.");
      reload();
    } catch (err) {
      setFormError(firstError(err));
    } finally {
      setAssigning(false);
    }
  }

  async function removeStaff(staff: EventStaff) {
    if (!token || !club || !event) return;
    try {
      await eventApi.removeStaff(token, club.id, event.id, staff.id);
      setRemovingId(null);
      setSuccess(`${staff.name ?? "Crew"} removed.`);
      reload();
    } catch (err) {
      setError(firstError(err));
    }
  }

  return (
    <main className="animate-rise page-main page-stack">
      <Toast message={error} tone="danger" />
      <Toast message={success} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-muted">Assign club members as volunteers, door staff, or floor managers.</p>
        <Button size="sm" onClick={openAssign}>
          <IconPlus size={14} />
          Assign member
        </Button>
      </div>

      {!event ? (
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
            {ROLES.map((item) => (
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
              onChange={(next) => setTab(next as RoleId)}
              items={[
                { id: "all", label: "All", count: counts.all },
                ...ROLES.map((item) => ({ id: item.id, label: item.label, count: counts[item.id] })),
              ]}
            />
            <SearchInput
              className="cu-search w-full sm:w-56 sm:shrink-0"
              placeholder="Search crew"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          {displayed.length === 0 ? (
            <EmptyState
              icon={<IconVolunteers size={18} />}
              title={crew.length === 0 ? "No volunteers yet" : "No matching crew"}
              body={
                crew.length === 0
                  ? "Assign club members to desk, logistics, photo, or check-in duty."
                  : "Try another role tab or search."
              }
              action={crew.length === 0 ? "Assign member" : undefined}
              onAction={crew.length === 0 ? openAssign : undefined}
            />
          ) : (
            <div className="surface-panel divide-y divide-line overflow-hidden">
              {displayed.map((person) => {
                const member = memberByUser.get(person.user_id);
                const removing = removingId === person.id;
                return (
                  <div key={person.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                    <div className="flex min-w-0 items-center gap-3.5">
                      <Avatar src={member?.avatar_url} name={person.name ?? member?.name} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-semibold text-ink">{person.name ?? member?.name ?? "Member"}</p>
                          <Badge tone={roleTone(person.role)}>{roleLabel(person.role)}</Badge>
                        </div>
                        <p className="mt-0.5 truncate text-[13px] text-muted">
                          {person.duty || person.email || "No duty set"}
                        </p>
                      </div>
                    </div>
                    {removing ? (
                      <div className="flex gap-2">
                        <Button size="sm" variant="secondary" onClick={() => setRemovingId(null)}>
                          Keep
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => removeStaff(person)}>
                          Remove
                        </Button>
                      </div>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => setRemovingId(person.id)}>
                        Remove
                      </Button>
                    )}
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
          if (!assigning) setOpen(false);
        }}
        busy={assigning}
        title="Assign member"
        subtitle="They keep their club login. This only adds them to this event’s crew."
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1 sm:flex-none" disabled={assigning} onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button className="flex-1" form="assign-crew-form" type="submit" disabled={assigning || !userId}>
              {assigning ? "Assigning..." : "Assign"}
            </Button>
          </div>
        }
      >
        <form id="assign-crew-form" onSubmit={assign} className="grid gap-5">
          <Toast message={formError} tone="danger" autoHideMs={false} />
          <Field label="Member">
            <Select value={userId} onChange={(e) => setUserId(e.target.value)} required>
              <option value="">Select a club member</option>
              {members.map((member) => (
                <option key={member.user_id} value={member.user_id}>
                  {member.name}
                  {assignedIds.has(member.user_id) ? " · already assigned" : ""}
                </option>
              ))}
            </Select>
          </Field>
          <div>
            <p className="field-label">Role</p>
            <div className="grid gap-2">
              {ROLES.map((item) => {
                const active = role === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setRole(item.id)}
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
          <Field label="Duty" hint="Optional. Shown to the rest of the crew.">
            <Input value={duty} onChange={(e) => setDuty(e.target.value)} placeholder="Registration desk, logistics, photo…" />
          </Field>
        </form>
      </Sheet>
    </main>
  );
}
