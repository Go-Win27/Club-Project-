"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { clubApi, firstError, type ClubInvite, type ClubMember } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { AccessPicker } from "@/components/members/AccessPicker";
import {
  Avatar,
  Badge,
  Button,
  CheckRow,
  EmptyState,
  Field,
  Input,
  PageHeader,
  SearchInput,
  Skeleton,
  StatCard,
  Tabs,
  Textarea,
  Toast,
  Sheet,
} from "@/components/ui";
import { accessLabel, defaultAccessCatalog, type AccessCatalog, type AccessPreset } from "@/lib/club-access";
import { assertUploadableImage } from "@/lib/media";
import { copyText, formatDate, primaryClubRole, roleTone } from "@/lib/format";
import { toAppUrl } from "@/lib/site";
import { IconChevron, IconLink, IconMembers, IconPlus } from "@/components/icons";
import { cn } from "@/lib/cn";

type TabId = "active" | "requested" | "invites";

function hasClubOs(member: ClubMember) {
  const preset = member.access_preset ?? primaryClubRole(member.roles);
  if (preset === "club_owner" || preset === "club_admin" || preset === "custom") return true;
  return (member.permissions ?? []).includes("workspace.access");
}

function inviteRoleLabel(role: string) {
  if (role === "club_admin") return "Admin";
  return "Member";
}

function parseEmails(raw: string) {
  return [
    ...new Set(
      raw
        .split(/[\s,;]+/)
        .map((value) => value.trim().toLowerCase())
        .filter((value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)),
    ),
  ];
}

function inviteStatus(invite: ClubInvite) {
  if (!invite.is_active) return "Inactive";
  if (invite.expires_at && new Date(invite.expires_at).getTime() < Date.now()) return "Expired";
  return "Active";
}

