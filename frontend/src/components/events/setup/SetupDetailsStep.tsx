"use client";

import type { EventItem, EventLocationType, TicketType } from "@/lib/api";
import { VenueMapPicker } from "@/components/events/VenueMapPicker";
import { EventLocationFields } from "@/components/events/EventLocationFields";
import { isOnlineType, looksLikeUrl } from "@/lib/online";
import { IconClose, IconPlus } from "@/components/icons";
import { Badge, Button, Field, FieldMark, Input, Panel, Textarea } from "@/components/ui";
import { cn } from "@/lib/cn";
import { toDatetimeLocal } from "@/lib/format";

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

export type DetailsValues = {
  title: string;
  summary: string;
  description: string;
  location_type: EventLocationType;
  online_url: string;
  venue: string;
  venue_lat: string;
  venue_lng: string;
  geofence_radius_m: string;
  starts_at: string;
  ends_at: string;
  registration_opens_at: string;
  registration_closes_at: string;
  registration_mode: string;
  capacity: string;
  waitlist_enabled: boolean;
  allow_club_membership_request: boolean;
  attendance_mode: string;
  checkin_opens_at: string;
  tickets: Partial<TicketType>[];
};

export function detailsFromEvent(event?: EventItem | null): DetailsValues {
  return {
    title: event?.title ?? "",
    summary: event?.summary ?? "",
    description: event?.description ?? "",
    location_type: event?.location_type ?? "in_person",
    online_url: event?.online_url ?? "",
    venue: event?.venue ?? "",
    venue_lat: event?.venue_lat != null ? String(event.venue_lat) : "",
    venue_lng: event?.venue_lng != null ? String(event.venue_lng) : "",
    geofence_radius_m: event?.geofence_radius_m != null ? String(event.geofence_radius_m) : "150",
    starts_at: toDatetimeLocal(event?.starts_at),
    ends_at: toDatetimeLocal(event?.ends_at),
    registration_opens_at: toDatetimeLocal(event?.registration_opens_at),
    registration_closes_at: toDatetimeLocal(event?.registration_closes_at),
    registration_mode: event?.registration_mode ?? "auto_accept",
    capacity: event?.capacity != null ? String(event.capacity) : "",
    waitlist_enabled: event?.waitlist_enabled ?? true,
    allow_club_membership_request: event?.allow_club_membership_request ?? true,
    attendance_mode: event?.attendance_mode ?? "both",
    checkin_opens_at: toDatetimeLocal(event?.checkin_opens_at),
    tickets: event?.ticket_types?.length
      ? event.ticket_types.map((t) => ({
          id: t.id,
          name: t.name,
          capacity: t.capacity ?? null,
          price_cents: t.price_cents,
          is_active: t.is_active,
        }))
      : [{ name: "General", price_cents: 0, is_active: false, capacity: null }],
  };
}

export function detailsPayload(form: DetailsValues): Record<string, unknown> {
  return {
    title: form.title.trim(),
    summary: form.summary.trim() || null,
    description: form.description.trim() || null,
    location_type: form.location_type,
    online_url: isOnlineType(form.location_type) ? form.online_url.trim() || null : null,
    venue: form.venue.trim() || null,
    venue_lat: form.venue_lat ? Number(form.venue_lat) : null,
    venue_lng: form.venue_lng ? Number(form.venue_lng) : null,
    geofence_radius_m: form.geofence_radius_m ? Number(form.geofence_radius_m) : null,
    starts_at: form.starts_at || null,
    ends_at: form.ends_at || null,
    registration_opens_at: form.registration_opens_at || null,
    registration_closes_at: form.registration_closes_at || null,
    registration_mode: form.registration_mode,
    capacity: form.capacity ? Number(form.capacity) : null,
    waitlist_enabled: form.waitlist_enabled,
    allow_club_membership_request: form.allow_club_membership_request,
    attendance_mode: form.attendance_mode,
    checkin_opens_at: form.checkin_opens_at || null,
    ticket_types: form.tickets.map((ticket) => ({
      id: ticket.id,
      name: (ticket.name ?? "").trim(),
      capacity: ticket.capacity ?? null,
      price_cents: ticket.price_cents ?? 0,
      is_active: ticket.is_active === true,
    })),
    status: "draft",
  };
}

