"use client";

import { useEffect, useEffectEvent, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { clubApi, eventApi, firstError, type ClubMember, type EventItem, type EventLocationType, type FormField, type TicketType } from "@/lib/api";
import { useEventWorkspace } from "@/components/events/EventWorkspace";
import { EventCoverPicker } from "@/components/events/EventCoverPicker";
import { VenueMapPicker } from "@/components/events/VenueMapPicker";
import { EventLocationFields } from "@/components/events/EventLocationFields";
import { isOnlineType, looksLikeUrl } from "@/lib/online";
import { EventCoverArt, hasEventCover } from "@/components/events/EventCoverArt";
import { useAuthStore } from "@/store/auth";
import { sitePaths } from "@/lib/site";
import { toDatetimeLocal } from "@/lib/format";
import { COVER_IDEAL } from "@/lib/event-covers";
import {
  Avatar,
  Badge,
  Button,
  Field,
  Input,
  Panel,
  Select,
  Tabs,
  Textarea,
  Toast,
} from "@/components/ui";
import { IconChevron, IconClose, IconEvents, IconPlus } from "@/components/icons";
import { cn } from "@/lib/cn";

type TabId = "event" | "tickets" | "form" | "rules" | "ops";

type DetailsState = {
  title: string;
  summary: string;
  description: string;
  location_type: EventLocationType;
  online_url: string;
  recording_url: string;
  recording_public: boolean;
  venue: string;
  venue_lat: string;
  venue_lng: string;
  geofence_radius_m: string;
  starts_at: string;
  ends_at: string;
  registration_opens_at: string;
  registration_closes_at: string;
  checkin_opens_at: string;
  registration_mode: string;
  capacity: string;
  waitlist_enabled: boolean;
  attendance_mode: string;
  certificates_enabled: boolean;
  certificate_trigger: string;
  allow_club_membership_request: boolean;
  is_public: boolean;
};

const TABS: { id: TabId; label: string }[] = [
  { id: "event", label: "Event" },
  { id: "tickets", label: "Tickets" },
  { id: "form", label: "Form" },
  { id: "rules", label: "Rules" },
  { id: "ops", label: "Operations" },
];

function detailsFromEvent(event: EventItem): DetailsState {
  return {
    title: event.title,
    summary: event.summary ?? "",
    description: event.description ?? "",
    location_type: event.location_type ?? "in_person",
    online_url: event.online_url ?? "",
    recording_url: event.recording_url ?? "",
    recording_public: event.recording_public ?? false,
    venue: event.venue ?? "",
    venue_lat: event.venue_lat?.toString() ?? "",
    venue_lng: event.venue_lng?.toString() ?? "",
    geofence_radius_m: event.geofence_radius_m?.toString() ?? "",
    starts_at: toDatetimeLocal(event.starts_at),
    ends_at: toDatetimeLocal(event.ends_at),
    registration_opens_at: toDatetimeLocal(event.registration_opens_at),
    registration_closes_at: toDatetimeLocal(event.registration_closes_at),
    checkin_opens_at: toDatetimeLocal(event.checkin_opens_at),
    registration_mode: event.registration_mode,
    capacity: event.capacity?.toString() ?? "",
    waitlist_enabled: event.waitlist_enabled,
    attendance_mode: event.attendance_mode,
    certificates_enabled: event.certificates_enabled,
    certificate_trigger: event.certificate_trigger ?? "manual",
    allow_club_membership_request: event.allow_club_membership_request ?? true,
    is_public: event.is_public,
  };
}

function snapshotTickets(tickets: Partial<TicketType>[]) {
  return tickets.map((t) => ({
    id: t.id ?? null,
    name: t.name ?? "",
    capacity: t.capacity ?? null,
    price_cents: t.price_cents ?? 0,
    is_active: t.is_active !== false,
  }));
}

function snapshotFields(fields: FormField[]) {
  return fields.map((f) => ({
    id: f.id ?? null,
    label: f.label,
    type: f.type,
    required: Boolean(f.required),
    options: f.type === "select" ? f.options ?? [] : null,
  }));
}

function settingsFingerprint(details: DetailsState, tickets: Partial<TicketType>[], fields: FormField[]) {
  return JSON.stringify({ details, tickets: snapshotTickets(tickets), fields: snapshotFields(fields) });
}

const REG_MODES = [
  { id: "auto_accept", label: "Auto accept", hint: "Everyone who registers is confirmed" },
  { id: "approval", label: "Needs approval", hint: "You review each request" },
  { id: "fcfs", label: "First come", hint: "Confirmed until capacity is full" },
];

const ATTENDANCE_MODES = [
  { id: "qr", label: "QR check-in", hint: "Scan tickets at the door" },
  { id: "self_geo_camera", label: "On-phone", hint: "Location and camera self check-in" },
  { id: "both", label: "Both", hint: "QR and self check-in" },
];

const CERT_TRIGGERS = [
  { id: "manual", label: "Manual", hint: "Issue from the certificates screen" },
  { id: "on_checkin", label: "On check-in", hint: "Sent when they scan in" },
  { id: "on_event_end", label: "Event end", hint: "Sent after the event closes" },
];

const FIELD_TYPES = [
  { id: "text", label: "Short" },
  { id: "textarea", label: "Long" },
  { id: "select", label: "Choice" },
];

export default function EventSettingsPage() {
  const router = useRouter();
  const { event, setEvent, reload } = useEventWorkspace();
  const { token, club } = useAuthStore();
  const [tab, setTab] = useState<TabId>("event");
  const [members, setMembers] = useState<ClubMember[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [coverOpen, setCoverOpen] = useState(false);
  const [tickets, setTickets] = useState<Partial<TicketType>[]>([]);
  const [fields, setFields] = useState<FormField[]>([]);
  const [staffUser, setStaffUser] = useState("");
  const [staffRole, setStaffRole] = useState("checkin");
  const [optionDraft, setOptionDraft] = useState<Record<number, string>>({});
  const [details, setDetails] = useState<DetailsState>({
    title: "",
    summary: "",
    description: "",
    location_type: "in_person",
    online_url: "",
    recording_url: "",
    recording_public: false,
    venue: "",
    venue_lat: "",
    venue_lng: "",
    geofence_radius_m: "",
    starts_at: "",
    ends_at: "",
    registration_opens_at: "",
    registration_closes_at: "",
    checkin_opens_at: "",
    registration_mode: "auto_accept",
    capacity: "",
    waitlist_enabled: true,
    attendance_mode: "both",
    certificates_enabled: false,
    certificate_trigger: "manual",
    allow_club_membership_request: true,
    is_public: true,
  });
  const [baseline, setBaseline] = useState("");

  useEffect(() => {
    if (!event) return;
    const nextTickets = event.ticket_types ?? [];
    const nextFields = event.form_fields ?? [];
    const nextDetails = detailsFromEvent(event);
    setTickets(nextTickets);
    setFields(nextFields);
    setDetails(nextDetails);
    setBaseline(settingsFingerprint(nextDetails, nextTickets, nextFields));
  }, [event]);

  useEffect(() => {
    const next = new URLSearchParams(window.location.search).get("tab");
    if (next && TABS.some((item) => item.id === next)) setTab(next as TabId);
  }, []);

  useEffect(() => {
    if (!token || !club) return;
    clubApi.members(token, club.id).then((r) => setMembers(r.data.filter((m) => m.membership_status === "active")));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(null), 2500);
    return () => window.clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(null), 5000);
    return () => window.clearTimeout(timer);
  }, [error]);

  const dirty = useMemo(
    () => Boolean(baseline) && settingsFingerprint(details, tickets, fields) !== baseline,
    [baseline, details, tickets, fields],
  );

  function patchDetails<K extends keyof DetailsState>(key: K, value: DetailsState[K]) {
    setDetails((current) => ({ ...current, [key]: value }));
  }

  function patchTicket(index: number, patch: Partial<TicketType>) {
    setTickets((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function patchField(index: number, patch: Partial<FormField>) {
    setFields((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function move<T>(list: T[], index: number, delta: number) {
    const next = index + delta;
    if (next < 0 || next >= list.length) return list;
    const copy = [...list];
    const [item] = copy.splice(index, 1);
    copy.splice(next, 0, item);
    return copy;
  }

  function discard() {
    if (!event || saving) return;
    const nextTickets = event.ticket_types ?? [];
    const nextFields = event.form_fields ?? [];
    const nextDetails = detailsFromEvent(event);
    setTickets(nextTickets);
    setFields(nextFields);
    setDetails(nextDetails);
    setBaseline(settingsFingerprint(nextDetails, nextTickets, nextFields));
    setError(null);
    setMessage("Changes discarded.");
  }

  function requestDiscard() {
    if (!dirty || saving) return;
    if (!window.confirm("Discard unsaved changes? This cannot be undone.")) return;
    discard();
  }

  async function save() {
    if (!token || !club || !event || saving || !dirty) return;
    const online = isOnlineType(details.location_type);
    if (online && details.online_url.trim() && !looksLikeUrl(details.online_url)) {
      setError("The meeting link should be a full https:// link.");
      return;
    }
    if (online && details.recording_url.trim() && !looksLikeUrl(details.recording_url)) {
      setError("The recording link should be a full https:// link.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const res = await eventApi.update(token, club.id, event.id, {
        ...details,
        online_url: online ? details.online_url.trim() || null : null,
        recording_url: online ? details.recording_url.trim() || null : null,
        venue_lat: details.venue_lat ? Number(details.venue_lat) : null,
        venue_lng: details.venue_lng ? Number(details.venue_lng) : null,
        geofence_radius_m: details.geofence_radius_m ? Number(details.geofence_radius_m) : null,
        capacity: details.capacity ? Number(details.capacity) : null,
        ticket_types: tickets.map((t) => ({
          id: t.id,
          name: t.name,
          capacity: t.capacity ?? null,
          price_cents: t.price_cents ?? 0,
          is_active: t.is_active ?? true,
        })),
        form_fields: fields.map((f) => ({
          id: f.id,
          label: f.label,
          type: f.type,
          required: f.required,
          options: f.type === "select" ? f.options ?? [] : null,
        })),
      });
      const nextTickets = res.data.ticket_types ?? tickets;
      const nextFields = res.data.form_fields ?? fields;
      const nextDetails = detailsFromEvent(res.data);
      setEvent(res.data);
      setTickets(nextTickets);
      setFields(nextFields);
      setDetails(nextDetails);
      setBaseline(settingsFingerprint(nextDetails, nextTickets, nextFields));
      setMessage("Settings saved.");
    } catch (err) {
      setError(firstError(err));
    } finally {
      setSaving(false);
    }
  }

  const onSaveShortcut = useEffectEvent(() => {
    if (dirty && !saving) void save();
  });

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "s") return;
      e.preventDefault();
      onSaveShortcut();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!dirty) return;
    function onLeave(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  if (!event) return null;

  const staff = (event.staff ?? []).filter((s) => s.role !== "volunteer");

  return (
    <main className="animate-rise page-main page-stack">
      <Toast message={error} tone="danger" />
      <Toast message={message} />

      <div className="sticky top-[calc(var(--app-bar-h)+env(safe-area-inset-top,0px)+4.25rem)] z-10 -mx-[1.125rem] border-b border-line bg-white/95 px-[1.125rem] backdrop-blur sm:-mx-6 sm:px-6 md:top-0 lg:-mx-8 lg:px-8">
        <Tabs
          variant="underline"
          className="min-w-0 border-b-0"
          value={tab}
          onChange={(id) => {
            setTab(id as TabId);
            const url = new URL(window.location.href);
            url.searchParams.set("tab", id);
            window.history.replaceState(null, "", url.toString());
          }}
          items={TABS.map((item) => ({
            ...item,
            count: item.id === "tickets" ? tickets.length : item.id === "form" ? fields.length : undefined,
          }))}
        />
        {dirty ? (
          <div className="flex items-center gap-2 border-t border-line py-2 animate-rise">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-warning" />
                Unsaved changes
              </p>
              <p className="mt-0.5 hidden text-[11px] text-muted sm:block">⌘S / Ctrl+S saves all tabs</p>
            </div>
            <Button
              size="sm"
              variant="ghost"
              className="min-w-[5.75rem] shrink-0"
              onClick={requestDiscard}
              disabled={saving}
            >
              Discard
            </Button>
            <Button
              size="sm"
              className="min-w-[5.75rem] shrink-0"
              disabled={saving}
              onClick={() => void save()}
            >
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        ) : null}
      </div>

      {tab === "event" ? (
        <div className="grid gap-4">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <Panel title="Identity" subtitle="How the event appears on the public page">
            <button
              type="button"
              onClick={() => setCoverOpen(true)}
              className="relative mb-4 block w-full overflow-hidden rounded-xl border border-line text-left"
            >
              {hasEventCover(event) ? (
                <>
                  <div className="h-32 w-full sm:h-36">
                    <EventCoverArt event={event} />
                  </div>
                  <span className="absolute bottom-2 right-2 inline-flex h-7 items-center rounded-full bg-white/95 px-3 text-[11px] font-semibold text-primary shadow-sm">
                    Change cover
                  </span>
                </>
              ) : (
                <span className="flex h-32 flex-col items-center justify-center gap-2 bg-canvas sm:h-36">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-primary">
                    <IconEvents size={16} />
                  </span>
                  <span className="text-[13px] font-bold text-ink">Add a cover</span>
                  <span className="text-xs text-muted">
                    Suggested looks · library · upload · {COVER_IDEAL.label}
                  </span>
                </span>
              )}
            </button>
            <EventCoverPicker
              open={coverOpen}
              onClose={() => setCoverOpen(false)}
              event={event}
              onSaved={(next) => {
                setEvent(next);
                setMessage("Cover updated.");
              }}
            />
            <div className="grid gap-3">
              <Field label="Title">
                <Input value={details.title} onChange={(e) => patchDetails("title", e.target.value)} />
              </Field>
              <Field label="Summary" hint="One line under the title">
                <Input value={details.summary} onChange={(e) => patchDetails("summary", e.target.value)} />
              </Field>
              <Field label="Description">
                <Textarea value={details.description} onChange={(e) => patchDetails("description", e.target.value)} />
              </Field>
            </div>
          </Panel>

          <div className="space-y-4">
            <Panel title="When" subtitle="Start and end on the public page">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Starts">
                  <Input type="datetime-local" value={details.starts_at} onChange={(e) => patchDetails("starts_at", e.target.value)} />
                </Field>
                <Field label="Ends">
                  <Input type="datetime-local" value={details.ends_at} onChange={(e) => patchDetails("ends_at", e.target.value)} />
                </Field>
              </div>
            </Panel>

            <Panel title="Visibility">
              <Toggle
                checked={details.is_public}
                onChange={(v) => patchDetails("is_public", v)}
                label="Show on public club page"
                hint="People can find this event from your club profile"
              />
            </Panel>
          </div>
          </div>

          <Panel
            title="Where"
            subtitle="In person, online, or both. For a venue: search a place, paste a Google Maps link, or enter coordinates."
          >
            <EventLocationFields
              value={details}
              showRecording
              onChange={(patch) => setDetails((current) => ({ ...current, ...patch }))}
            >
              <VenueMapPicker
                venue={details.venue}
                lat={details.venue_lat}
                lng={details.venue_lng}
                radius={details.geofence_radius_m}
                onChange={(patch) => setDetails((current) => ({ ...current, ...patch }))}
              />
            </EventLocationFields>
          </Panel>
        </div>
      ) : null}

      {tab === "tickets" ? (
        <Panel
          title="Ticket types"
          subtitle="What people pick when they register. At least one active type is required to publish."
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setTickets([...tickets, { name: "New ticket", price_cents: 0, is_active: true }])}
            >
              <IconPlus size={13} />
              Add ticket
            </Button>
          }
          bodyClassName="p-0"
        >
          {tickets.length === 0 ? (
            <div className="p-4">
              <EmptyHint
                title="No ticket types yet"
                body="Add General, VIP, or whatever mix you sell. Price 0 is free."
                action="Add ticket"
                onClick={() => setTickets([{ name: "General", price_cents: 0, is_active: true }])}
              />
            </div>
          ) : (
            <>
              <div className="hidden border-b border-line bg-canvas/70 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.08em] text-muted sm:grid sm:grid-cols-[minmax(0,1fr)_5.5rem_5.5rem_4.75rem_5.5rem] sm:gap-3">
                <span>Name</span>
                <span>Price (₹)</span>
                <span>Capacity</span>
                <span className="text-center">On sale</span>
                <span className="text-right">Order</span>
              </div>
              <div className="divide-y divide-line">
                {tickets.map((ticket, index) => {
                  const active = ticket.is_active !== false;
                  const free = (ticket.price_cents ?? 0) === 0;
                  return (
                    <article
                      key={ticket.id ?? `new-${index}`}
                      className={cn("px-4 py-3 transition", !active && "bg-canvas/40")}
                    >
                      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_5.5rem_5.5rem_4.75rem_5.5rem] sm:items-center sm:gap-3">
                        <div className="min-w-0">
                          <div className="mb-1.5 flex items-center gap-2 sm:hidden">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Ticket {index + 1}</p>
                            <Badge tone={active ? "success" : "muted"}>{active ? "Active" : "Off"}</Badge>
                            {free ? <Badge tone="primary">Free</Badge> : null}
                          </div>
                          <Input
                            value={ticket.name ?? ""}
                            placeholder="Ticket name"
                            onChange={(e) => patchTicket(index, { name: e.target.value })}
                            className="font-semibold"
                          />
                          <div className="mt-1.5 hidden items-center gap-1.5 sm:flex">
                            <Badge tone={active ? "success" : "muted"}>{active ? "Active" : "Off"}</Badge>
                            {free ? <Badge tone="primary">Free</Badge> : null}
                          </div>
                        </div>
                        <div>
                          <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-muted sm:hidden">Price (₹)</p>
                          <Input
                            type="number"
                            min={0}
                            value={((ticket.price_cents ?? 0) / 100).toString()}
                            onChange={(e) => patchTicket(index, { price_cents: Math.round(Number(e.target.value || 0) * 100) })}
                          />
                        </div>
                        <div>
                          <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-muted sm:hidden">Capacity</p>
                          <Input
                            type="number"
                            min={1}
                            placeholder="Open"
                            value={ticket.capacity?.toString() ?? ""}
                            onChange={(e) => patchTicket(index, { capacity: e.target.value ? Number(e.target.value) : null })}
                          />
                        </div>
                        <div className="flex items-center justify-between sm:justify-center">
                          <span className="text-[12px] font-semibold text-ink sm:hidden">On sale</span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={active}
                            aria-label="On sale"
                            onClick={() => patchTicket(index, { is_active: !active })}
                            className={cn(
                              "relative h-5 w-9 shrink-0 rounded-full transition",
                              active ? "bg-primary" : "bg-line",
                            )}
                          >
                            <span
                              className={cn(
                                "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-[left]",
                                active ? "left-[1.125rem]" : "left-0.5",
                              )}
                            />
                          </button>
                        </div>
                        <div className="flex items-center justify-end gap-0.5">
                          <IconButton label="Move up" disabled={index === 0} onClick={() => setTickets((list) => move(list, index, -1))}>
                            <IconChevron size={14} className="rotate-180" />
                          </IconButton>
                          <IconButton
                            label="Move down"
                            disabled={index === tickets.length - 1}
                            onClick={() => setTickets((list) => move(list, index, 1))}
                          >
                            <IconChevron size={14} />
                          </IconButton>
                          <IconButton label="Remove" onClick={() => setTickets(tickets.filter((_, i) => i !== index))}>
                            <IconClose size={14} />
                          </IconButton>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
              <div className="border-t border-line px-4 py-3">
                <button
                  type="button"
                  onClick={() => setTickets([...tickets, { name: "New ticket", price_cents: 0, is_active: true }])}
                  className="inline-flex h-8 items-center gap-1.5 text-[13px] font-semibold text-primary hover:underline"
                >
                  <IconPlus size={14} />
                  Add another ticket
                </button>
              </div>
            </>
          )}
        </Panel>
      ) : null}

      {tab === "form" ? (
        <Panel
          title="Registration questions"
          subtitle="Name, email, and college are always collected. Add anything extra you need."
          action={
            <div className="flex flex-wrap gap-1.5">
              {FIELD_TYPES.map((type) => (
                <Button
                  key={type.id}
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setFields([
                      ...fields,
                      {
                        label: type.id === "select" ? "Choose one" : type.id === "textarea" ? "Tell us more" : "Question",
                        type: type.id,
                        required: false,
                        options: type.id === "select" ? ["Option 1", "Option 2"] : null,
                      },
                    ])
                  }
                >
                  <IconPlus size={13} />
                  {type.label}
                </Button>
              ))}
            </div>
          }
        >
          {fields.length === 0 ? (
            <EmptyHint
              title="No extra questions"
              body="Add a short answer, long answer, or multiple choice. People will see these on the public form."
            />
          ) : (
            <div className="grid gap-3">
              {fields.map((field, index) => (
                <article key={field.id ?? `field-${index}`} className="rounded-xl border border-line bg-canvas/50 p-3">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Question {index + 1}</p>
                    <div className="flex items-center gap-0.5">
                      <IconButton label="Move up" disabled={index === 0} onClick={() => setFields((list) => move(list, index, -1))}>
                        <IconChevron size={14} className="rotate-180" />
                      </IconButton>
                      <IconButton
                        label="Move down"
                        disabled={index === fields.length - 1}
                        onClick={() => setFields((list) => move(list, index, 1))}
                      >
                        <IconChevron size={14} />
                      </IconButton>
                      <IconButton label="Remove" onClick={() => setFields(fields.filter((_, i) => i !== index))}>
                        <IconClose size={14} />
                      </IconButton>
                    </div>
                  </div>
                  <Field label="Label">
                    <Input value={field.label} onChange={(e) => patchField(index, { label: e.target.value })} />
                  </Field>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex rounded-lg border border-line bg-white p-0.5">
                      {FIELD_TYPES.map((type) => (
                        <button
                          key={type.id}
                          type="button"
                          onClick={() =>
                            patchField(index, {
                              type: type.id,
                              options: type.id === "select" ? field.options?.length ? field.options : ["Option 1", "Option 2"] : null,
                            })
                          }
                          className={cn(
                            "h-7 rounded-md px-2.5 text-[11px] font-semibold",
                            field.type === type.id ? "bg-primary-soft text-primary" : "text-muted hover:text-ink",
                          )}
                        >
                          {type.label}
                        </button>
                      ))}
                    </div>
                    <Toggle checked={field.required} onChange={(v) => patchField(index, { required: v })} label="Required" />
                  </div>
                  {field.type === "select" ? (
                    <div className="mt-3">
                      <p className="field-label">Choices</p>
                      <div className="flex flex-wrap gap-1.5">
                        {(field.options ?? []).map((option, optionIndex) => (
                          <button
                            key={`${field.id ?? "new"}-${optionIndex}-${option}`}
                            type="button"
                            onClick={() =>
                              patchField(index, {
                                options: (field.options ?? []).filter((_, i) => i !== optionIndex),
                              })
                            }
                            className="inline-flex h-7 items-center gap-1 rounded-md bg-white px-2 text-[12px] font-semibold text-ink ring-1 ring-line hover:text-danger"
                          >
                            {option}
                            <IconClose size={11} />
                          </button>
                        ))}
                      </div>
                      <form
                        className="mt-2 flex gap-2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const value = (optionDraft[index] ?? "").trim();
                          if (!value) return;
                          const existing = field.options ?? [];
                          if (existing.includes(value)) {
                            setOptionDraft((draft) => ({ ...draft, [index]: "" }));
                            return;
                          }
                          patchField(index, { options: [...existing, value] });
                          setOptionDraft((draft) => ({ ...draft, [index]: "" }));
                        }}
                      >
                        <Input
                          value={optionDraft[index] ?? ""}
                          placeholder="Add a choice"
                          onChange={(e) => setOptionDraft((draft) => ({ ...draft, [index]: e.target.value }))}
                        />
                        <Button type="submit" size="sm" variant="secondary">
                          Add
                        </Button>
                      </form>
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          )}
        </Panel>
      ) : null}

      {tab === "rules" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel title="How people get in" subtitle="Choose the registration flow">
            <ChoiceCards value={details.registration_mode} onChange={(id) => patchDetails("registration_mode", id)} options={REG_MODES} />
            <div className="mt-4 grid gap-3">
              <Field
                label="Event capacity"
                hint={details.registration_mode === "fcfs" ? "Required for first-come registration" : "Leave blank for unlimited"}
              >
                <Input
                  type="number"
                  min={1}
                  placeholder="Unlimited"
                  value={details.capacity}
                  onChange={(e) => patchDetails("capacity", e.target.value)}
                />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Registration opens">
                  <Input
                    type="datetime-local"
                    value={details.registration_opens_at}
                    onChange={(e) => patchDetails("registration_opens_at", e.target.value)}
                  />
                </Field>
                <Field label="Registration closes">
                  <Input
                    type="datetime-local"
                    value={details.registration_closes_at}
                    onChange={(e) => patchDetails("registration_closes_at", e.target.value)}
                  />
                </Field>
              </div>
            </div>
          </Panel>
          <Panel title="When full" subtitle="Waitlist and club growth">
            <Toggle
              checked={details.waitlist_enabled}
              onChange={(v) => patchDetails("waitlist_enabled", v)}
              label="Enable waitlist"
              hint="People can still request a spot after capacity is reached"
            />
            <div className="mt-1 border-t border-line pt-1">
              <Toggle
                checked={details.allow_club_membership_request}
                onChange={(v) => patchDetails("allow_club_membership_request", v)}
                label="Offer club membership"
                hint="Registrants can ask to join the club while signing up"
              />
            </div>
          </Panel>
        </div>
      ) : null}

      {tab === "ops" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-4">
            <Panel title="Check-in" subtitle="How attendance is taken">
              {details.location_type === "online" ? (
                <p className="text-[13px] leading-relaxed text-muted">
                  Online event: attendance is marked automatically when someone presses <strong className="text-ink">Join</strong> on their ticket.
                </p>
              ) : (
                <ChoiceCards value={details.attendance_mode} onChange={(id) => patchDetails("attendance_mode", id)} options={ATTENDANCE_MODES} />
              )}
              {details.location_type === "hybrid" ? (
                <p className="mt-3 text-[12px] text-muted">Online attendees are marked present when they press Join.</p>
              ) : null}
              <div className={cn("mt-4", details.location_type === "online" && "hidden")}>
                <Field label="Check-in opens" hint="Leave blank to open with the event start">
                  <Input
                    type="datetime-local"
                    value={details.checkin_opens_at}
                    onChange={(e) => patchDetails("checkin_opens_at", e.target.value)}
                  />
                </Field>
              </div>
            </Panel>
            <Panel title="Certificates">
              <Toggle
                checked={details.certificates_enabled}
                onChange={(v) => patchDetails("certificates_enabled", v)}
                label="Issue certificates"
                hint="Attendees can receive a verifiable certificate"
              />
              {details.certificates_enabled ? (
                <div className="mt-3">
                  <p className="field-label">When to send</p>
                  <ChoiceCards
                    value={details.certificate_trigger}
                    onChange={(id) => patchDetails("certificate_trigger", id)}
                    options={CERT_TRIGGERS}
                  />
                </div>
              ) : null}
            </Panel>
          </div>

          <div className="space-y-4">
            <Panel title="Staff" subtitle="Managers and door team. Volunteers have their own screen.">
              <div className="divide-y divide-line rounded-xl border border-line">
                {staff.length === 0 ? (
                  <p className="px-3 py-6 text-center text-sm text-muted">No staff assigned yet.</p>
                ) : (
                  staff.map((person) => (
                    <div key={person.id} className="flex items-center gap-3 px-3 py-2.5">
                      <Avatar name={person.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-ink">{person.name}</p>
                        <p className="text-[11px] capitalize text-muted">{person.role}</p>
                      </div>
                      <button
                        type="button"
                        className="text-xs font-bold text-danger"
                        onClick={async () => {
                          if (!token || !club) return;
                          try {
                            await eventApi.removeStaff(token, club.id, event.id, person.id);
                            await reload();
                          } catch (err) {
                            setError(firstError(err));
                          }
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  ))
                )}
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_8rem_auto]">
                <Select value={staffUser} onChange={(e) => setStaffUser(e.target.value)}>
                  <option value="">Select member</option>
                  {members.map((member) => (
                    <option key={member.user_id} value={member.user_id}>
                      {member.name}
                    </option>
                  ))}
                </Select>
                <Select value={staffRole} onChange={(e) => setStaffRole(e.target.value)}>
                  <option value="checkin">Check-in</option>
                  <option value="manager">Manager</option>
                  <option value="viewer">Viewer</option>
                </Select>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    if (!token || !club || !staffUser) return;
                    try {
                      await eventApi.addStaff(token, club.id, event.id, { user_id: Number(staffUser), role: staffRole });
                      setStaffUser("");
                      await reload();
                    } catch (err) {
                      setError(firstError(err));
                    }
                  }}
                >
                  Assign
                </Button>
              </div>
            </Panel>

            <Panel title="Danger zone" subtitle="Unpublish or remove this event">
              <div className="flex flex-wrap gap-2">
                {event.status === "published" ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      if (!token || !club) return;
                      try {
                        const res = await eventApi.unpublish(token, club.id, event.id);
                        setEvent(res.data);
                        setMessage("Unpublished.");
                      } catch (err) {
                        setError(firstError(err));
                      }
                    }}
                  >
                    Unpublish
                  </Button>
                ) : null}
                {event.status === "published" ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      if (!token || !club) return;
                      const res = await eventApi.complete(token, club.id, event.id);
                      setEvent(res.data);
                      setMessage("Marked complete.");
                    }}
                  >
                    Mark complete
                  </Button>
                ) : null}
                {event.status !== "cancelled" ? (
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={async () => {
                      if (
                        !token ||
                        !club ||
                        !confirm(
                          "Cancel this event? All pending, waitlisted, and confirmed registrations will be marked cancelled and notified.",
                        )
                      ) {
                        return;
                      }
                      try {
                        const res = await eventApi.cancel(token, club.id, event.id);
                        setEvent(res.data);
                        setMessage(res.message || "Event cancelled.");
                      } catch (err) {
                        setError(firstError(err));
                      }
                    }}
                  >
                    Cancel event
                  </Button>
                ) : (
                  <p className="text-[13px] font-semibold text-danger">This event is cancelled.</p>
                )}
                <Button
                  size="sm"
                  variant="danger"
                  onClick={async () => {
                    if (!token || !club || !confirm("Delete this event?")) return;
                    await eventApi.destroy(token, club.id, event.id);
                    router.push(sitePaths.events);
                  }}
                >
                  Delete
                </Button>
              </div>
            </Panel>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function ChoiceCards({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (id: string) => void;
  options: { id: string; label: string; hint: string }[];
}) {
  return (
    <div className={cn("grid gap-2", options.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
      {options.map((option) => {
        const active = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
            className={cn(
              "rounded-xl border p-3 text-left transition",
              active ? "border-primary bg-primary-soft" : "border-line bg-white hover:border-primary/30",
            )}
          >
            <p className={cn("text-[13px] font-bold", active ? "text-primary" : "text-ink")}>{option.label}</p>
            <p className="mt-0.5 text-[11px] leading-snug text-muted">{option.hint}</p>
          </button>
        );
      })}
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex w-full items-center gap-3 py-2 text-left">
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold text-ink">{label}</span>
        {hint ? <span className="mt-0.5 block text-xs text-muted">{hint}</span> : null}
      </span>
      <span className={cn("relative h-5 w-9 shrink-0 rounded-full transition", checked ? "bg-primary" : "bg-line")}>
        <span
          className={cn(
            "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-[left]",
            checked ? "left-[1.125rem]" : "left-0.5",
          )}
        />
      </span>
    </button>
  );
}

function IconButton({
  children,
  onClick,
  disabled,
  label,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-white hover:text-ink disabled:opacity-30"
    >
      {children}
    </button>
  );
}

function EmptyHint({
  title,
  body,
  action,
  onClick,
}: {
  title: string;
  body: string;
  action?: string;
  onClick?: () => void;
}) {
  return (
    <div className="rounded-xl border border-dashed border-line bg-white px-4 py-10 text-center">
      <p className="text-sm font-extrabold text-ink">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-xs text-muted">{body}</p>
      {action && onClick ? (
        <Button size="sm" className="mt-3" onClick={onClick}>
          {action}
        </Button>
      ) : null}
    </div>
  );
}