export default function MembersPage() {
  const { token, club, hasPermission } = useAuthStore();
  const [members, setMembers] = useState<ClubMember[]>([]);
  const [invites, setInvites] = useState<ClubInvite[]>([]);
  const [inviteRole, setInviteRole] = useState("club_member");
  const [inviteEmails, setInviteEmails] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("active");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<ClubMember | null>(null);
  const [edit, setEdit] = useState({ title: "", bio: "", is_public: true });
  const [inviteOpen, setInviteOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [revokingId, setRevokingId] = useState<number | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [add, setAdd] = useState({ name: "", email: "", title: "" });
  const [addPreset, setAddPreset] = useState<AccessPreset>("club_member");
  const [addPermissions, setAddPermissions] = useState<string[]>([]);
  const [editPreset, setEditPreset] = useState<AccessPreset>("club_member");
  const [editPermissions, setEditPermissions] = useState<string[]>([]);
  const [catalog, setCatalog] = useState<AccessCatalog>(defaultAccessCatalog);

  const canManage = hasPermission("clubs.manage_members");
  const canInvite = canManage || hasPermission("members.invite");

  function accessPayload(preset: AccessPreset, permissions: string[]) {
    if (preset === "club_admin") return { role: "club_admin" as const };
    return { role: "club_member" as const, permissions: preset === "custom" ? permissions : [] };
  }

  const load = useCallback(async () => {
    if (!token || !club) return;
    setError(null);
    const [memberRes, inviteRes, accessRes] = await Promise.all([
      clubApi.members(token, club.id),
      canInvite
        ? clubApi.invites(token, club.id)
        : Promise.resolve({ data: [] as ClubInvite[] }),
      canManage
        ? clubApi.accessCatalog(token, club.id)
        : Promise.resolve({ data: defaultAccessCatalog }),
    ]);
    setMembers(memberRes.data);
    setInvites(inviteRes.data);
    if (accessRes.data?.groups) setCatalog(accessRes.data);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, canInvite, canManage]);

  useEffect(() => {
    if (!token || !club) return;
    load()
      .catch((err) => setError(firstError(err)))
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, load]);

  const requested = members.filter((member) => member.membership_status === "requested");
  const active = members.filter((member) => member.membership_status === "active" || !member.membership_status);
  const withOs = active.filter(hasClubOs);

  const filteredActive = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return active;
    return active.filter((member) => {
      const hay = `${member.name} ${member.email} ${member.title ?? ""} ${accessLabel(member.access_preset)}`.toLowerCase();
      return hay.includes(q);
    });
  }, [active, query]);

  const filteredRequested = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return requested;
    return requested.filter((member) => `${member.name} ${member.email}`.toLowerCase().includes(q));
  }, [requested, query]);

  function openAdd() {
    setAddError(null);
    setAdd({ name: "", email: "", title: "" });
    setAddPreset("club_member");
    setAddPermissions([]);
    setAddOpen(true);
  }

  function openInvite() {
    setInviteError(null);
    setInviteRole("club_member");
    setInviteEmails("");
    setInviteOpen(true);
  }

  async function addMember(e: FormEvent) {
    e.preventDefault();
    if (!token || !club) return;
    setAddError(null);
    setAdding(true);
    try {
      await clubApi.addMember(token, club.id, {
        name: add.name.trim(),
        email: add.email.trim(),
        title: add.title.trim() || undefined,
        ...accessPayload(addPreset, addPermissions),
      });
      setSuccess(`Added ${add.name.trim()}. We emailed them a login link.`);
      setAddOpen(false);
      load();
    } catch (err) {
      setAddError(firstError(err));
    } finally {
      setAdding(false);
    }
  }

  async function createInvite() {
    if (!token || !club) return;
    setInviteError(null);
    setInviting(true);
    try {
      const emails = parseEmails(inviteEmails);
      const res = await clubApi.createInvite(token, club.id, {
        role: inviteRole,
        emails: emails.length ? emails : undefined,
      });
      await copyText(toAppUrl(res.data.url));
      const sent = res.data.emails_sent ?? emails.length;
      setSuccess(
        sent
          ? `Invite created, copied, and emailed to ${sent} ${sent === 1 ? "person" : "people"}.`
          : "Invite link created and copied.",
      );
      setInviteOpen(false);
      setTab("invites");
      load();
    } catch (err) {
      setInviteError(firstError(err));
    } finally {
      setInviting(false);
    }
  }

  async function revokeInvite(invite: ClubInvite) {
    if (!token || !club) return;
    setRevokingId(invite.id);
    try {
      await clubApi.revokeInvite(token, club.id, invite.id);
      setSuccess("Invite deactivated.");
      load();
    } catch (err) {
      setError(firstError(err));
    } finally {
      setRevokingId(null);
    }
  }

  function openEdit(member: ClubMember) {
    setEditError(null);
    setConfirmRemove(false);
    setEditing(member);
    setEdit({
      title: member.title ?? "",
      bio: member.bio ?? "",
      is_public: member.is_public,
    });
    const preset = (member.access_preset as AccessPreset | undefined) ?? "club_member";
    setEditPreset(preset === "club_owner" ? "club_owner" : preset);
    setEditPermissions(member.permissions ?? []);
  }

  async function saveMember(e: FormEvent) {
    e.preventDefault();
    if (!token || !club || !editing) return;
    setEditError(null);
    setSaving(true);
    try {
      await clubApi.updateMember(token, club.id, editing.id, {
        title: edit.title,
        bio: edit.bio,
        ...(primaryClubRole(editing.roles) === "club_owner" ? {} : accessPayload(editPreset, editPermissions)),
        is_public: edit.is_public,
      });
      setSuccess("Member updated.");
      setEditing(null);
      load();
    } catch (err) {
      setEditError(firstError(err));
    } finally {
      setSaving(false);
    }
  }

  async function uploadAvatar(file?: File) {
    if (!token || !club || !editing || !file) return;
    const problem = assertUploadableImage(file, 3);
    if (problem) {
      setEditError(problem);
      return;
    }
    const fd = new FormData();
    fd.append("avatar", file);
    setEditError(null);
    setUploadingAvatar(true);
    try {
      const res = await clubApi.updateMember(token, club.id, editing.id, fd);
      setEditing(res.data);
      load();
    } catch (err) {
      setEditError(firstError(err));
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function removeMember() {
    if (!token || !club || !editing) return;
    setEditError(null);
    try {
      await clubApi.removeMember(token, club.id, editing.id);
      setEditing(null);
      setConfirmRemove(false);
      setSuccess("Member removed.");
      load();
    } catch (err) {
      setEditError(firstError(err));
    }
  }

  async function approve(member: ClubMember) {
    if (!token || !club) return;
    try {
      await clubApi.approveMember(token, club.id, member.id);
      setSuccess(`Approved ${member.name}.`);
      load();
    } catch (err) {
      setError(firstError(err));
    }
  }

  async function reject(member: ClubMember) {
    if (!token || !club) return;
    try {
      await clubApi.rejectMember(token, club.id, member.id);
      setSuccess(`Rejected ${member.name}.`);
      load();
    } catch (err) {
      setError(firstError(err));
    }
  }

  const ownerLocked = primaryClubRole(editing?.roles) === "club_owner" || editPreset === "club_owner";
  const displayed = tab === "requested" ? filteredRequested : filteredActive;

  return (
    <>
      <PageHeader
        title="Members"
        subtitle="Your team, join requests, and invite links."
        actions={
          canInvite || canManage ? (
            <>
              {canInvite ? (
                <Button variant="secondary" size="sm" onClick={openInvite}>
                  <IconLink size={14} />
                  Invite
                </Button>
              ) : null}
              {canManage ? (
                <Button size="sm" onClick={openAdd}>
                  <IconPlus size={14} />
                  Add member
                </Button>
              ) : null}
            </>
          ) : null
        }
      />
      <main className="animate-rise page-main page-stack">
        <Toast message={error} tone="danger" />
        <Toast message={success} />

        {loading && members.length === 0 ? (
          <div className="page-stack">
            <div className="grid gap-3 sm:grid-cols-3">
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} className="h-[5.75rem] rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-12 rounded-xl" />
            <Skeleton className="h-40 rounded-xl" />
          </div>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <StatCard
                label="Team"
                value={active.length}
                caption="Active members"
                active={tab === "active"}
                onClick={() => setTab("active")}
              />
              <StatCard
                label="Club OS"
                value={withOs.length}
                caption={withOs.length ? "Can open the dashboard" : "Members stay on student login"}
              />
              <StatCard
                label="Requests"
                value={requested.length}
                caption={requested.length ? "Waiting for approval" : "No join requests"}
                emphasize={requested.length > 0}
                active={tab === "requested"}
                onClick={() => setTab("requested")}
              />
            </div>

            <div className="cu-toolbar">
              <Tabs
                variant="bare"
                className="min-w-0 flex-1"
                value={tab}
                onChange={(id) => setTab(id as TabId)}
                items={[
                  { id: "active", label: "Team", count: active.length },
                  { id: "requested", label: "Requests", count: requested.length },
                  { id: "invites", label: "Invites", count: invites.length },
                ]}
              />
              {tab !== "invites" ? (
                <SearchInput
                  className="cu-search w-full sm:w-64 sm:shrink-0"
                  placeholder={tab === "requested" ? "Search requests" : "Search members"}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              ) : null}
            </div>

            {tab === "invites" ? (
              invites.length === 0 ? (
                <EmptyState
                  icon={<IconLink size={18} />}
                  title="No invite links yet"
                  body="Share a link or email people so they can join as a member or an admin."
                  action={canInvite ? "Create invite" : undefined}
                  onAction={canInvite ? openInvite : undefined}
                />
              ) : (
                <div className="surface-panel divide-y divide-line overflow-hidden">
                  {invites.map((invite) => {
                    const status = inviteStatus(invite);
                    const activeInvite = status === "Active";
                    return (
                      <div key={invite.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-ink">
                              {invite.label && invite.label !== "Club member invite"
                                ? invite.label
                                : `${inviteRoleLabel(invite.role)} invite`}
                            </p>
                            <Badge tone={invite.role === "club_admin" ? "primary" : "muted"}>
                              {invite.role === "club_admin" ? "Club OS" : "Student login"}
                            </Badge>
                            <Badge tone={activeInvite ? "success" : "muted"}>{status}</Badge>
                          </div>
                          <p className="mt-0.5 truncate text-[13px] text-muted" title={toAppUrl(invite.url)}>
                            {toAppUrl(invite.url)}
                          </p>
                          <p className="mt-0.5 text-[13px] text-muted">
                            Used {invite.uses_count}
                            {invite.max_uses ? ` / ${invite.max_uses}` : ""} {invite.uses_count === 1 ? "time" : "times"}
                            {invite.expires_at ? (
                              <>
                                <span className="text-line"> · </span>
                                {activeInvite ? `Expires ${formatDate(invite.expires_at)}` : `Ended ${formatDate(invite.expires_at)}`}
                              </>
                            ) : null}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={!activeInvite}
                            onClick={async () => {
                              await copyText(toAppUrl(invite.url));
                              setSuccess("Link copied.");
                            }}
                          >
                            Copy link
                          </Button>
                          {canInvite && activeInvite ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={revokingId === invite.id}
                              onClick={() => revokeInvite(invite)}
                            >
                              {revokingId === invite.id ? "…" : "Deactivate"}
                            </Button>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : displayed.length === 0 ? (
              <EmptyState
                icon={<IconMembers size={18} />}
                title={
                  query
                    ? "No matching people"
                    : tab === "requested"
                      ? "No pending requests"
                      : "No members yet"
                }
                body={
                  query
                    ? "Try another name or email."
                    : tab === "requested"
                      ? "Join requests from events will appear here."
                      : "Add your core team, then choose who can open Club OS."
                }
                action={!query && tab === "active" && canManage ? "Add member" : undefined}
                onAction={!query && tab === "active" && canManage ? openAdd : undefined}
              />
            ) : (
              <div className="surface-panel divide-y divide-line overflow-hidden">
                {displayed.map((member) => (
                  <div key={member.id} className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-5">
                    <button
                      type="button"
                      onClick={() => (tab === "requested" ? undefined : openEdit(member))}
                      className={cn(
                        "flex min-w-0 flex-1 items-center gap-3.5 text-left",
                        tab !== "requested" && "rounded-xl hover:opacity-90",
                      )}
                    >
                      <Avatar src={member.avatar_url} name={member.name} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-semibold text-ink">{member.name}</p>
                          {tab === "requested" ? (
                            <Badge tone="warning">Requested</Badge>
                          ) : (
                            <Badge tone={roleTone(member.access_preset ?? primaryClubRole(member.roles))}>
                              {accessLabel(member.access_preset)}
                            </Badge>
                          )}
                          {tab === "active" && !member.is_public ? <Badge tone="muted">Hidden</Badge> : null}
                        </div>
                        <p className="mt-0.5 truncate text-[13px] text-muted">
                          {member.title ? `${member.title} · ` : ""}
                          {member.email}
                        </p>
                      </div>
                    </button>
                    {tab === "requested" ? (
                      <div className="flex gap-2">
                        <Button size="sm" variant="secondary" onClick={() => reject(member)}>
                          Decline
                        </Button>
                        <Button size="sm" onClick={() => approve(member)}>
                          Approve
                        </Button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openEdit(member)}
                        className="hidden text-muted sm:flex"
                        aria-label={`Edit ${member.name}`}
                      >
                        <IconChevron size={16} className="-rotate-90 opacity-40" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      <Sheet
        open={addOpen}
        onClose={() => {
          if (!adding) setAddOpen(false);
        }}
        busy={adding}
        title="Add member"
        subtitle="We’ll email them a link to set a password. Member stays on student login unless you grant Club OS."
        wide
        tall
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1 sm:flex-none" disabled={adding} onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button
              className="flex-1"
              form="add-member-form"
              type="submit"
              disabled={adding || !add.name.trim() || !add.email.trim()}
            >
              {adding ? "Adding..." : "Add & email login"}
            </Button>
          </div>
        }
      >
        <form id="add-member-form" onSubmit={addMember} className="grid gap-5">
          <Toast message={addError} tone="danger" autoHideMs={false} />
          <div className="grid gap-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">Person</p>
            <Field label="Full name">
              <Input
                value={add.name}
                onChange={(e) => setAdd({ ...add, name: e.target.value })}
                placeholder="Priya Sharma"
                autoComplete="name"
                required
              />
            </Field>
            <Field label="Email" hint="We’ll send a password link if they don’t have an account yet.">
              <Input
                type="email"
                value={add.email}
                onChange={(e) => setAdd({ ...add, email: e.target.value })}
                placeholder="priya@college.edu"
                autoComplete="email"
                required
              />
            </Field>
            <Field label="Title" hint="Optional. Shown on the public club page.">
              <Input
                value={add.title}
                onChange={(e) => setAdd({ ...add, title: e.target.value })}
                placeholder="President, Design lead…"
              />
            </Field>
          </div>
          <AccessPicker
            catalog={catalog}
            preset={addPreset}
            permissions={addPermissions}
            onPreset={setAddPreset}
            onPermissions={setAddPermissions}
          />
        </form>
      </Sheet>

      <Sheet
        open={inviteOpen}
        onClose={() => {
          if (!inviting) setInviteOpen(false);
        }}
        busy={inviting}
        title="Invite people"
        subtitle="Create a 14-day link. Member links stay on student login; admin links open Club OS. Email is optional — you can just copy the link."
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1 sm:flex-none" disabled={inviting} onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button className="flex-1" onClick={createInvite} disabled={inviting}>
              {inviting
                ? "Creating..."
                : parseEmails(inviteEmails).length
                  ? "Create, email & copy"
                  : "Create & copy link"}
            </Button>
          </div>
        }
      >
        <div className="grid gap-5">
          <Toast message={inviteError} tone="danger" autoHideMs={false} />
          <div>
            <p className="field-label">Who can join</p>
            <div className="grid gap-2">
              {(
                [
                  {
                    id: "club_member",
                    label: "Member",
                    hint: "Join the club. Student login only — no dashboard.",
                  },
                  {
                    id: "club_admin",
                    label: "Admin",
                    hint: "Join with full Club OS access.",
                  },
                ] as const
              ).map((option) => {
                const selected = inviteRole === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setInviteRole(option.id)}
                    className={cn(
                      "rounded-2xl border px-3.5 py-3 text-left transition",
                      selected
                        ? "border-primary/40 bg-primary-soft text-primary shadow-[var(--shadow-sm)]"
                        : "border-line bg-white text-ink hover:border-primary/25",
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold">{option.label}</span>
                      <span
                        className={cn(
                          "flex h-4 w-4 items-center justify-center rounded-full border",
                          selected ? "border-primary bg-primary" : "border-line bg-white",
                        )}
                      >
                        {selected ? <span className="h-1.5 w-1.5 rounded-full bg-white" /> : null}
                      </span>
                    </span>
                    <span className={cn("mt-1 block text-[12px] leading-snug", selected ? "text-primary/80" : "text-muted")}>
                      {option.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <Field
            label="Email invites"
            hint="Optional. One per line or comma-separated. We’ll send the join link."
          >
            <Textarea
              className="min-h-28"
              value={inviteEmails}
              onChange={(e) => setInviteEmails(e.target.value)}
              placeholder={"priya@college.edu\narjun@college.edu"}
            />
          </Field>
        </div>
      </Sheet>

      <Sheet
        open={Boolean(editing)}
        onClose={() => {
          if (!saving && !uploadingAvatar) setEditing(null);
        }}
        busy={saving || uploadingAvatar}
        title={editing?.name ?? "Member"}
        subtitle={editing?.email}
        wide
        tall
        footer={
          confirmRemove ? (
            <div className="flex gap-2">
              <Button variant="secondary" className="flex-1" disabled={saving} onClick={() => setConfirmRemove(false)}>
                Keep member
              </Button>
              <Button variant="danger" className="flex-1" disabled={saving} onClick={removeMember}>
                Remove
              </Button>
            </div>
          ) : (
            <div className="flex gap-2">
              {canManage && !ownerLocked ? (
                <Button variant="danger" disabled={saving || uploadingAvatar} onClick={() => setConfirmRemove(true)}>
                  Remove
                </Button>
              ) : null}
              <Button
                variant="secondary"
                className="flex-1 sm:flex-none"
                disabled={saving || uploadingAvatar}
                onClick={() => setEditing(null)}
              >
                Cancel
              </Button>
              <Button className="flex-1" form="edit-member-form" type="submit" disabled={saving || uploadingAvatar}>
                {saving ? "Saving..." : "Save"}
              </Button>
            </div>
          )
        }
      >
        <form id="edit-member-form" onSubmit={saveMember} className="grid gap-5">
          <Toast message={editError} tone="danger" autoHideMs={false} />
          {confirmRemove ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-3 text-[13px] leading-relaxed font-medium text-danger">
              Remove {editing?.name} from the club? They lose Club OS access and will no longer appear on the public page.
            </div>
          ) : null}

          <div className="flex items-center gap-4">
            <label className={cn("relative", uploadingAvatar ? "pointer-events-none opacity-60" : "cursor-pointer")}>
              <Avatar src={editing?.avatar_url} name={editing?.name} size="lg" className="h-16 w-16 text-lg" />
              <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-white shadow-[var(--shadow-sm)]">
                <IconPlus size={14} />
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={uploadingAvatar || saving}
                onChange={(e) => uploadAvatar(e.target.files?.[0])}
              />
            </label>
            <div className="min-w-0">
              <p className="text-sm font-bold text-ink">{editing?.name}</p>
              <p className="mt-0.5 text-[13px] text-muted">
                {uploadingAvatar ? "Uploading photo…" : "Tap the photo to replace it."}
              </p>
            </div>
          </div>

          <div className="grid gap-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">Profile</p>
            <Field label="Title" hint="Shown on the public club page.">
              <Input
                value={edit.title}
                onChange={(e) => setEdit({ ...edit, title: e.target.value })}
                placeholder="President, Design lead…"
              />
            </Field>
            <Field label="Bio">
              <Textarea
                className="min-h-24"
                value={edit.bio}
                onChange={(e) => setEdit({ ...edit, bio: e.target.value })}
                placeholder="A short line about their role in the club."
              />
            </Field>
            <div className="rounded-2xl border border-line bg-canvas/50 px-3.5 py-3">
              <CheckRow checked={edit.is_public} onChange={(is_public) => setEdit({ ...edit, is_public })}>
                Show on the public club page
              </CheckRow>
            </div>
          </div>

          {ownerLocked ? (
            <div className="rounded-2xl border border-line bg-canvas/70 px-3.5 py-3">
              <p className="text-[13px] font-bold text-ink">Owner access</p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
                The club owner always has full Club OS. Transfer ownership isn’t available here.
              </p>
            </div>
          ) : (
            <AccessPicker
              catalog={catalog}
              preset={editPreset}
              permissions={editPermissions}
              onPreset={setEditPreset}
              onPermissions={setEditPermissions}
            />
          )}
        </form>
      </Sheet>
    </>
  );
}
