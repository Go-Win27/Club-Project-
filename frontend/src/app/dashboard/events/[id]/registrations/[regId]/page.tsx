"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { eventApi, firstError, qrImage, type Registration } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { useEventWorkspace } from "@/components/events/EventWorkspace";
import { eventPath } from "@/lib/event-nav";
import { formatDateTime, copyText } from "@/lib/format";
import { toAppPath, toAppUrl } from "@/lib/site";
import { cn } from "@/lib/cn";
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  Skeleton,
  Toast,
  statusTone,
} from "@/components/ui";
import {
  IconCertificates,
  IconCheck,
  IconChevron,
  IconClose,
  IconCopy,
  IconExternal,
  IconLetters,
  IconTickets,
} from "@/components/icons";
import {
  buildRegistrationsPdfContext,
  downloadRegistrationDetailPdf,
  registrationAnswerEntries,
} from "@/lib/registrations-pdf";

export default function RegistrationDetailPage() {
  const { id, regId } = useParams<{ id: string; regId: string }>();
  const router = useRouter();
  const { token, club } = useAuthStore();
  const { event, reload } = useEventWorkspace();
  const [reg, setReg] = useState<Registration | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);

  const listHref = eventPath(id, "/registrations");

  const load = useCallback(async () => {
    if (!token || !club) return;
    try {
      const res = await eventApi.registration(token, club.id, Number(id), Number(regId));
      setReg(res.data);
    } catch (err) {
      const msg = firstError(err);
      if (msg) setError(msg);
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, id, regId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(null), 2800);
    return () => window.clearTimeout(timer);
  }, [message]);

  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(null), 5000);
    return () => window.clearTimeout(timer);
  }, [error]);

  async function act(action: "approve" | "reject" | "cancel") {
    if (!token || !club || !reg || busy) return;
    setBusy(true);
    try {
      let next: Registration;
      if (action === "approve") {
        next = (await eventApi.approve(token, club.id, Number(id), reg.id)).data;
      } else if (action === "reject") {
        next = (await eventApi.reject(token, club.id, Number(id), reg.id)).data;
      } else {
        next = (await eventApi.cancelRegistration(token, club.id, Number(id), reg.id)).data;
      }
      setReg(next);
      setMessage(
        action === "approve"
          ? `${reg.name} approved.`
          : action === "reject"
            ? `${reg.name} declined.`
            : `${reg.name} cancelled.`,
      );
      void reload();
    } catch (err) {
      setError(firstError(err));
    } finally {
      setBusy(false);
    }
  }

  async function issueCertificate() {
    if (!token || !club || !reg || busy) return;
    setBusy(true);
    try {
      await eventApi.issueCertificate(token, club.id, Number(id), reg.id);
      const res = await eventApi.registration(token, club.id, Number(id), reg.id);
      setReg(res.data);
      setMessage(`Certificate issued for ${reg.name}.`);
    } catch (err) {
      setError(firstError(err));
    } finally {
      setBusy(false);
    }
  }

  async function exportPdf() {
    if (!reg || !club || exporting) return;
    setExporting(true);
    try {
      const ctx = await buildRegistrationsPdfContext({
        club,
        eventTitle: event?.title || reg.event?.title || `Event #${id}`,
        formFields: event?.form_fields,
      });
      await downloadRegistrationDetailPdf(reg, ctx);
      setMessage("Registration PDF downloaded.");
    } catch (err) {
      setError(firstError(err) || "Could not generate PDF.");
    } finally {
      setExporting(false);
    }
  }

  async function copyValue(value: string, label: string) {
    const ok = await copyText(value);
    setMessage(ok ? `${label} copied.` : "Could not copy.");
  }

  if (loading) {
    return (
      <main className="animate-rise page-main page-stack">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-36" />
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      </main>
    );
  }

  if (!reg) {
    return (
      <main className="animate-rise page-main page-stack">
        <Toast message={error} tone="danger" />
        <EmptyState
          icon={<IconTickets size={18} />}
          title="Registration not found"
          body="It may have been removed, or you no longer have access."
          action="Back to registrations"
          href={listHref}
        />
      </main>
    );
  }

  const answerEntries = registrationAnswerEntries(reg, event?.form_fields);
  const eventClosed = event?.status === "cancelled" || event?.status === "completed";
  const regClosed = reg.status === "cancelled" || reg.status === "rejected";
  const canDecide =
    !eventClosed && (reg.status === "pending" || reg.status === "waitlisted");
  const canCancel = !eventClosed && reg.status === "confirmed";
  const hasActions = canDecide || canCancel;

  return (
    <main className="animate-rise page-main page-stack pb-28 lg:pb-8">
      <Toast message={error} tone="danger" />
      <Toast message={message} />

      {event?.status === "cancelled" ? (
        <div className="rounded-xl border border-danger/20 bg-red-50 px-4 py-3 text-[13px] font-medium text-danger">
          This event is cancelled. Registration decisions and check-in are closed.
        </div>
      ) : reg.status === "cancelled" ? (
        <div className="rounded-xl border border-danger/20 bg-red-50 px-4 py-3 text-[13px] font-medium text-danger">
          This registration is cancelled. Approve and decline are not available.
        </div>
      ) : reg.status === "rejected" ? (
        <div className="rounded-xl border border-danger/20 bg-red-50 px-4 py-3 text-[13px] font-medium text-danger">
          This registration was declined.
        </div>
      ) : null}

      <section className="surface-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/70 px-4 py-3 sm:px-5">
          <Link
            href={listHref}
            aria-label="Back to all registrations"
            className="group inline-flex h-9 items-center gap-2 rounded-full border border-line bg-white pl-1.5 pr-3.5 text-[13px] font-semibold text-ink shadow-[var(--shadow-sm)] transition hover:border-primary/25 hover:bg-primary-soft hover:text-primary"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-canvas text-muted transition group-hover:bg-white group-hover:text-primary">
              <IconChevron size={14} className="rotate-90" />
            </span>
            All registrations
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <PillButton
              tone="soft"
              disabled={exporting}
              onClick={() => void exportPdf()}
              icon={<IconLetters size={14} />}
              className="hidden sm:inline-flex"
            >
              {exporting ? "Building PDF…" : "Export PDF"}
            </PillButton>
            {canDecide ? (
              <>
                <PillButton tone="danger" disabled={busy} onClick={() => void act("reject")} icon={<IconClose size={14} />}>
                  Decline
                </PillButton>
                <PillButton tone="primary" disabled={busy} onClick={() => void act("approve")} icon={<IconCheck size={14} />}>
                  Approve
                </PillButton>
              </>
            ) : null}
            {canCancel ? (
              <>
                <PillButton
                  tone="soft"
                  disabled={busy}
                  onClick={() => void issueCertificate()}
                  icon={<IconCertificates size={14} />}
                  className="hidden sm:inline-flex"
                >
                  Issue certificate
                </PillButton>
                <PillButton tone="danger" disabled={busy} onClick={() => void act("cancel")} icon={<IconClose size={14} />}>
                  Cancel
                </PillButton>
              </>
            ) : null}
          </div>
        </div>

        <div className="bg-gradient-to-br from-primary-soft/70 via-white to-canvas px-5 py-6 sm:px-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex min-w-0 items-start gap-4">
              <Avatar name={reg.name} size="xl" className="h-16 w-16 text-lg sm:h-[4.5rem] sm:w-[4.5rem] sm:text-xl" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={statusTone(reg.status)}>{reg.status.replaceAll("_", " ")}</Badge>
                  {reg.checked_in_at ? <Badge tone="success">Checked in</Badge> : null}
                  {reg.requested_club_membership ? (
                    <Badge tone="primary">Membership requested</Badge>
                  ) : null}
                </div>
                <h2 className="mt-2 truncate text-2xl font-extrabold tracking-tight text-ink">
                  {reg.name}
                </h2>
                <p className="mt-1 truncate text-[14px] text-muted">{reg.email}</p>
                {(reg.phone || reg.college) && (
                  <p className="mt-1 truncate text-[13px] text-muted">
                    {[reg.phone, reg.college].filter(Boolean).join(" · ")}
                  </p>
                )}
              </div>
            </div>

            <div className="grid shrink-0 grid-cols-2 gap-2.5 sm:min-w-[15rem]">
              <MetaChip
                label="Ticket"
                value={reg.ticket_code || "—"}
                mono
                onCopy={
                  reg.ticket_code
                    ? () => void copyValue(reg.ticket_code!, "Ticket code")
                    : undefined
                }
              />
              <MetaChip
                label="Type"
                value={reg.ticket_type?.name || "General"}
              />
              <MetaChip
                label="Registered"
                value={reg.created_at ? formatDateTime(reg.created_at) : "—"}
              />
              <MetaChip
                label="Check-in"
                value={reg.checked_in_at ? formatDateTime(reg.checked_in_at) : "Not yet"}
                accent={!!reg.checked_in_at}
              />
            </div>
          </div>
        </div>
      </section>

      {canDecide ? (
        <section className="surface-panel overflow-hidden border-amber-500/20 bg-amber-500/[0.05]">
          <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-amber-800">Needs decision</p>
              <p className="mt-1 text-sm text-muted">
                Approve to confirm their ticket, or decline this registration.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button disabled={busy} onClick={() => void act("approve")}>
                <IconCheck size={15} />
                Approve
              </Button>
              <Button variant="danger" disabled={busy} onClick={() => void act("reject")}>
                <IconClose size={15} />
                Decline
              </Button>
            </div>
          </div>
        </section>
      ) : regClosed || eventClosed ? (
        <section className="surface-panel overflow-hidden border-danger/15 bg-red-50/70">
          <div className="px-5 py-4">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-danger">Closed</p>
            <p className="mt-1 text-sm text-muted">
              {event?.status === "cancelled"
                ? "The event was cancelled, so this registration cannot be approved or checked in."
                : reg.status === "rejected"
                  ? "This registration was declined and is closed."
                  : "This registration is cancelled and no longer needs a decision."}
            </p>
          </div>
        </section>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
        <div className="grid gap-4">
          <DetailSection title="Participant">
            <DetailRow label="Full name" value={reg.name} />
            <DetailRow label="Email" value={reg.email} />
            <DetailRow label="Phone" value={reg.phone || "—"} />
            <DetailRow label="College" value={reg.college || "—"} />
          </DetailSection>

          <DetailSection title="Registration">
            <DetailRow label="Status" value={reg.status.replaceAll("_", " ")} />
            <DetailRow
              label="Payment"
              value={(reg.payment_status || "—").replaceAll("_", " ")}
            />
            <DetailRow label="Ticket code" value={reg.ticket_code || "No ticket"} mono />
            <DetailRow label="Ticket type" value={reg.ticket_type?.name || "—"} />
            <DetailRow
              label="Check-in"
              value={reg.checked_in_at ? formatDateTime(reg.checked_in_at) : "Not checked in"}
            />
            <DetailRow
              label="Registered"
              value={reg.created_at ? formatDateTime(reg.created_at) : "—"}
            />
            <DetailRow
              label="Club membership"
              value={reg.requested_club_membership ? "Requested to join" : "Not requested"}
            />
            {reg.ticket_url ? (
              <DetailRow
                label="Ticket link"
                value={toAppUrl(reg.ticket_url)}
                href={toAppPath(reg.ticket_url)}
              />
            ) : null}
            {reg.claim_url ? (
              <DetailRow
                label="Claim link"
                value={toAppUrl(reg.claim_url)}
                href={toAppPath(reg.claim_url)}
              />
            ) : null}
          </DetailSection>

          {answerEntries.length > 0 ? (
            <DetailSection title="Form answers">
              {answerEntries.map((row) => (
                <DetailRow key={`${row.label}-${row.value}`} label={row.label} value={row.value} />
              ))}
            </DetailSection>
          ) : null}

          {reg.certificate ? (
            <DetailSection title="Certificate">
              <DetailRow label="Serial" value={reg.certificate.serial} mono />
              <DetailRow label="Verify code" value={reg.certificate.verify_code} mono />
              {reg.certificate.issued_at ? (
                <DetailRow label="Issued" value={formatDateTime(reg.certificate.issued_at)} />
              ) : null}
              {reg.certificate.pdf_url ? (
                <DetailRow label="Certificate PDF" value="Download" href={reg.certificate.pdf_url} />
              ) : null}
            </DetailSection>
          ) : null}
        </div>

        <aside className="grid gap-4 lg:sticky lg:top-4">
          {hasActions ? (
            <div className="surface-panel p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">Decision</p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
                {canDecide
                  ? "Approve to confirm their ticket, or decline this registration."
                  : "This guest is confirmed. You can cancel if they should not attend."}
              </p>
              <div className="mt-4 grid gap-2.5">
                {canDecide ? (
                  <>
                    <Button disabled={busy} onClick={() => void act("approve")} className="w-full">
                      <IconCheck size={15} />
                      Approve
                    </Button>
                    <Button
                      variant="danger"
                      disabled={busy}
                      onClick={() => void act("reject")}
                      className="w-full"
                    >
                      <IconClose size={15} />
                      Decline
                    </Button>
                  </>
                ) : null}
                {canCancel ? (
                  <>
                    <Button
                      variant="secondary"
                      disabled={busy}
                      onClick={() => void issueCertificate()}
                      className="w-full"
                    >
                      <IconCertificates size={15} />
                      Issue certificate
                    </Button>
                    <Button
                      variant="danger"
                      disabled={busy}
                      onClick={() => void act("cancel")}
                      className="w-full"
                    >
                      <IconClose size={15} />
                      Cancel registration
                    </Button>
                  </>
                ) : null}
              </div>
            </div>
          ) : regClosed || eventClosed ? (
            <div className="surface-panel border-danger/15 bg-red-50/50 p-5">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-danger">Status</p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
                {event?.status === "cancelled"
                  ? "Event cancelled — no approve, decline, or check-in."
                  : reg.status === "rejected"
                    ? "Declined — this registration is closed."
                    : "Cancelled — this registration is closed."}
              </p>
            </div>
          ) : null}

          <div className="surface-panel p-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">Ticket QR</p>
            {reg.qr_payload ? (
              <div className="mt-4 flex flex-col items-center">
                <div className="rounded-[1.25rem] border border-line bg-white p-3.5 shadow-[var(--shadow-sm)]">
                  <img
                    src={qrImage(reg.qr_payload, 200)}
                    alt={`QR for ${reg.name}`}
                    className="h-[200px] w-[200px]"
                  />
                </div>
                {reg.ticket_code ? (
                  <button
                    type="button"
                    onClick={() => void copyValue(reg.ticket_code!, "Ticket code")}
                    className="mt-3.5 inline-flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-1.5 font-mono text-[12px] font-semibold tracking-wider text-ink shadow-[var(--shadow-sm)] transition hover:border-primary/25 hover:bg-primary-soft hover:text-primary"
                  >
                    {reg.ticket_code}
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-canvas text-muted">
                      <IconCopy size={12} />
                    </span>
                  </button>
                ) : null}
                {reg.checked_in_at ? (
                  <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[12px] font-semibold text-emerald-700">
                    <IconCheck size={13} />
                    Checked in {formatDateTime(reg.checked_in_at)}
                  </p>
                ) : (
                  <p className="mt-3 text-[12px] text-muted">Not checked in yet</p>
                )}
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted">No QR available for this registration.</p>
            )}
          </div>

          <div className="surface-panel p-5">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">Quick links</p>
            <div className="mt-4 flex flex-wrap justify-center gap-5">
              {reg.ticket_url ? (
                <CircleLink
                  href={toAppPath(reg.ticket_url)}
                  label="Ticket"
                  icon={<IconTickets size={18} />}
                />
              ) : null}
              {reg.certificate?.pdf_url ? (
                <CircleLink
                  href={reg.certificate.pdf_url}
                  label="Certificate"
                  icon={<IconCertificates size={18} />}
                  tone="soft"
                />
              ) : null}
              <CircleAction
                label="Export"
                icon={<IconLetters size={18} />}
                disabled={exporting}
                onClick={() => void exportPdf()}
              />
            </div>
          </div>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom,0px))] z-30 border-t border-line bg-white/95 px-4 py-3 backdrop-blur md:bottom-0 md:pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] lg:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-center gap-3">
          <CircleAction
            label={exporting ? "PDF…" : "PDF"}
            icon={<IconLetters size={17} />}
            disabled={exporting}
            onClick={() => void exportPdf()}
            size="md"
          />
          {canDecide ? (
            <>
              <CircleAction
                label="Decline"
                icon={<IconClose size={17} />}
                tone="danger"
                disabled={busy}
                onClick={() => void act("reject")}
                size="md"
              />
              <CircleAction
                label="Approve"
                icon={<IconCheck size={17} />}
                tone="primary"
                disabled={busy}
                onClick={() => void act("approve")}
                size="md"
              />
            </>
          ) : null}
          {canCancel ? (
            <>
              <CircleAction
                label="Cert"
                icon={<IconCertificates size={17} />}
                tone="soft"
                disabled={busy}
                onClick={() => void issueCertificate()}
                size="md"
              />
              <CircleAction
                label="Cancel"
                icon={<IconClose size={17} />}
                tone="danger"
                disabled={busy}
                onClick={() => void act("cancel")}
                size="md"
              />
            </>
          ) : null}
          {!hasActions ? (
            <CircleAction
              label="Back"
              icon={<IconChevron size={17} className="rotate-90" />}
              onClick={() => router.push(listHref)}
              size="md"
            />
          ) : null}
        </div>
      </div>
    </main>
  );
}

