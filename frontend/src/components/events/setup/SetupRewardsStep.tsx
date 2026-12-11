"use client";

import { useEffect, useState } from "react";
import { eventApi, firstError, templateApi, type EventItem, type EventPrize, type Template } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { Badge, Button, Field, FieldMark, Input, Panel, Select, Toast } from "@/components/ui";
import { CertificateDocument } from "@/components/certificates/CertificateDocument";
import { ScaledDocPreview, PREVIEW_PAGES } from "@/components/templates/ScaledDocPreview";
import { cn } from "@/lib/cn";
import { applyMergeTags, sampleVars } from "@/lib/templates";
import { SetupChoiceCards, SetupEmpty, SetupRemove } from "@/components/events/setup/setup-ui";
import { sitePaths } from "@/lib/site";

const RANKED = [
  { name: "Winner", rank: 1, prize_label: "1st prize" },
  { name: "Runner-up", rank: 2, prize_label: "2nd prize" },
  { name: "Second runner-up", rank: 3, prize_label: "3rd prize" },
];

const TEAM = [
  { name: "Winning team", rank: 1, prize_label: "Team trophy", scope: "team" as const },
  { name: "Runner-up team", rank: 2, prize_label: "Team prize", scope: "team" as const },
];

export function SetupRewardsStep({
  event,
  onChange,
}: {
  event: EventItem;
  onChange: (event: EventItem) => void;
}) {
  const { token, club } = useAuthStore();
  const [error, setError] = useState<string | null>(null);
  const [custom, setCustom] = useState({ name: "", prize_label: "", scope: "individual" });
  const [templates, setTemplates] = useState<Template[]>([]);
  const prizes = event.prizes ?? [];

  useEffect(() => {
    if (!token || !club) return;
    templateApi.list(token, club.id, "certificate").then((res) => setTemplates(res.data)).catch(() => undefined);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id]);

  async function addMany(rows: { name: string; rank?: number; prize_label?: string; scope?: string }[]) {
    if (!token || !club) return;
    setError(null);
    try {
      for (const row of rows) {
        await eventApi.savePrize(token, club.id, event.id, {
          name: row.name,
          rank: row.rank ?? null,
          prize_label: row.prize_label ?? null,
          scope: row.scope ?? "individual",
          max_winners: row.scope === "team" ? 1 : 1,
        });
      }
      const res = await eventApi.show(token, club.id, event.id);
      onChange(res.data);
    } catch (err) {
      setError(firstError(err));
    }
  }

  async function remove(prize: EventPrize) {
    if (!token || !club) return;
    await eventApi.destroyPrize(token, club.id, event.id, prize.id);
    onChange({ ...event, prizes: prizes.filter((item) => item.id !== prize.id) });
  }

  async function toggleCerts(enabled: boolean) {
    if (!token || !club) return;
    const res = await eventApi.update(token, club.id, event.id, {
      certificates_enabled: enabled,
      certificate_trigger: enabled ? event.certificate_trigger || "on_checkin" : event.certificate_trigger,
      certificate_template_id: enabled ? event.certificate_template_id || templates[0]?.id || null : event.certificate_template_id,
    });
    onChange(res.data);
  }

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {error ? (
        <div className="xl:col-span-2">
          <Toast message={error} tone="danger" />
        </div>
      ) : null}

      <div className="grid gap-4">
        <Panel title="Quick add" subtitle="Start from a common prize set">
          <SetupChoiceCards
            onChange={(id) => {
              if (id === "ranked") void addMany(RANKED);
              if (id === "team") void addMany(TEAM);
              if (id === "special") void addMany([{ name: "Special mention", prize_label: "Certificate + gift" }]);
            }}
            options={[
              { id: "ranked", label: "Ranked 1–3", hint: "Winner and runners-up" },
              { id: "team", label: "Team prizes", hint: "Winning and runner-up team" },
              { id: "special", label: "Special mention", hint: "Certificate + gift" },
            ]}
          />
        </Panel>

        <Panel title="Custom prize" subtitle="Anything that doesn’t fit the presets">
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_8.5rem_auto] sm:items-end">
            <Field label="Name" required>
              <Input value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} placeholder="Best design" />
            </Field>
            <Field label="What they get" required={false}>
              <Input
                value={custom.prize_label}
                onChange={(e) => setCustom({ ...custom, prize_label: e.target.value })}
                placeholder="₹5,000 + certificate"
              />
            </Field>
            <Field label="Awarded to" required={false}>
              <Select value={custom.scope} onChange={(e) => setCustom({ ...custom, scope: e.target.value })}>
                <option value="individual">Individual</option>
                <option value="team">Team</option>
              </Select>
            </Field>
            <Button
              type="button"
              size="sm"
              disabled={!custom.name.trim()}
              onClick={() => {
                void addMany([{ name: custom.name, prize_label: custom.prize_label, scope: custom.scope }]);
                setCustom({ name: "", prize_label: "", scope: "individual" });
              }}
            >
              Add
            </Button>
          </div>
        </Panel>
      </div>

      <div className="grid gap-4">
        <Panel title="Prize list" subtitle="Shown on the public page" count={prizes.length}>
          {prizes.length ? (
            <div className="grid gap-2">
              {prizes.map((prize) => (
                <div key={prize.id} className="flex items-start justify-between gap-3 rounded-xl border border-line px-3 py-2.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-[13px] font-bold text-ink">{prize.name}</p>
                      <Badge tone={prize.scope === "team" ? "primary" : "muted"}>{prize.scope === "team" ? "Team" : "Individual"}</Badge>
                      {prize.rank ? <Badge tone="muted">Rank {prize.rank}</Badge> : null}
                    </div>
                    {prize.prize_label ? <p className="mt-0.5 text-[12px] text-muted">{prize.prize_label}</p> : null}
                  </div>
                  <SetupRemove onClick={() => void remove(prize)} />
                </div>
              ))}
            </div>
          ) : (
            <SetupEmpty title="No prizes yet" body="Skip if this event has none, or add a ranked set." />
          )}
        </Panel>

        <Panel title="Certificates" subtitle="Participation certificates with the same layout as Templates">
          <div className="grid gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={event.certificates_enabled}
              onClick={() => void toggleCerts(!event.certificates_enabled)}
              className="flex w-full items-center gap-3 text-left"
            >
              <span className="min-w-0 flex-1">
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  <span className="text-[13px] font-semibold text-ink">Issue participation certificates</span>
                  <FieldMark required={false} />
                </span>
                <span className="mt-0.5 block text-xs text-muted">Can wait until check-in. Skip if you won’t issue them.</span>
              </span>
              <span
                className={cn(
                  "relative h-5 w-9 shrink-0 rounded-full transition",
                  event.certificates_enabled ? "bg-primary" : "bg-line",
                )}
              >
                <span
                  className={cn(
                    "absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-[left]",
                    event.certificates_enabled ? "left-[1.125rem]" : "left-0.5",
                  )}
                />
              </span>
            </button>
            {event.certificates_enabled ? (
              <>
                <div className="grid gap-3 border-t border-line pt-3 sm:grid-cols-2">
                  <Field label="When" required={false}>
                    <Select
                      value={event.certificate_trigger ?? "on_checkin"}
                      onChange={(e) => {
                        if (!token || !club) return;
                        void eventApi
                          .update(token, club.id, event.id, { certificate_trigger: e.target.value })
                          .then((res) => onChange(res.data));
                      }}
                    >
                      <option value="on_checkin">On check-in</option>
                      <option value="on_event_end">When the event ends</option>
                      <option value="manual">Manual</option>
                    </Select>
                  </Field>
                  {templates.length ? (
                    <Field label="Template" required={false}>
                      <Select
                        value={String(event.certificate_template_id ?? templates[0]?.id ?? "")}
                        onChange={(e) => {
                          if (!token || !club) return;
                          void eventApi
                            .update(token, club.id, event.id, { certificate_template_id: Number(e.target.value) })
                            .then((res) => onChange(res.data));
                        }}
                      >
                        {templates.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  ) : (
                    <p className="self-end text-[12px] text-muted">
                      <a href={sitePaths.templates} className="font-semibold text-primary hover:underline">
                        Create a certificate template
                      </a>{" "}
                      or use the seeded default.
                    </p>
                  )}
                </div>
                {(() => {
                  const selected =
                    templates.find((item) => item.id === event.certificate_template_id) ?? templates[0] ?? null;
                  const vars = {
                    ...sampleVars(club),
                    event_name: event.title || "Your event",
                    club_name: club?.name || "Your club",
                  } as Record<string, string>;
                  const sponsors = (event.sponsors ?? []).filter((s) => s.show_on_certificate);
                  return (
                    <div className="overflow-hidden rounded-xl border border-line bg-[#eef0f7] p-2">
                      <p className="mb-1.5 px-1 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">Preview</p>
                      <ScaledDocPreview
                        naturalWidth={PREVIEW_PAGES.certificate.width}
                        naturalHeight={PREVIEW_PAGES.certificate.height}
                        maxHeight={140}
                        frameClassName="tpl-preview-paper is-cert"
                      >
                        <CertificateDocument
                          club={club}
                          title={applyMergeTags(selected?.subject || "Certificate of Participation", vars)}
                          bodyHtml={selected ? applyMergeTags(selected.body_html, vars) : undefined}
                          participantName={vars.participant_name}
                          eventName={vars.event_name}
                          issuedAt={vars.starts_at || null}
                          serial="CERT-PREVIEW"
                          sponsors={sponsors}
                          showSponsors={sponsors.length > 0}
                          landscape
                        />
                      </ScaledDocPreview>
                    </div>
                  );
                })()}
              </>
            ) : null}
          </div>
        </Panel>
      </div>
    </div>
  );
}
