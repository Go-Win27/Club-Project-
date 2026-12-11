"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { IconEmails, IconPlus, IconSearch } from "@/components/icons";
import { EmailBodyFrame } from "@/components/super-admin/EmailBodyFrame";
import { firstError, isTransientApiError, type ApiSuccess } from "@/lib/api";
import { cn } from "@/lib/cn";
import { platformApi } from "@/lib/super-admin";
import { Button, Field, Input, Textarea, Sheet } from "@/components/ui";

type Mailbox = {
  id: string;
  address: string;
  name: string;
  label: string;
  description: string;
  can_send: boolean;
  can_receive: boolean;
  unread_count: number;
};

type ThreadListItem = {
  id: number;
  thread_key: string;
  subject?: string | null;
  preview?: string;
  participants: string[];
  list_title?: string | null;
  from_email: string;
  from_name?: string | null;
  to_emails: string[];
  counterpart_email?: string | null;
  direction: string;
  message_count: number;
  unread_count: number;
  is_read: boolean;
  is_replied: boolean;
  has_outbound: boolean;
  has_inbound: boolean;
  sent_at?: string | null;
};

type MessageDetail = {
  id: number;
  mailbox?: string;
  folder?: string;
  direction: string;
  from_email: string;
  from_name?: string | null;
  to_emails: string[];
  subject?: string | null;
  preview?: string;
  is_read: boolean;
  is_replied: boolean;
  sent_at?: string | null;
  thread_key?: string | null;
  message_id?: string | null;
  in_reply_to?: string | null;
  cc_emails?: string[];
  body_text?: string | null;
  body_html?: string | null;
};

type ReplyDraft = {
  mailbox: string;
  to: string[];
  subject: string;
  body: string;
  from_address?: string | null;
  from_name?: string | null;
};

type ListFilter = "inbox" | "unread" | "sent";

type ComposeDraft = {
  mailbox: string;
  to: string;
  subject: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
};

const COMPOSE_DRAFT_KEY = "sc_sa_email_compose_draft";

const AVATAR_TONES = [
  "bg-[#e8edf8] text-[#2a378a]",
  "bg-[#e8f5ef] text-[#0f7a4f]",
  "bg-[#f8eee6] text-[#9a4b16]",
  "bg-[#f3e8f0] text-[#7a2f5c]",
  "bg-[#e9f2f5] text-[#1a5f73]",
  "bg-[#f5efe6] text-[#7a5a1a]",
];

function initials(name?: string | null, email?: string | null) {
  const base = (name || email || "?").trim();
  const parts = base.replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return base.slice(0, 2).toUpperCase();
}

function toneFor(key: string) {
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash + key.charCodeAt(i) * (i + 1)) % AVATAR_TONES.length;
  return AVATAR_TONES[hash] ?? AVATAR_TONES[0];
}

function formatWhen(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString([], sameYear ? { month: "short", day: "numeric" } : { month: "short", day: "numeric", year: "2-digit" });
}

/** Oldest → newest (send, inbound, our reply). Prefer id when times are skewed. */
function sortThreadMessages(messages: MessageDetail[]) {
  return [...messages].sort((a, b) => {
    if (a.id !== b.id) return a.id - b.id;
    const ta = a.sent_at ? Date.parse(a.sent_at) : 0;
    const tb = b.sent_at ? Date.parse(b.sent_at) : 0;
    return ta - tb;
  });
}

function normalizeSubject(subject?: string | null) {
  const raw = (subject || "").trim();
  if (!raw) return "(no subject)";
  return raw.replace(/^(?:(?:re|fw|fwd)\s*:\s*)+/i, "").trim() || "(no subject)";
}

function readComposeDraft(): ComposeDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(COMPOSE_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ComposeDraft>;
    return {
      mailbox: String(parsed.mailbox ?? ""),
      to: String(parsed.to ?? ""),
      subject: String(parsed.subject ?? ""),
      body: String(parsed.body ?? ""),
      ctaLabel: String(parsed.ctaLabel ?? ""),
      ctaUrl: String(parsed.ctaUrl ?? ""),
    };
  } catch {
    return null;
  }
}

function writeComposeDraft(draft: ComposeDraft) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(COMPOSE_DRAFT_KEY, JSON.stringify(draft));
}

function clearComposeDraft() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(COMPOSE_DRAFT_KEY);
}

function parseEmailRoute() {
  const params = new URLSearchParams(window.location.search);
  const filter = params.get("filter");
  const messageRaw = params.get("message");
  const message = messageRaw ? Number(messageRaw) : NaN;
  return {
    mailbox: params.get("mailbox"),
    message: Number.isFinite(message) && message > 0 ? message : null,
    filter: filter === "unread" || filter === "sent" || filter === "inbox" || filter === "all" ? (filter === "all" ? "inbox" : (filter as ListFilter)) : null,
    compose: params.get("compose") === "1",
  };
}