function MetaChip({
  label,
  value,
  mono,
  accent,
  onCopy,
}: {
  label: string;
  value: string;
  mono?: boolean;
  accent?: boolean;
  onCopy?: () => void;
}) {
  const content = (
    <>
      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">{label}</p>
      <p
        className={cn(
          "mt-1 truncate text-[13px] font-semibold text-ink",
          mono && "font-mono tracking-wide",
          accent && "text-emerald-700",
        )}
      >
        {value}
      </p>
    </>
  );

  if (onCopy) {
    return (
      <button
        type="button"
        onClick={onCopy}
        className="rounded-2xl border border-line/80 bg-white/85 px-3 py-2.5 text-left shadow-[var(--shadow-sm)] transition hover:border-primary/25 hover:bg-white"
      >
        {content}
      </button>
    );
  }

  return (
    <div className="rounded-2xl border border-line/80 bg-white/85 px-3 py-2.5 shadow-[var(--shadow-sm)]">
      {content}
    </div>
  );
}

function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="surface-panel p-5">
      <h3 className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">{title}</h3>
      <div className="mt-4 grid gap-3">{children}</div>
    </section>
  );
}

function DetailRow({
  label,
  value,
  mono,
  href,
}: {
  label: string;
  value: string;
  mono?: boolean;
  href?: string;
}) {
  return (
    <div className="grid gap-0.5 border-b border-line/70 pb-3 last:border-b-0 last:pb-0 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-start sm:gap-4">
      <span className="text-[12px] font-semibold text-muted">{label}</span>
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noreferrer"
          className={cn(
            "break-all text-[14px] font-semibold text-primary underline-offset-2 hover:underline",
            mono && "font-mono text-[13px]",
          )}
        >
          {value}
        </a>
      ) : (
        <span
          className={cn(
            "break-words text-[14px] font-semibold text-ink",
            mono && "font-mono text-[13px] tracking-wide",
          )}
        >
          {value}
        </span>
      )}
    </div>
  );
}

