"use client";

import { useEffect, useMemo, useState } from "react";
import { certificateApi, type IssuedCertificate } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { Button, EmptyState, PageHeader, Panel, SearchInput, Select, Skeleton, StatCard } from "@/components/ui";
import { IssuedCertificateList } from "@/components/certificates/IssuedCertificateCard";
import { IconCertificates, IconTemplates } from "@/components/icons";
import { eventPath } from "@/lib/event-nav";
import { sitePaths } from "@/lib/site";

function matchesQuery(row: IssuedCertificate, query: string) {
  if (!query) return true;
  const haystack = [row.participant_name, row.event_name, row.serial, row.club_name]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(query);
}

export default function CertificatesPage() {
  const { token, club } = useAuthStore();
  const [rows, setRows] = useState<IssuedCertificate[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [eventFilter, setEventFilter] = useState("all");

  useEffect(() => {
    if (!token || !club) return;
    let cancelled = false;
    certificateApi
      .list(token, club.id)
      .then((res) => {
        if (!cancelled) setRows(res.data);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id]);

  const events = useMemo(() => {
    const seen = new Map<string, { id?: number | null; name: string; count: number }>();
    for (const row of rows) {
      const name = row.event_name?.trim() || "Untitled event";
      const current = seen.get(name);
      if (current) {
        current.count += 1;
        if (!current.id && row.event_id) current.id = row.event_id;
      } else {
        seen.set(name, { id: row.event_id, name, count: 1 });
      }
    }
    return [...seen.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (eventFilter !== "all" && (row.event_name?.trim() || "Untitled event") !== eventFilter) return false;
      return matchesQuery(row, q);
    });
  }, [rows, query, eventFilter]);

  const groups = useMemo(() => {
    const byEvent = new Map<string, IssuedCertificate[]>();
    for (const row of filtered) {
      const name = row.event_name?.trim() || "Untitled event";
      const list = byEvent.get(name);
      if (list) list.push(row);
      else byEvent.set(name, [row]);
    }
    return [...byEvent.entries()].map(([name, certificates]) => ({
      name,
      eventId: certificates.find((item) => item.event_id)?.event_id ?? null,
      certificates,
    }));
  }, [filtered]);

  const withPdf = rows.filter((row) => row.pdf_url).length;

  return (
    <>
      <PageHeader
        title="Certificates"
        subtitle="Issued certificates use your Templates design. Recipients can download the PDF or share the verify page."
        actions={
          <Button href={sitePaths.templates} variant="secondary" size="sm">
            <IconTemplates size={14} />
            Templates
          </Button>
        }
      />
      <main className="animate-rise page-main page-stack">
        {loading && rows.length === 0 ? (
          <div className="page-stack">
            <div className="grid gap-3 sm:grid-cols-3">
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} className="h-[6.75rem]" />
              ))}
            </div>
            <Skeleton className="h-12 rounded-xl" />
            <Skeleton className="h-48" />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<IconCertificates size={18} />}
            title="No certificates yet"
            body="Issue them from an event after check-in, or turn on automatic sending in event setup."
            action="Open events"
            href={sitePaths.events}
          />
        ) : (
          <>
            <section className="grid gap-3 sm:grid-cols-3">
              <StatCard label="Issued" value={rows.length} caption="Latest certificates for this club" />
              <StatCard
                label="Events"
                value={events.length}
                caption={events[0] ? `Most from ${events[0].name}` : "Across your events"}
              />
              <StatCard
                label="PDFs ready"
                value={withPdf}
                caption={withPdf === rows.length ? "Every certificate has a file" : `${rows.length - withPdf} still generating`}
              />
            </section>

            <div className="cu-toolbar">
              <SearchInput
                className="cu-search w-full sm:flex-1"
                placeholder="Search name, event, or serial"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {events.length > 1 ? (
                <Select
                  className="w-full sm:w-56 sm:shrink-0"
                  value={eventFilter}
                  onChange={(e) => setEventFilter(e.target.value)}
                  aria-label="Filter by event"
                >
                  <option value="all">All events</option>
                  {events.map((event) => (
                    <option key={event.name} value={event.name}>
                      {event.name} ({event.count})
                    </option>
                  ))}
                </Select>
              ) : null}
            </div>

            {filtered.length === 0 ? (
              <EmptyState
                icon={<IconCertificates size={18} />}
                title="No matching certificates"
                body="Try another name, serial, or event."
                action="Clear search"
                onAction={() => {
                  setQuery("");
                  setEventFilter("all");
                }}
              />
            ) : groups.length === 1 ? (
              <IssuedCertificateList certificates={groups[0].certificates} showEvent={eventFilter === "all"} />
            ) : (
              <div className="grid gap-4">
                {groups.map((group) => (
                  <Panel
                    key={group.name}
                    title={group.name}
                    count={group.certificates.length}
                    bodyClassName="p-0"
                    action={
                      group.eventId ? (
                        <Button href={eventPath(group.eventId, "/certificates")} variant="ghost" size="sm">
                          Open event
                        </Button>
                      ) : null
                    }
                  >
                    <IssuedCertificateList certificates={group.certificates} showEvent={false} framed={false} />
                  </Panel>
                ))}
              </div>
            )}

            {rows.length >= 100 ? (
              <p className="text-center text-[13px] text-muted">Showing the 100 most recent certificates.</p>
            ) : null}
          </>
        )}
      </main>
    </>
  );
}