function syncEmailRoute(state: {
  mailbox: string | null;
  message: number | null;
  filter: ListFilter;
  compose: boolean;
}) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  const params = url.searchParams;
  if (state.mailbox) params.set("mailbox", state.mailbox);
  else params.delete("mailbox");
  if (state.message) params.set("message", String(state.message));
  else params.delete("message");
  if (state.filter && state.filter !== "inbox") params.set("filter", state.filter);
  else params.delete("filter");
  if (state.compose) params.set("compose", "1");
  else params.delete("compose");
  const next = `${url.pathname}${params.toString() ? `?${params.toString()}` : ""}${url.hash}`;
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (next !== current) {
    window.history.replaceState(window.history.state, "", next);
  }
}

function emptyComposeDraft(mailbox = ""): ComposeDraft {
  return { mailbox, to: "", subject: "", body: "", ctaLabel: "", ctaUrl: "" };
}

function draftHasContent(draft: ComposeDraft) {
  return Boolean(draft.to.trim() || draft.subject.trim() || draft.body.trim() || draft.ctaLabel.trim() || draft.ctaUrl.trim());
}

function splitReplyDraft(body: string): { draft: string; quote: string } {
  const raw = body.replace(/^\s+/, "");
  const match = raw.match(/(On .+ wrote:\r?\n[\s\S]*)$/i);
  if (match && match.index != null) {
    return {
      draft: raw.slice(0, match.index).trimEnd(),
      quote: match[1].trimEnd(),
    };
  }
  return { draft: raw, quote: "" };
}

/** Present quoted mail without raw `>` / `>>` markers. */
function formatReplyQuoteDisplay(quote: string): { header: string; body: string; preview: string } {
  const lines = quote.replace(/\r\n/g, "\n").split("\n");
  const headerIdx = lines.findIndex((line) => /^On .+ wrote:\s*$/i.test(line.trim()));
  const header = headerIdx >= 0 ? lines[headerIdx].trim() : "";
  const bodyLines = (headerIdx >= 0 ? lines.slice(headerIdx + 1) : lines).map((line) =>
    line.replace(/^>+\s?/, ""),
  );
  const body = bodyLines.join("\n").trim();
  const preview =
    bodyLines.map((l) => l.trim()).find(Boolean) ||
    header ||
    "Quoted mail";
  return { header, body, preview };
}

function Avatar({ label, email, size = "md" }: { label?: string | null; email?: string | null; size?: "sm" | "md" | "lg" }) {
  const key = email || label || "?";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-bold tracking-tight",
        toneFor(key),
        size === "sm" && "h-8 w-8 text-[11px]",
        size === "md" && "h-9 w-9 text-[12px]",
        size === "lg" && "h-11 w-11 text-[13px]",
      )}
      aria-hidden
    >
      {initials(label, email)}
    </span>
  );
}