type ActionTone = "neutral" | "soft" | "primary" | "danger";

function pillTone(tone: ActionTone) {
  switch (tone) {
    case "primary":
      return "border-transparent bg-primary text-white shadow-[0_1px_2px_rgba(42,55,138,0.22)] hover:bg-primary-hover";
    case "danger":
      return "border-red-200 bg-white text-danger hover:bg-red-50";
    case "soft":
      return "border-primary/25 bg-primary-soft text-primary hover:bg-primary hover:text-white";
    default:
      return "border-line bg-white text-ink hover:border-primary/20 hover:bg-primary-soft hover:text-primary";
  }
}

function circleTone(tone: ActionTone) {
  switch (tone) {
    case "primary":
      return "border-transparent bg-primary text-white shadow-[0_6px_16px_rgba(61,79,178,0.22)] hover:bg-primary-hover";
    case "danger":
      return "border-red-200 bg-white text-danger hover:bg-red-50";
    case "soft":
      return "border-primary/20 bg-primary-soft text-primary hover:bg-primary hover:text-white";
    default:
      return "border-line bg-white text-ink shadow-[var(--shadow-sm)] hover:border-primary/25 hover:bg-primary-soft hover:text-primary";
  }
}

function PillButton({
  children,
  icon,
  tone = "neutral",
  disabled,
  onClick,
  className,
}: {
  children: ReactNode;
  icon?: ReactNode;
  tone?: ActionTone;
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-4 text-[12px] font-semibold tracking-[-0.01em] transition disabled:cursor-not-allowed disabled:opacity-55",
        pillTone(tone),
        className,
      )}
    >
      {icon}
      {children}
    </button>
  );
}

