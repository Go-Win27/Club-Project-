"use client";

import { useEffect, useMemo, useState, type MutableRefObject } from "react";
import { campaignApi, firstError, templateApi, type Campaign, type ClubMember, type Template } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { Avatar, Field, Input, Panel, SearchInput, Skeleton, Textarea, Toast } from "@/components/ui";
import { IconCheck } from "@/components/icons";
import { cn } from "@/lib/cn";
import { SetupChoiceCards, SetupEmpty, SetupNotice } from "@/components/events/setup/setup-ui";

type Mode = "off" | "club_members" | "selected_members";

export function SetupAnnounceStep({
  eventId,
  members,
  persistRef,
}: {
  eventId: number;
  members: ClubMember[];
  persistRef: MutableRefObject<(() => Promise<void>) | null>;
}) {
  const { token, club, hasPermission } = useAuthStore();
  const [mode, setMode] = useState<Mode>("club_members");
  const [selected, setSelected] = useState<number[]>([]);
  const [extra, setExtra] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [loaded, setLoaded] = useState(false);

  const activeMembers = members.filter((m) => m.membership_status === "active");
  const filtered = activeMembers.filter((m) => {
    const hay = `${m.name} ${m.email}`.toLowerCase();
    return hay.includes(query.toLowerCase());
  });

  const extraEmails = useMemo(
    () =>
      extra
        .split(/[\s,;]+/)
        .map((item) => item.trim())
        .filter((item) => item.includes("@")),
    [extra],
  );

  const audienceHint =
    mode === "club_members"
      ? `${activeMembers.length} members${extraEmails.length ? ` · ${extraEmails.length} extra` : ""}`
      : mode === "selected_members"
        ? `${selected.length} selected${extraEmails.length ? ` · ${extraEmails.length} extra` : ""}`
        : "No email on launch";

  useEffect(() => {
    persistRef.current = async () => {
      if (!token || !club || !hasPermission("emails.send")) return;
      setError(null);
      if (mode === "off") {
        if (campaign) {
          await campaignApi.destroy(token, club.id, campaign.id);
          setCampaign(null);
        }
        return;
      }
      if (!subject.trim() || !body.trim()) {
        throw new Error("Add a subject and message, or skip emailing.");
      }
      const res = await campaignApi.create(token, club.id, {
        event_id: eventId,
        subject,
        body_html: body,
        audience: mode,
        recipient_user_ids: mode === "selected_members" ? selected : [],
        recipients: extraEmails,
        send_on_publish: true,
        send: false,
      });
      setCampaign(res.data);
    };
    return () => {
      persistRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, hasPermission, mode, campaign, subject, body, selected, extraEmails, eventId, persistRef]);

  useEffect(() => {
    if (!token || !club) return;
    let cancelled = false;
    (async () => {
      try {
        const [campaignsRes, templatesRes] = await Promise.all([
          campaignApi.list(token, club.id, eventId),
          templateApi.list(token, club.id, "email").catch(() => ({ data: [] as Template[] })),
        ]);
        if (cancelled) return;
        const draft = campaignsRes.data.find((item) => item.send_on_publish && item.status === "draft") ?? null;
        const announcement = templatesRes.data.find((item) => item.name === "Event announcement");
        setCampaign(draft);
        if (draft) {
          setSubject(draft.subject);
          setBody(draft.body_html);
          if (draft.audience === "club_members") setMode("club_members");
          else if (draft.audience === "selected_members") setMode("selected_members");
          else setMode("off");
          const ids = (draft.recipients ?? [])
            .map((row) => (typeof row === "object" && row && "user_id" in row ? Number((row as { user_id?: number }).user_id) : 0))
            .filter(Boolean);
          setSelected(ids);
        } else if (announcement) {
          setSubject(announcement.subject ?? "");
          setBody(announcement.body_html);
        }
      } catch (err) {
        if (!cancelled) setError(firstError(err));
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, eventId]);

  if (!hasPermission("emails.send")) {
    return (
      <Panel title="Announcement email" subtitle="This club role cannot send email">
        <SetupNotice tone="muted">You don’t have permission to send announcement emails. Skip this step and share the link yourself.</SetupNotice>
      </Panel>
    );
  }

  if (!loaded) {
    return (
      <div className="grid gap-4 xl:grid-cols-2">
        <Skeleton className="h-56" />
        <Skeleton className="h-56" />
      </div>
    );
  }

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {error ? (
        <div className="xl:col-span-2">
          <Toast message={error} tone="danger" />
        </div>
      ) : null}
      <Panel title="Audience" subtitle="Sent when you launch — not before">
        <SetupChoiceCards
          value={mode}
          onChange={(id) => setMode(id as Mode)}
          options={[
            { id: "club_members", label: "All members", hint: `${activeMembers.length} active` },
            { id: "selected_members", label: "A shortlist", hint: selected.length ? `${selected.length} picked` : "Pick people" },
            { id: "off", label: "Don’t email", hint: "Share the link yourself" },
          ]}
        />
        {mode === "selected_members" ? (
          <div className="mt-3">
            <SearchInput placeholder="Search members" value={query} onChange={(e) => setQuery(e.target.value)} />
            <div className="mt-2 max-h-52 space-y-0.5 overflow-y-auto">
              {filtered.length ? (
                filtered.map((member) => {
                  const on = selected.includes(member.user_id);
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() =>
                        setSelected((prev) => (on ? prev.filter((id) => id !== member.user_id) : [...prev, member.user_id]))
                      }
                      className={cn("flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left", on && "bg-primary-soft")}
                    >
                      <Avatar name={member.name} src={member.avatar_url} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold text-ink">{member.name}</span>
                        <span className="block truncate text-[11px] text-muted">{member.email}</span>
                      </span>
                      {on ? <IconCheck size={14} className="shrink-0 text-primary" /> : null}
                    </button>
                  );
                })
              ) : (
                <SetupEmpty
                  title={query ? "No matches" : "No active members"}
                  body={query ? "Try a different name or email." : "Add club members first, or use extra emails."}
                />
              )}
            </div>
          </div>
        ) : null}
        {mode !== "off" ? (
          <div className="mt-3">
            <Field label="Extra emails" required={false} hint="Faculty, partners, or a pasted list.">
              <Textarea
                value={extra}
                onChange={(e) => setExtra(e.target.value)}
                placeholder="dean@college.edu"
                className="min-h-20"
              />
            </Field>
          </div>
        ) : null}
      </Panel>
      {mode !== "off" ? (
        <Panel title="Message" subtitle={audienceHint}>
          <div className="grid gap-3">
            <Field label="Subject" required>
              <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="You’re invited" />
            </Field>
            <Field label="Message" required>
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="min-h-36"
                placeholder="What, when, and why they should come."
              />
            </Field>
          </div>
        </Panel>
      ) : (
        <Panel title="No announcement" subtitle="Share the public link after launch">
          <SetupEmpty
            title="You’ll share it yourself"
            body="Skip this if you’ll post in WhatsApp, Instagram, or a college group instead."
          />
        </Panel>
      )}
    </div>
  );
}