export function validateDetails(form: DetailsValues): string | null {
  if (!form.title.trim()) return "Give the event a title.";
  if (!form.starts_at || !form.ends_at) return "Set both start and end time.";
  if (form.location_type !== "online" && !form.venue.trim()) return "Add a venue so people know where to go.";
  if (isOnlineType(form.location_type) && form.online_url.trim() && !looksLikeUrl(form.online_url)) {
    return "The meeting link should be a full https:// link.";
  }
  if (!form.tickets.some((t) => (t.name ?? "").trim())) {
    return "Keep at least one ticket type.";
  }
  if (form.registration_mode === "fcfs" && !form.capacity) return "First-come events need a capacity.";
  return null;
}

export function SetupDetailsStep({
  initial,
  onChange,
}: {
  initial: DetailsValues;
  onChange: (next: DetailsValues) => void;
}) {
  const form = initial;
  const fcfs = form.registration_mode === "fcfs";

  function set(patch: Partial<DetailsValues>) {
    onChange({ ...form, ...patch });
  }

  function patchTicket(index: number, patch: Partial<TicketType>) {
    set({ tickets: form.tickets.map((row, i) => (i === index ? { ...row, ...patch } : row)) });
  }

  function addTicket() {
    set({ tickets: [...form.tickets, { name: "", price_cents: 0, is_active: false, capacity: null }] });
  }

  function removeTicket(index: number) {
    if (form.tickets.length <= 1) return;
    set({ tickets: form.tickets.filter((_, i) => i !== index) });
  }

  return (
    <div className="grid gap-4">
      <Panel title="What is it" subtitle="Name, copy, and schedule for the public page">
        <div className="grid gap-4">
          <div className="grid gap-3">
            <Field label="Title" required>
              <Input required value={form.title} onChange={(e) => set({ title: e.target.value })} placeholder="Campus Hackathon 2026" />
            </Field>
            <Field label="Short summary" required={false} hint="One line on the public page and emails.">
              <Input value={form.summary} onChange={(e) => set({ summary: e.target.value })} maxLength={280} />
            </Field>
            <Field label="Description" required={false}>
              <Textarea
                value={form.description}
                onChange={(e) => set({ description: e.target.value })}
                placeholder="What happens, who it’s for, what to bring."
              />
            </Field>
          </div>
          <div className="border-t border-line pt-4">
            <p className="text-[13px] font-bold text-ink">When</p>
            <p className="mt-0.5 text-[13px] text-muted">Start and end on the public page</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Starts" required>
                <Input type="datetime-local" value={form.starts_at} onChange={(e) => set({ starts_at: e.target.value })} />
              </Field>
              <Field label="Ends" required>
                <Input type="datetime-local" value={form.ends_at} onChange={(e) => set({ ends_at: e.target.value })} />
              </Field>
            </div>
          </div>
        </div>
      </Panel>

      <Panel
        title="Where"
        subtitle="In person, online, or both. For a venue: search a place, paste a Google Maps link, or enter coordinates."
      >
        <EventLocationFields value={form} onChange={set}>
          <VenueMapPicker
            venue={form.venue}
            lat={form.venue_lat}
            lng={form.venue_lng}
            radius={form.geofence_radius_m}
            onChange={set}
          />
        </EventLocationFields>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="How people get in" subtitle="Choose the registration flow and window">
          <ChoiceCards
            value={form.registration_mode}
            onChange={(id) => set({ registration_mode: id, capacity: id === "fcfs" && !form.capacity ? "100" : form.capacity })}
            options={REG_MODES}
          />
          <div className="mt-4 grid gap-3">
            <Field
              label="Event capacity"
              required={fcfs}
              hint={fcfs ? "Required for first-come registration" : "Leave blank for unlimited across all tickets"}
            >
              <Input
                type="number"
                min={1}
                placeholder="Unlimited"
                value={form.capacity}
                onChange={(e) => set({ capacity: e.target.value })}
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Registration opens" required={false} hint="Blank = as soon as you publish">
                <Input
                  type="datetime-local"
                  value={form.registration_opens_at}
                  onChange={(e) => set({ registration_opens_at: e.target.value })}
                />
              </Field>
              <Field label="Registration closes" required={false} hint="Blank = until the event starts">
                <Input
                  type="datetime-local"
                  value={form.registration_closes_at}
                  onChange={(e) => set({ registration_closes_at: e.target.value })}
                />
              </Field>
            </div>
          </div>
        </Panel>

        <div className="grid gap-4">
          <Panel title="Check-in" subtitle={form.location_type === "online" ? "Online attendance" : "How attendance is taken at the door"}>
            {form.location_type === "online" ? (
              <p className="text-[13px] leading-relaxed text-muted">
                Attendance is marked automatically when someone presses <strong className="text-ink">Join</strong> on their ticket.
                No door staff or QR scanning needed.
              </p>
            ) : (
              <>
                <ChoiceCards
                  value={form.attendance_mode}
                  onChange={(id) => set({ attendance_mode: id })}
                  options={ATTENDANCE_MODES}
                />
                {form.location_type === "hybrid" ? (
                  <p className="mt-3 text-[12px] text-muted">Online attendees are marked present when they press Join.</p>
                ) : null}
              </>
            )}
            <div className={cn("mt-4", form.location_type === "online" && "hidden")}>
              <Field label="Check-in opens" required={false} hint="Leave blank to open with the event start">
                <Input
                  type="datetime-local"
                  value={form.checkin_opens_at}
                  onChange={(e) => set({ checkin_opens_at: e.target.value })}
                />
              </Field>
            </div>
          </Panel>

          <Panel title="When full" subtitle="Waitlist and club growth">
            <Toggle
              checked={form.waitlist_enabled}
              onChange={(v) => set({ waitlist_enabled: v })}
              label="Enable waitlist"
              required={false}
              hint="People can still request a spot after capacity is reached"
            />
            <div className="border-t border-line">
              <Toggle
                checked={form.allow_club_membership_request}
                onChange={(v) => set({ allow_club_membership_request: v })}
                label="Offer club membership"
                required={false}
                hint="Registrants can ask to join the club while signing up"
              />
            </div>
          </Panel>
        </div>
      </div>

      <Panel
        title="Tickets"
        subtitle="What people pick when they register. Price 0 is free. Keep at least one ticket on sale."
        count={form.tickets.length}
        action={
          <Button type="button" size="sm" variant="secondary" onClick={addTicket}>
            <IconPlus size={13} />
            Add ticket
          </Button>
        }
      >
        <div className="grid gap-3">
          {form.tickets.map((ticket, index) => {
            const active = ticket.is_active === true;
            const free = (ticket.price_cents ?? 0) === 0;
            const canRemove = form.tickets.length > 1;
            return (
              <article
                key={ticket.id ?? `new-${index}`}
                className={cn("rounded-xl border border-line p-4", !active && "bg-canvas/50")}
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <p className="text-[12px] font-bold text-ink">Ticket {index + 1}</p>
                    <Badge tone={active ? "success" : "muted"}>{active ? "On sale" : "Hidden"}</Badge>
                    {free ? <Badge tone="primary">Free</Badge> : null}
                  </div>
                  <button
                    type="button"
                    disabled={!canRemove}
                    onClick={() => removeTicket(index)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[12px] font-bold text-danger hover:bg-danger/10 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <IconClose size={14} />
                    Remove
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_8.5rem_8.5rem_auto]">
                  <Field label="Name" required>
                    <Input
                      value={ticket.name ?? ""}
                      placeholder="General, VIP, Early bird…"
                      onChange={(e) => patchTicket(index, { name: e.target.value })}
                    />
                  </Field>
                  <Field label="Price (₹)" required hint="0 = free">
                    <Input
                      type="number"
                      min={0}
                      value={((ticket.price_cents ?? 0) / 100).toString()}
                      onChange={(e) =>
                        patchTicket(index, { price_cents: Math.round(Number(e.target.value || 0) * 100) })
                      }
                    />
                  </Field>
                  <Field label="Capacity" required={false} hint="Blank = open">
                    <Input
                      type="number"
                      min={1}
                      placeholder="Open"
                      value={ticket.capacity?.toString() ?? ""}
                      onChange={(e) =>
                        patchTicket(index, { capacity: e.target.value ? Number(e.target.value) : null })
                      }
                    />
                  </Field>
                  <div>
                    <span className="field-label">
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        On sale
                        <FieldMark required={false} />
                      </span>
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={active}
                      onClick={() => patchTicket(index, { is_active: !active })}
                      className={cn(
                        "relative mt-1 flex h-8 w-14 items-center rounded-full transition",
                        active ? "bg-primary" : "bg-line",
                      )}
                    >
                      <span
                        className={cn(
                          "absolute top-1 h-6 w-6 rounded-full bg-white shadow-sm transition-[left]",
                          active ? "left-7" : "left-1",
                        )}
                      />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
          <button
            type="button"
            onClick={addTicket}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-dashed border-line text-[13px] font-semibold text-primary hover:border-primary/40 hover:bg-primary-soft/40"
          >
            <IconPlus size={14} />
            Add another ticket
          </button>
        </div>
      </Panel>
    </div>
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
  required,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  hint?: string;
  required?: boolean;
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex w-full items-center gap-3 py-2 text-left">
      <span className="min-w-0 flex-1">
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <span className="text-[13px] font-semibold text-ink">{label}</span>
          {required != null ? <FieldMark required={required} /> : null}
        </span>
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