function CircleLink({
  href,
  label,
  icon,
  tone = "neutral",
}: {
  href: string;
  label: string;
  icon: ReactNode;
  tone?: ActionTone;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="group flex w-[4.75rem] flex-col items-center gap-2 text-center"
    >
      <span
        className={cn(
          "relative flex h-12 w-12 items-center justify-center rounded-full border transition duration-150 group-hover:-translate-y-0.5 group-active:translate-y-0",
          circleTone(tone),
        )}
      >
        {icon}
        <span className="absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-line bg-white text-muted opacity-0 shadow-sm transition group-hover:opacity-100">
          <IconExternal size={10} />
        </span>
      </span>
      <span className="text-[11px] font-semibold text-muted transition group-hover:text-ink">{label}</span>
    </a>
  );
}

function CircleAction({
  label,
  icon,
  tone = "neutral",
  disabled,
  onClick,
  size = "sm",
}: {
  label: string;
  icon: ReactNode;
  tone?: ActionTone;
  disabled?: boolean;
  onClick?: () => void;
  size?: "sm" | "md";
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="group flex w-[4.75rem] cursor-pointer flex-col items-center gap-1.5 text-center disabled:cursor-not-allowed disabled:opacity-55"
    >
      <span
        className={cn(
          "flex items-center justify-center rounded-full border transition duration-150 group-hover:-translate-y-0.5 group-active:translate-y-0 group-disabled:translate-y-0",
          size === "md" ? "h-11 w-11" : "h-12 w-12",
          circleTone(tone),
        )}
      >
        {icon}
      </span>
      <span className="text-[11px] font-semibold text-muted transition group-hover:text-ink group-disabled:text-muted">
        {label}
      </span>
    </button>
  );
}
