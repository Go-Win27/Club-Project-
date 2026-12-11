"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Club, EmailTheme } from "@/lib/api";
import { templateApi } from "@/lib/api";
import {
  applyMergeTags,
  clubInitials,
  compileEmailHtml,
  hasEmailTheme,
  hexColor,
  normalizeEmailTheme,
  PLATFORM_EMAIL_THEME,
} from "@/lib/email-theme";
import { resolveMediaUrl } from "@/lib/media";
import { cn } from "@/lib/cn";

/** Matches emails/html.blade.php max content width (+ canvas side padding). */
const EMAIL_DOC_WIDTH = 600;

export function EmailPreview({
  club,
  subject,
  theme,
  bodyHtml,
  vars,
  compact = false,
  className,
  token,
  clubId,
  templateId,
  eventId,
}: {
  club?: Club | null;
  subject?: string;
  theme?: EmailTheme | null;
  bodyHtml?: string;
  vars: Record<string, string>;
  compact?: boolean;
  className?: string;
  token?: string | null;
  clubId?: number | null;
  templateId?: number | null;
  eventId?: number | null;
}) {
  const normalized = theme ? normalizeEmailTheme(theme) : null;
  const compiled = normalized && hasEmailTheme(normalized) ? compileEmailHtml(normalized) : (bodyHtml ?? "");
  const localBody = applyMergeTags(compiled, vars);
  const logo = resolveMediaUrl(club?.logo_url) ?? club?.logo_url;
  const accent = hexColor(normalized?.accent) ?? PLATFORM_EMAIL_THEME.accent;
  const previewSubject = applyMergeTags(subject || "No subject yet", vars);
  const clubName = club?.name ?? "SkillCrunch Campus";

  const [serverHtml, setServerHtml] = useState<string | null>(null);
  const [serverSubject, setServerSubject] = useState<string | null>(null);
  const requestKey = useMemo(
    () =>
      JSON.stringify({
        templateId: templateId ?? null,
        eventId: eventId ?? null,
        subject: subject ?? "",
        theme: normalized,
        bodyHtml: normalized && hasEmailTheme(normalized) ? null : (bodyHtml ?? ""),
        vars,
      }),
    [templateId, eventId, subject, normalized, bodyHtml, vars],
  );
  useEffect(() => {
    if (!token || !clubId) {
      setServerHtml(null);
      setServerSubject(null);
      return;
    }

    let cancelled = false;
    const handle = window.setTimeout(() => {
      void templateApi
        .preview(token, clubId, {
          template_id: templateId ?? null,
          event_id: eventId ?? null,
          subject: subject ?? "",
          theme: normalized && hasEmailTheme(normalized) ? normalized : null,
          body_html: normalized && hasEmailTheme(normalized) ? null : (bodyHtml ?? ""),
          vars,
        })
        .then((res) => {
          if (cancelled) return;
          setServerHtml(res.data.html);
          setServerSubject(res.data.subject);
        })
        .catch(() => {
          if (cancelled) return;
          setServerHtml(null);
          setServerSubject(null);
        });
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [token, clubId, requestKey, templateId, eventId, subject, normalized, bodyHtml, vars]);

  const displaySubject = serverSubject ?? previewSubject;
  const useServer = Boolean(serverHtml);

  return (
    <div className={cn("email-preview", compact && "is-compact", className)}>
      {!compact ? (
        <div className="email-preview-meta">
          <p className="email-preview-meta-kicker">{useServer ? "Exact send preview" : "Inbox preview"}</p>
          <p className="email-preview-meta-subject">{displaySubject}</p>
          <p className="email-preview-meta-from">
            From <strong>{clubName}</strong> via SkillCrunch Campus
          </p>
        </div>
      ) : null}

      <div className="email-preview-stage">
        {useServer && serverHtml ? (
          <ScaledEmailFrame html={serverHtml} compact={compact} />
        ) : (
          <ScaledEmailFrame compact={compact}>
            <div className="email-preview-mail" style={{ width: EMAIL_DOC_WIDTH - 40 }}>
              <div className="email-preview-header">
                {logo ? (
                  <img src={logo} alt="" className="email-preview-logo" />
                ) : (
                  <span className="email-preview-initials" style={{ backgroundColor: accent }}>
                    {clubInitials(clubName)}
                  </span>
                )}
                <div>
                  <p className="email-preview-club">{clubName}</p>
                  {clubName !== "SkillCrunch Campus" ? (
                    <p className="email-preview-platform">SkillCrunch Campus</p>
                  ) : null}
                </div>
              </div>

              <div
                className="email-preview-body"
                dangerouslySetInnerHTML={{
                  __html:
                    localBody ||
                    "<p style='margin:0;color:#8b91a8;font-family:Arial,Helvetica,sans-serif;font-size:14px'>Start writing to see the email.</p>",
                }}
              />

              <div className="email-preview-footer">
                <p className="email-preview-footer-brand">SkillCrunch Campus</p>
                <p className="email-preview-footer-links">Discover events · Support · Privacy · Terms · Grievance</p>
                <p className="email-preview-footer-note">
                  {clubName !== "SkillCrunch Campus"
                    ? `This message was sent on behalf of ${clubName} using SkillCrunch Campus.`
                    : "This message was sent by SkillCrunch Campus."}
                </p>
                <p className="email-preview-footer-note">
                  This is an automated transactional email. Replies to this address are not monitored.
                </p>
                <p className="email-preview-footer-copy">
                  © {new Date().getFullYear()} SkillCrunch Campus. All rights reserved.
                </p>
              </div>
            </div>
          </ScaledEmailFrame>
        )}
      </div>
    </div>
  );
}

function ScaledEmailFrame({
  html,
  children,
  compact = false,
}: {
  html?: string;
  children?: ReactNode;
  compact?: boolean;
}) {
  const shellRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [contentHeight, setContentHeight] = useState(compact ? 220 : 480);

  useLayoutEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;

    const measureScale = () => {
      const available = Math.max(shell.clientWidth, 1);
      setScale(Math.min(1, available / EMAIL_DOC_WIDTH));
    };

    measureScale();
    const ro = new ResizeObserver(measureScale);
    ro.observe(shell);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!html) {
      const content = contentRef.current;
      if (!content) return;
      const measure = () => setContentHeight(content.offsetHeight || content.scrollHeight || 320);
      measure();
      const ro = new ResizeObserver(measure);
      ro.observe(content);
      return () => ro.disconnect();
    }

    const frame = frameRef.current;
    if (!frame) return;

    let cancelled = false;
    let tries = 0;

    const measure = () => {
      if (cancelled) return;
      try {
        const doc = frame.contentDocument;
        const body = doc?.body;
        const root = doc?.documentElement;
        if (!body || !root) return;
        root.style.height = "auto";
        body.style.height = "auto";
        body.style.margin = "0";
        body.style.overflow = "hidden";
        const next = Math.ceil(
          Math.max(body.scrollHeight, body.offsetHeight, root.scrollHeight, 160),
        );
        setContentHeight(Math.min(Math.max(next + 2, 160), compact ? 420 : 1600));
      } catch {
        // ignore cross-origin edge cases
      }
    };

    const onLoad = () => {
      measure();
      window.setTimeout(measure, 80);
      window.setTimeout(measure, 250);
    };

    frame.addEventListener("load", onLoad);
    const boot = window.setTimeout(onLoad, 20);
    const poll = window.setInterval(() => {
      tries += 1;
      measure();
      if (tries >= 10) window.clearInterval(poll);
    }, 200);

    return () => {
      cancelled = true;
      frame.removeEventListener("load", onLoad);
      window.clearTimeout(boot);
      window.clearInterval(poll);
    };
  }, [html, children, compact]);

  const scaledHeight = Math.ceil(contentHeight * scale);

  return (
    <div
      ref={shellRef}
      className="email-preview-scale-shell"
      style={{ height: compact ? Math.min(scaledHeight, 180) : scaledHeight, overflow: compact ? "hidden" : "visible" }}
    >
      <div
        className="email-preview-scale-frame"
        style={{
          width: EMAIL_DOC_WIDTH,
          height: contentHeight,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        {html ? (
          <iframe
            ref={frameRef}
            title="Email preview"
            sandbox="allow-same-origin"
            srcDoc={html}
            className="email-preview-frame"
            style={{ width: EMAIL_DOC_WIDTH, height: contentHeight, border: 0, display: "block" }}
          />
        ) : (
          <div ref={contentRef} className="email-preview-local-card">
            {children}
          </div>
        )}
      </div>
    </div>
  );
}