export default function SuperAdminEmailPage() {
  const [mailboxes, setMailboxes] = useState<Mailbox[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [threads, setThreads] = useState<ThreadListItem[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedThreadKey, setSelectedThreadKey] = useState<string | null>(null);
  const [threadMessages, setThreadMessages] = useState<MessageDetail[]>([]);
  const [expandedIds, setExpandedIds] = useState<number[]>([]);
  const [detail, setDetail] = useState<MessageDetail | null>(null);
  const [replyDraft, setReplyDraft] = useState<ReplyDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [syncing, setSyncing] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [replyOpen, setReplyOpen] = useState(false);
  const [mobilePane, setMobilePane] = useState<"boxes" | "list" | "read">("list");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ListFilter>("inbox");
  const pendingFilterRef = useRef<ListFilter | null>(null);
  const pendingMessageRef = useRef<number | null>(null);
  const skipMailboxResetRef = useRef(true);
  const routeReadyRef = useRef(false);
  const draftHydratedRef = useRef(false);
  const latestMessageRef = useRef<HTMLElement | null>(null);
  const mailboxReqRef = useRef(0);
  const messagesReqRef = useRef(0);

  const [composeMailbox, setComposeMailbox] = useState("");
  const [composeTo, setComposeTo] = useState("");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeBody, setComposeBody] = useState("");
  const [composeCtaLabel, setComposeCtaLabel] = useState("");
  const [composeCtaUrl, setComposeCtaUrl] = useState("");
  const [sending, setSending] = useState(false);

  const [replyBody, setReplyBody] = useState("");
  const [replyQuote, setReplyQuote] = useState("");
  const [replyQuoteOpen, setReplyQuoteOpen] = useState(false);
  const [replySubject, setReplySubject] = useState("");

  const active = useMemo(
    () => mailboxes.find((m) => m.id === activeId) ?? null,
    [mailboxes, activeId],
  );

  const filteredThreads = useMemo(() => {
    let rows = threads;
    if (filter === "inbox") rows = rows.filter((t) => t.has_inbound);
    if (filter === "unread") rows = rows.filter((t) => t.unread_count > 0);
    if (filter === "sent") rows = rows.filter((t) => t.has_outbound);
    const q = query.trim().toLowerCase();
    if (q) {
      rows = rows.filter((t) => {
        const hay = [
          t.list_title ?? "",
          t.subject ?? "",
          t.from_name ?? "",
          t.from_email,
          t.preview ?? "",
          ...(t.participants ?? []),
          ...(t.to_emails ?? []),
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      });
    }
    return rows;
  }, [threads, filter, query]);

  const totalUnread = useMemo(
    () => mailboxes.reduce((sum, m) => sum + (m.unread_count || 0), 0),
    [mailboxes],
  );

  const composeDraft: ComposeDraft = useMemo(
    () => ({
      mailbox: composeMailbox,
      to: composeTo,
      subject: composeSubject,
      body: composeBody,
      ctaLabel: composeCtaLabel,
      ctaUrl: composeCtaUrl,
    }),
    [composeMailbox, composeTo, composeSubject, composeBody, composeCtaLabel, composeCtaUrl],
  );

  const applyComposeDraft = useCallback((draft: ComposeDraft) => {
    setComposeMailbox(draft.mailbox);
    setComposeTo(draft.to);
    setComposeSubject(draft.subject);
    setComposeBody(draft.body);
    setComposeCtaLabel(draft.ctaLabel);
    setComposeCtaUrl(draft.ctaUrl);
  }, []);

  const loadMailboxes = useCallback(() => {
    const req = ++mailboxReqRef.current;
    startTransition(() => {
      void platformApi<ApiSuccess<{ items: Mailbox[] }>>("/platform/mailboxes")
        .then((res) => {
          if (req !== mailboxReqRef.current) return;
          setMailboxes(res.data.items);
          setError(null);
          setActiveId((prev) => {
            if (prev && res.data.items.some((m) => m.id === prev)) return prev;
            const fromUrl = typeof window !== "undefined" ? parseEmailRoute().mailbox : null;
            if (fromUrl && res.data.items.some((m) => m.id === fromUrl)) return fromUrl;
            const withUnread = res.data.items.find((m) => m.can_receive && m.unread_count > 0);
            const firstReceive = res.data.items.find((m) => m.can_receive);
            return withUnread?.id ?? firstReceive?.id ?? res.data.items[0]?.id ?? null;
          });
        })
        .catch((err) => {
          if (req !== mailboxReqRef.current) return;
          if (isTransientApiError(err)) return; // keep last good mailbox list
          const msg = firstError(err);
          if (msg) setError(msg);
        });
    });
  }, []);

  const loadMessages = useCallback((mailboxId: string) => {
    const req = ++messagesReqRef.current;
    startTransition(() => {
      void platformApi<ApiSuccess<{ items: ThreadListItem[]; counts?: Record<string, number> }>>(
        `/platform/mailboxes/${encodeURIComponent(mailboxId)}/messages?folder=all`,
      )
        .then((res) => {
          if (req !== messagesReqRef.current) return;
          setThreads(res.data.items);
          setError(null);
          const unread = res.data.counts?.unread;
          if (typeof unread === "number") {
            setMailboxes((prev) =>
              prev.map((box) => (box.id === mailboxId ? { ...box, unread_count: unread } : box)),
            );
          }
        })
        .catch((err) => {
          if (req !== messagesReqRef.current) return;
          if (isTransientApiError(err)) return; // keep last good thread list
          const msg = firstError(err);
          if (msg) setError(msg);
        });
    });
  }, []);

  async function refreshActiveMailbox() {
    if (!activeId) return;
    const box = mailboxes.find((m) => m.id === activeId);
    setError(null);

    // Send-only boxes have nothing to IMAP-fetch — just reload local sent.
    if (!box?.can_receive) {
      loadMessages(activeId);
      return;
    }

    setSyncing(true);
    try {
      const res = await platformApi<ApiSuccess<{ synced: number; mailbox: string }>>(
        `/platform/mailboxes/${encodeURIComponent(activeId)}/sync`,
        { method: "POST" },
      );
      const n = res.data.synced ?? 0;
      setToast(n > 0 ? `Fetched ${n} new message${n === 1 ? "" : "s"}.` : "Inbox is up to date.");
      loadMessages(activeId);
      loadMailboxes();
    } catch (err) {
      if (!isTransientApiError(err)) {
        const msg = firstError(err);
        if (msg) setError(msg);
      }
      // Still reload local list so the UI isn't stuck.
      loadMessages(activeId);
    } finally {
      setSyncing(false);
    }
  }

  useEffect(() => {
    const route = parseEmailRoute();
    if (route.mailbox) setActiveId(route.mailbox);
    if (route.filter) setFilter(route.filter);
    if (route.message) pendingMessageRef.current = route.message;
    if (route.compose) {
      const draft = readComposeDraft() ?? emptyComposeDraft(route.mailbox ?? "");
      applyComposeDraft(draft);
      writeComposeDraft(draft);
      setComposeOpen(true);
      draftHydratedRef.current = true;
    } else {
      const draft = readComposeDraft();
      if (draft && draftHasContent(draft)) {
        applyComposeDraft(draft);
        draftHydratedRef.current = true;
      }
    }
    routeReadyRef.current = true;
  }, [applyComposeDraft]);

  useEffect(() => {
    loadMailboxes();
  }, [loadMailboxes]);

  useEffect(() => {
    if (!activeId) return;
    if (!skipMailboxResetRef.current) {
      setSelectedId(null);
      setSelectedThreadKey(null);
      setThreadMessages([]);
      setExpandedIds([]);
      setDetail(null);
      setReplyDraft(null);
      setFilter(pendingFilterRef.current ?? "inbox");
      setQuery("");
      pendingMessageRef.current = null;
    }
    skipMailboxResetRef.current = false;
    pendingFilterRef.current = null;
    loadMessages(activeId);
  }, [activeId, loadMessages]);

  useEffect(() => {
    if (!activeId || !threads.length) return;
    const pendingId = pendingMessageRef.current;
    if (!pendingId) return;
    if (!threads.some((t) => t.id === pendingId)) {
      pendingMessageRef.current = null;
      return;
    }
    pendingMessageRef.current = null;
    void openMessage(pendingId, { fromRoute: true });
    // openMessage is stable enough via activeId; avoid re-opening on every render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, threads]);

  useEffect(() => {
    if (!routeReadyRef.current) return;
    syncEmailRoute({
      mailbox: activeId,
      message: selectedId,
      filter,
      compose: composeOpen,
    });
  }, [activeId, selectedId, filter, composeOpen]);

  useEffect(() => {
    if (!draftHydratedRef.current && !composeOpen) return;
    draftHydratedRef.current = true;
    writeComposeDraft(composeDraft);
  }, [composeDraft, composeOpen]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!threadMessages.length) return;
    const frame = window.requestAnimationFrame(() => {
      latestMessageRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [selectedThreadKey, threadMessages]);

  async function openMessage(id: number, opts?: { fromRoute?: boolean }) {
    if (!activeId) return;
    setError(null);
    try {
      const res = await platformApi<
        ApiSuccess<{
          message: MessageDetail;
          thread: MessageDetail[];
          reply_draft: ReplyDraft | null;
          unread_cleared?: number;
          mailbox_unread?: number;
        }>
      >(`/platform/mailboxes/${encodeURIComponent(activeId)}/messages/${id}`);
      const message = res.data.message;
      const thread = sortThreadMessages(
        Array.isArray(res.data.thread) ? res.data.thread : [message],
      );

      setSelectedId(id);
      setDetail(message);
      setThreadMessages(thread);
      setSelectedThreadKey(message.thread_key ?? thread[0]?.thread_key ?? null);
      const latestId = thread[thread.length - 1]?.id;
      setExpandedIds(latestId ? [latestId] : []);
      setReplyDraft(res.data.reply_draft);

      setThreads((prev) =>
        prev.map((t) =>
          t.id === id || (message.thread_key != null && t.thread_key === message.thread_key)
            ? { ...t, is_read: true, unread_count: 0 }
            : t,
        ),
      );

      if (typeof res.data.mailbox_unread === "number") {
        setMailboxes((prev) =>
          prev.map((box) =>
            box.id === activeId ? { ...box, unread_count: res.data.mailbox_unread as number } : box,
          ),
        );
      }

      setMobilePane("read");
      if (!opts?.fromRoute) {
        syncEmailRoute({
          mailbox: activeId,
          message: id,
          filter,
          compose: composeOpen,
        });
      }
    } catch (err) {
      if (!isTransientApiError(err)) {
        const msg = firstError(err);
        if (msg) setError(msg);
      }
    }
  }

  function toggleExpanded(id: number) {
    const ordered = sortThreadMessages(threadMessages);
    const latestId = ordered[ordered.length - 1]?.id;
    // Newest message stays open; older ones toggle expand/collapse.
    if (id === latestId) {
      setExpandedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      return;
    }
    setExpandedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      return latestId && !next.includes(latestId) ? [...next, latestId] : next;
    });
  }

  async function syncInbox() {
    setSyncing(true);
    setError(null);
    try {
      const res = await platformApi<
        ApiSuccess<{ synced: number; mailboxes: { mailbox: string; synced: number; error?: string | null }[] }>
      >("/platform/mailboxes/sync-all", { method: "POST" });
      const failed = (res.data.mailboxes ?? []).filter((row) => row.error);
      setToast(res.message || "All inboxes updated.");
      if (failed.length) {
        setError(failed.map((row) => `${row.mailbox}: ${row.error}`).join(" · "));
      }
      if (activeId) loadMessages(activeId);
      loadMailboxes();
    } catch (err) {
      if (!isTransientApiError(err)) {
        const msg = firstError(err);
        if (msg) setError(msg);
      }
    } finally {
      setSyncing(false);
    }
  }

  function startReply() {
    if (!replyDraft) return;
    setReplySubject(replyDraft.subject);
    const { draft, quote } = splitReplyDraft(replyDraft.body || "");
    setReplyBody(draft);
    setReplyQuote(quote);
    setReplyQuoteOpen(false);
    setReplyOpen(true);
  }

  async function sendReply() {
    const body = replyQuote
      ? `${replyBody.trim()}\n\n${replyQuote}`
      : replyBody;
    if (!activeId || !selectedId || !body.trim()) return;
    setSending(true);
    setError(null);
    try {
      await platformApi(`/platform/mailboxes/${encodeURIComponent(activeId)}/messages/${selectedId}/reply`, {
        method: "POST",
        body: JSON.stringify({
          body,
          subject: replySubject,
          to: replyDraft?.to,
        }),
      });
      setToast("Reply sent.");
      setReplyOpen(false);
      setReplyQuote("");
      setReplyQuoteOpen(false);
      setThreads((prev) =>
        prev.map((t) =>
          t.id === selectedId || (selectedThreadKey && t.thread_key === selectedThreadKey)
            ? { ...t, is_replied: true, has_outbound: true }
            : t,
        ),
      );
      if (detail) setDetail({ ...detail, is_replied: true });
      loadMessages(activeId);
      await openMessage(selectedId);
    } catch (err) {
      setError(firstError(err));
    } finally {
      setSending(false);
    }
  }

  function pickDefaultComposeMailbox(preferred?: string | null) {
    return (
      mailboxes.find((m) => m.can_send && m.id === preferred && m.id !== "noreply") ??
      mailboxes.find((m) => m.can_send && m.id === activeId && m.id !== "noreply") ??
      mailboxes.find((m) => m.can_send && m.id !== "noreply") ??
      mailboxes.find((m) => m.can_send)
    );
  }

  function openCompose(seed?: Partial<ComposeDraft>) {
    const existing = readComposeDraft();
    const sendable = pickDefaultComposeMailbox(seed?.mailbox ?? existing?.mailbox);
    const draft: ComposeDraft = {
      ...emptyComposeDraft(sendable?.id ?? ""),
      ...(seed ? {} : existing ?? {}),
      ...seed,
      mailbox: seed?.mailbox ?? existing?.mailbox ?? sendable?.id ?? "",
    };
    if (!draft.mailbox && sendable) draft.mailbox = sendable.id;
    applyComposeDraft(draft);
    writeComposeDraft(draft);
    draftHydratedRef.current = true;
    setComposeOpen(true);
  }

  function closeCompose({ discard = false }: { discard?: boolean } = {}) {
    setComposeOpen(false);
    if (discard) {
      clearComposeDraft();
      applyComposeDraft(emptyComposeDraft(composeMailbox));
    }
  }

  async function sendCompose(e: React.FormEvent) {
    e.preventDefault();
    if (composeCtaLabel.trim() && !composeCtaUrl.trim()) {
      setError("Add an action button link, or clear the button label.");
      return;
    }
    setSending(true);
    setError(null);
    const to = composeTo
      .split(/[,;\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      await platformApi("/platform/mailboxes/compose", {
        method: "POST",
        body: JSON.stringify({
          mailbox: composeMailbox,
          to,
          subject: composeSubject.trim(),
          body: composeBody,
          cta_label: composeCtaLabel.trim() || null,
          cta_url: composeCtaUrl.trim() || null,
        }),
      });
      setToast("Message sent.");
      clearComposeDraft();
      applyComposeDraft(emptyComposeDraft(composeMailbox));
      setComposeOpen(false);
      pendingFilterRef.current = "sent";
      if (composeMailbox === activeId) {
        setFilter("sent");
        pendingFilterRef.current = null;
        loadMessages(composeMailbox);
      } else if (composeMailbox) {
        setActiveId(composeMailbox);
      }
    } catch (err) {
      setError(firstError(err));
    } finally {
      setSending(false);
    }
  }

  const sendableMailboxes = mailboxes.filter((m) => m.can_send);
  const draftSaved = draftHasContent(composeDraft);
  const conversationSubject = normalizeSubject(detail?.subject ?? threadMessages[0]?.subject);
  const replyQuoteDisplay = replyQuote ? formatReplyQuoteDisplay(replyQuote) : null;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col bg-canvas">
      {/* Compact toolbar */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3 sm:px-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <span className="hidden h-9 w-9 items-center justify-center rounded-xl bg-primary-soft text-primary sm:inline-flex">
              <IconEmails size={18} />
            </span>
            <div className="min-w-0">
              <h1 className="text-lg font-extrabold tracking-tight text-ink sm:text-xl">Email</h1>
              <p className="truncate text-[12px] text-muted sm:text-[13px]">
                {active ? (
                  <>
                    <span className="font-semibold text-ink">{active.label}</span>
                    <span className="text-muted"> · {active.address}</span>
                  </>
                ) : (
                  "Platform mailboxes"
                )}
                {totalUnread > 0 ? (
                  <span className="ml-1.5 font-semibold text-primary">{totalUnread} unread</span>
                ) : null}
              </p>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={syncing || !mailboxes.some((m) => m.can_receive)}
            onClick={() => void syncInbox()}
            title="Fetch new mail from every inbox"
          >
            {syncing ? "Fetching all…" : "Fetch mail"}
          </Button>
          <Button type="button" size="sm" onClick={() => openCompose()} disabled={!sendableMailboxes.length}>
            <IconPlus size={14} />
            {draftSaved && !composeOpen ? "Resume draft" : "Compose"}
          </Button>
        </div>
      </header>

      {(error || toast) && (
        <div className="shrink-0 border-b border-line px-4 py-2 sm:px-5">
          {error ? (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] font-semibold text-danger">
              {error}
            </p>
          ) : null}
          {toast ? (
            <p className="rounded-lg border border-line bg-primary-soft px-3 py-2 text-[13px] font-semibold text-primary-deep">
              {toast}
            </p>
          ) : null}
        </div>
      )}

      <div className="grid min-h-0 flex-1 overflow-hidden lg:grid-cols-[15.5rem_minmax(17rem,22rem)_minmax(0,1fr)]">
        {/* Mailboxes */}
        <aside
          className={cn(
            "min-h-0 overflow-y-auto border-b border-line bg-surface lg:border-b-0 lg:border-r",
            mobilePane === "boxes" ? "block" : "hidden lg:block",
          )}
        >
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-surface/95 px-3 py-2.5 backdrop-blur">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">Mailboxes</p>
            <button
              type="button"
              className="text-[12px] font-bold text-primary lg:hidden"
              onClick={() => setMobilePane("list")}
            >
              Inbox →
            </button>
          </div>
          <ul className="p-2">
            {mailboxes.map((box) => {
              const selected = activeId === box.id;
              return (
                <li key={box.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveId(box.id);
                      setMobilePane("list");
                    }}
                    className={cn(
                      "group flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2.5 text-left transition",
                      selected ? "bg-primary-soft ring-1 ring-primary/15" : "hover:bg-canvas",
                    )}
                  >
                    <Avatar label={box.label} email={box.address} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className={cn("truncate text-[13px]", selected ? "font-extrabold text-ink" : "font-bold text-ink")}>
                          {box.label}
                        </span>
                        {box.unread_count > 0 ? (
                          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-white">
                            {box.unread_count}
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-0.5 block truncate text-[11px] text-muted">{box.address}</span>
                      {!box.can_receive ? (
                        <span className="mt-1 inline-block text-[10px] font-bold uppercase tracking-wide text-muted">
                          Send only
                        </span>
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Thread list */}
        <section
          className={cn(
            "flex min-h-0 flex-col border-b border-line bg-surface lg:border-b-0 lg:border-r",
            mobilePane === "list" ? "flex" : "hidden lg:flex",
          )}
        >
          <div className="shrink-0 space-y-2.5 border-b border-line px-3 py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="text-[12px] font-bold text-primary lg:hidden"
                onClick={() => setMobilePane("boxes")}
              >
                ← Boxes
              </button>
              <p className="min-w-0 flex-1 truncate text-[14px] font-extrabold text-ink">
                {active?.label ?? "Inbox"}
              </p>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={syncing || pending || !activeId}
                onClick={() => void refreshActiveMailbox()}
                title="Fetch new mail for this inbox"
              >
                {syncing ? "Fetching…" : "Refresh"}
              </Button>
            </div>
            <div className="relative">
              <span className="pointer-events-none absolute inset-y-0 left-0 z-[1] flex w-9 items-center justify-center text-muted">
                <IconSearch size={14} />
              </span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search conversations"
                className="field-input field-input-with-icon h-9 text-[13px]"
              />
            </div>
            <div className="flex gap-1 rounded-lg bg-canvas p-1">
              {(
                [
                  { id: "inbox", label: "Inbox" },
                  { id: "unread", label: "Unread" },
                  { id: "sent", label: "Sent" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={cn(
                    "flex-1 rounded-md px-2 py-1.5 text-[12px] font-bold transition",
                    filter === f.id ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink",
                  )}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <ul className="min-h-0 flex-1 overflow-y-auto">
            {!filteredThreads.length ? (
              <li className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-canvas text-muted">
                  <IconEmails size={22} />
                </span>
                <p className="text-sm font-bold text-ink">
                  {active?.can_receive ? "No conversations here" : "Send-only mailbox"}
                </p>
                <p className="max-w-[16rem] text-[13px] leading-relaxed text-muted">
                  {active?.can_receive
                    ? filter !== "inbox" || query
                      ? "Try another filter or clear search."
                      : "Fetch mail to pull the latest messages from every inbox."
                    : "Use Compose to send from this address. Switch to Support or Partnerships to read replies."}
                </p>
                {active?.can_receive && filter === "inbox" && !query ? (
                  <Button type="button" size="sm" className="mt-1" disabled={syncing} onClick={() => void syncInbox()}>
                    {syncing ? "Fetching all…" : "Fetch mail"}
                  </Button>
                ) : null}
              </li>
            ) : (
              filteredThreads.map((row) => {
                const selected =
                  selectedId === row.id ||
                  (selectedThreadKey != null && selectedThreadKey === row.thread_key);
                const title =
                  row.list_title ||
                  (row.participants?.length ? row.participants.join(", ") : null) ||
                  (row.has_outbound && !row.has_inbound
                    ? row.to_emails?.[0] ?? "—"
                    : row.from_name || row.from_email);
                const avatarLabel =
                  row.participants?.[0] ||
                  (row.has_outbound && !row.has_inbound
                    ? row.to_emails?.[0]
                    : row.from_name || row.from_email);
                const avatarEmail =
                  row.counterpart_email ||
                  (row.has_outbound ? row.to_emails?.[0] : row.from_email) ||
                  row.from_email;
                const unread = row.unread_count > 0;
                return (
                  <li key={row.thread_key || row.id}>
                    <button
                      type="button"
                      onClick={() => void openMessage(row.id)}
                      className={cn(
                        "flex w-full gap-3 border-b border-line px-3 py-3 text-left transition",
                        selected ? "bg-primary-soft/70" : "hover:bg-canvas/80",
                        unread && !selected && "bg-[#fbfcff]",
                      )}
                    >
                      <span className="relative mt-0.5">
                        <Avatar label={avatarLabel} email={avatarEmail} size="sm" />
                        {unread ? (
                          <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-primary ring-2 ring-surface" />
                        ) : null}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2">
                          <span
                            className={cn(
                              "flex min-w-0 items-center gap-1.5",
                              unread ? "font-extrabold text-ink" : "font-semibold text-ink",
                            )}
                          >
                            <span className="truncate text-[13px]">{title}</span>
                            {row.message_count > 1 ? (
                              <span className="shrink-0 rounded-md bg-canvas px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-muted">
                                {row.message_count}
                              </span>
                            ) : null}
                          </span>
                          <span className="shrink-0 text-[11px] font-semibold tabular-nums text-muted">
                            {formatWhen(row.sent_at)}
                          </span>
                        </span>
                        <span
                          className={cn(
                            "mt-0.5 block truncate text-[13px]",
                            unread ? "font-bold text-ink" : "text-muted",
                          )}
                        >
                          {row.subject || "(no subject)"}
                        </span>
                        <span className="mt-0.5 block truncate text-[12px] text-muted">{row.preview}</span>
                        {(row.has_outbound || row.is_replied) && (
                          <span className="mt-1.5 flex gap-1">
                            {row.is_replied ? (
                              <span className="rounded-md bg-primary-soft px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                                Replied
                              </span>
                            ) : row.has_outbound ? (
                              <span className="rounded-md bg-canvas px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted">
                                Sent
                              </span>
                            ) : null}
                          </span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </section>

        {/* Reader */}
        <section
          className={cn(
            "flex min-h-0 flex-col bg-surface",
            mobilePane === "read" ? "flex" : "hidden lg:flex",
          )}
        >
          {!detail ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 px-8 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-canvas text-muted">
                <IconEmails size={26} />
              </span>
              <div>
                <p className="text-base font-extrabold text-ink">Select a conversation</p>
                <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-muted">
                  Open any thread to read it. Inbound mail gets a reply draft with quoted context ready to send.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="shrink-0 border-b border-line px-4 py-3 sm:px-5">
                <button
                  type="button"
                  className="mb-2 text-[12px] font-bold text-primary lg:hidden"
                  onClick={() => setMobilePane("list")}
                >
                  ← Back to list
                </button>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <h2 className="text-[1.15rem] font-extrabold leading-snug tracking-tight text-ink sm:text-xl">
                      {conversationSubject}
                    </h2>
                    <p className="mt-1 text-[13px] text-muted">
                      {threadMessages.length}{" "}
                      {threadMessages.length === 1 ? "message" : "messages"} in this conversation
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {replyDraft ? (
                      <Button type="button" size="sm" onClick={startReply}>
                        Reply
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        openCompose({
                          mailbox: activeId && activeId !== "noreply" ? activeId : composeMailbox,
                          to: detail.direction === "inbound" ? detail.from_email : (detail.to_emails?.[0] ?? ""),
                          subject: detail.subject?.startsWith("Re:") ? detail.subject : `Re: ${detail.subject || ""}`,
                          body: "",
                          ctaLabel: "",
                          ctaUrl: "",
                        });
                      }}
                    >
                      Forward / new
                    </Button>
                  </div>
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto bg-canvas px-3 py-4 sm:px-5 sm:py-5">
                <div className="mx-auto flex w-full max-w-2xl flex-col gap-3">
                  {sortThreadMessages(threadMessages).map((msg, index, ordered) => {
                    const isLatest = index === ordered.length - 1;
                    const expanded = isLatest || expandedIds.includes(msg.id);
                    const who = msg.from_name || msg.from_email;
                    const isOurReply =
                      msg.direction === "outbound" &&
                      (Boolean(msg.in_reply_to) || Boolean(msg.is_replied) || index > 0);
                    return (
                      <article
                        key={msg.id}
                        ref={isLatest ? latestMessageRef : undefined}
                        className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-sm)]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (!isLatest) toggleExpanded(msg.id);
                          }}
                          className={cn(
                            "flex w-full items-start gap-3 px-4 py-3 text-left sm:px-5",
                            isLatest ? "cursor-default" : "transition hover:bg-canvas/60",
                          )}
                          aria-expanded={expanded}
                          aria-disabled={isLatest}
                        >
                          <Avatar label={msg.from_name} email={msg.from_email} size="md" />
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-[13px] font-bold text-ink">{who}</span>
                              {msg.direction === "outbound" ? (
                                <span
                                  className={cn(
                                    "rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                                    isOurReply
                                      ? "bg-primary-soft text-primary"
                                      : "bg-canvas text-muted",
                                  )}
                                >
                                  {isOurReply ? "Replied" : "Sent"}
                                </span>
                              ) : null}
                              {isLatest && ordered.length > 1 ? (
                                <span className="rounded-md bg-primary-soft px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
                                  Latest
                                </span>
                              ) : null}
                            </span>
                            <span className="mt-0.5 block truncate text-[12px] text-muted">
                              To {(msg.to_emails ?? []).join(", ") || "—"}
                            </span>
                            {!expanded && msg.preview ? (
                              <span className="mt-1 block truncate text-[12px] text-muted">{msg.preview}</span>
                            ) : null}
                          </span>
                          <span className="shrink-0 text-[11px] font-semibold tabular-nums text-muted">
                            {formatWhen(msg.sent_at)}
                          </span>
                        </button>
                        {expanded ? (
                          <div className="border-t border-line px-3 pb-4 pt-3 sm:px-4">
                            <EmailBodyFrame html={msg.body_html} text={msg.body_text} />
                          </div>
                        ) : null}
                      </article>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      <Sheet
        open={composeOpen}
        onClose={() => closeCompose()}
        title="New message"
        subtitle={draftSaved ? "Draft saved — safe to refresh" : "Send from a SkillCrunch mailbox"}
        wide
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            {draftSaved ? (
              <Button type="button" variant="ghost" onClick={() => closeCompose({ discard: true })}>
                Discard draft
              </Button>
            ) : null}
            <Button type="button" variant="secondary" onClick={() => closeCompose()}>
              Close
            </Button>
            <Button type="submit" form="sa-compose" disabled={sending}>
              {sending ? "Sending…" : "Send message"}
            </Button>
          </div>
        }
      >
        <form id="sa-compose" onSubmit={sendCompose} className="space-y-3">
          <Field label="From">
            <select
              className="field-input"
              value={composeMailbox}
              onChange={(e) => setComposeMailbox(e.target.value)}
              required
            >
              {sendableMailboxes.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} — {m.address}
                </option>
              ))}
            </select>
          </Field>
          <Field label="To" hint="Comma-separated addresses">
            <Input value={composeTo} onChange={(e) => setComposeTo(e.target.value)} required placeholder="name@college.edu" />
          </Field>
          <Field label="Subject">
            <Input value={composeSubject} onChange={(e) => setComposeSubject(e.target.value)} required maxLength={200} />
          </Field>
          <Field label="Message">
            <Textarea
              value={composeBody}
              onChange={(e) => setComposeBody(e.target.value)}
              required
              rows={11}
              className="min-h-52 font-sans leading-relaxed"
              placeholder="Write a clear, professional reply…"
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Action button label" hint="Optional CTA in the email">
              <Input
                value={composeCtaLabel}
                onChange={(e) => setComposeCtaLabel(e.target.value)}
                maxLength={80}
                placeholder="Open Campus"
              />
            </Field>
            <Field label="Action button link" hint="Required if label is set">
              <Input
                type="url"
                value={composeCtaUrl}
                onChange={(e) => setComposeCtaUrl(e.target.value)}
                placeholder="https://campus.skillcrunch.in"
              />
            </Field>
          </div>
        </form>
      </Sheet>

      <Sheet
        open={replyOpen}
        onClose={() => {
          setReplyOpen(false);
          setReplyQuoteOpen(false);
        }}
        title="Reply"
        subtitle={replyDraft ? `Sending as ${replyDraft.from_address}` : undefined}
        wide
        tall
        footer={
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setReplyOpen(false);
                setReplyQuoteOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={sending || !replyBody.trim()}
              onClick={() => void sendReply()}
            >
              {sending ? "Sending…" : "Send reply"}
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <Field label="To">
            <Input value={(replyDraft?.to ?? []).join(", ")} readOnly />
          </Field>
          <Field label="Subject">
            <Input value={replySubject} onChange={(e) => setReplySubject(e.target.value)} />
          </Field>
          <Field label="Message" hint="Write your reply here. The original stays collapsed below.">
            <Textarea
              value={replyBody}
              onChange={(e) => setReplyBody(e.target.value)}
              rows={8}
              className="max-h-56 min-h-36 resize-y overflow-y-auto font-sans leading-relaxed"
              placeholder="Write your reply…"
              autoFocus
            />
          </Field>
          {replyQuoteDisplay ? (
            <div className="overflow-hidden rounded-xl border border-line bg-canvas">
              <button
                type="button"
                onClick={() => setReplyQuoteOpen((open) => !open)}
                className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition hover:bg-surface"
                aria-expanded={replyQuoteOpen}
              >
                <span className="min-w-0">
                  <span className="block text-[12px] font-bold text-ink">
                    {replyQuoteOpen ? "Hide original" : "Original message"}
                  </span>
                  {!replyQuoteOpen ? (
                    <span className="mt-0.5 block truncate text-[11px] text-muted">
                      {replyQuoteDisplay.preview}
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 text-[11px] font-bold uppercase tracking-wide text-primary">
                  {replyQuoteOpen ? "Collapse" : "Expand"}
                </span>
              </button>
              {replyQuoteOpen ? (
                <div
                  data-allow-wheel-scroll
                  className="max-h-48 overflow-y-auto overscroll-contain border-t border-line bg-surface px-3.5 py-3"
                >
                  {replyQuoteDisplay.header ? (
                    <p className="mb-2 text-[11px] leading-relaxed text-muted">{replyQuoteDisplay.header}</p>
                  ) : null}
                  <div className="border-l-[3px] border-line pl-3 font-sans text-[12px] leading-relaxed whitespace-pre-wrap text-ink/80">
                    {replyQuoteDisplay.body || "—"}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </Sheet>
    </div>
  );
}
