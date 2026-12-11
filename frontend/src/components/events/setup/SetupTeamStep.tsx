"use client";

import { useState } from "react";
import { eventApi, firstError, type ClubMember, type EventInvite, type EventItem, type EventStaff } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { Avatar, Badge, Button, Field, Input, Panel, Select, Toast } from "@/components/ui";
import { copyText } from "@/lib/format";
import { SetupEmpty, SetupNotice, SetupRemove } from "@/components/events/setup/setup-ui";

const TEAM_ROLES = [
  { id: "manager", label: "Manager" },
  { id: "checkin", label: "Check-in" },
  { id: "viewer", label: "Viewer" },
] as const;

export function SetupTeamStep({
  event,
  members,
  invites,
  onChange,
  onInvites,
}: {
  event: EventItem;
  members: ClubMember[];
  invites: EventInvite[];
  onChange: (event: EventItem) => void;
  onInvites: (invites: EventInvite[]) => void;
}) {
  const { token, club } = useAuthStore();
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState("checkin");
  const [volunteerId, setVolunteerId] = useState("");
  const [duty, setDuty] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const active = members.filter((m) => m.membership_status === "active");
  const staff = event.staff ?? [];
  const assigned = new Set(staff.map((s) => s.user_id));
  const available = active.filter((m) => !assigned.has(m.user_id));
  const team = staff.filter((s) => s.role !== "volunteer");
  const volunteers = staff.filter((s) => s.role === "volunteer");
  const volunteerLink = invites.find((item) => item.type === "event_volunteer" && item.is_active);
  const needsStaff = event.attendance_mode === "qr" || event.attendance_mode === "both";
  const hasOps = team.some((s) => s.role === "manager" || s.role === "checkin");
  const noMembers = available.length === 0;

  async function addStaff(payload: { user_id: number; role: string; duty?: string }) {
    if (!token || !club) return;
    setError(null);
    try {
      await eventApi.addStaff(token, club.id, event.id, payload);
      const res = await eventApi.show(token, club.id, event.id);
      onChange(res.data);
    } catch (err) {
      setError(firstError(err));
    }
  }

  async function remove(row: EventStaff) {
    if (!token || !club) return;
    await eventApi.removeStaff(token, club.id, event.id, row.id);
    onChange({ ...event, staff: staff.filter((item) => item.id !== row.id) });
  }

  async function makeInvite() {
    if (!token || !club) return;
    setError(null);
    try {
      const res = await eventApi.createEventInvite(token, club.id, event.id, {
        type: "event_volunteer",
        label: "Volunteer invite",
        role: "volunteer",
      });
      onInvites([res.data, ...invites]);
    } catch (err) {
      setError(firstError(err));
    }
  }

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <div className="xl:col-span-2 grid gap-2">
        <Toast message={error} tone="danger" />
        {needsStaff && !hasOps ? (
          <SetupNotice>QR check-in needs a manager or check-in lead before you can publish. You can skip for now.</SetupNotice>
        ) : null}
      </div>

      <Panel title="Event team" subtitle="Active club members only" count={team.length}>
        <div className="grid gap-3">
          <div className="grid gap-2 sm:grid-cols-[1fr_8.5rem_auto] sm:items-end">
            <Field label="Member" required={false}>
              <Select value={userId} onChange={(e) => setUserId(e.target.value)}>
                <option value="">{noMembers ? "No members left" : "Select member"}</option>
                {available.map((member) => (
                  <option key={member.id} value={member.user_id}>
                    {member.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Role" required={false}>
              <Select value={role} onChange={(e) => setRole(e.target.value)}>
                {TEAM_ROLES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Button
              type="button"
              size="sm"
              disabled={!userId}
              onClick={() => {
                void addStaff({ user_id: Number(userId), role });
                setUserId("");
              }}
            >
              Add
            </Button>
          </div>
          {team.length ? (
            team.map((row) => (
              <div key={row.id} className="flex items-center gap-2.5 rounded-xl border border-line px-2.5 py-2">
                <Avatar name={row.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold">{row.name}</p>
                  <Badge className="mt-0.5">{TEAM_ROLES.find((item) => item.id === row.role)?.label ?? row.role}</Badge>
                </div>
                <SetupRemove onClick={() => void remove(row)} />
              </div>
            ))
          ) : (
            <SetupEmpty title="No team yet" body="Add a manager or check-in lead if you’ll scan QR at the door." />
          )}
        </div>
      </Panel>

      <Panel title="Volunteers" subtitle="Club members, or a link for people not in the club" count={volunteers.length}>
        <div className="grid gap-3">
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field label="Club member" required={false}>
              <Select value={volunteerId} onChange={(e) => setVolunteerId(e.target.value)}>
                <option value="">{noMembers ? "No members left" : "Select member"}</option>
                {available.map((member) => (
                  <option key={member.id} value={member.user_id}>
                    {member.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Duty" required={false}>
              <Input value={duty} onChange={(e) => setDuty(e.target.value)} placeholder="Desk, stage…" />
            </Field>
            <Button
              type="button"
              size="sm"
              disabled={!volunteerId}
              onClick={() => {
                void addStaff({ user_id: Number(volunteerId), role: "volunteer", duty: duty || undefined });
                setVolunteerId("");
                setDuty("");
              }}
            >
              Add
            </Button>
          </div>
          {volunteers.length ? (
            volunteers.map((row) => (
              <div key={row.id} className="flex items-center gap-2.5 rounded-xl border border-line px-2.5 py-2">
                <Avatar name={row.name} size="sm" />
                <p className="min-w-0 flex-1 truncate text-[13px] font-semibold">
                  {row.name}
                  {row.duty ? <span className="font-medium text-muted"> · {row.duty}</span> : null}
                </p>
                <SetupRemove onClick={() => void remove(row)} />
              </div>
            ))
          ) : (
            <SetupEmpty title="No volunteers yet" body="Assign a club member or share an invite link." />
          )}
          <div className="rounded-xl border border-dashed border-line bg-canvas/40 px-3 py-2.5">
            <p className="text-[13px] font-semibold text-ink">Not in the club yet?</p>
            <p className="mt-0.5 text-[12px] text-muted">A volunteer invite joins this event only.</p>
            {volunteerLink ? (
              <div className="mt-2 flex gap-2">
                <Input readOnly value={volunteerLink.url} />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    await copyText(volunteerLink.url);
                    setCopied(true);
                  }}
                >
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
            ) : (
              <Button className="mt-2" type="button" size="sm" variant="secondary" onClick={() => void makeInvite()}>
                Create invite link
              </Button>
            )}
          </div>
        </div>
      </Panel>
    </div>
  );
}
