"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { clubApi, firstError, type Club } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { siteLinks, sitePaths } from "@/lib/site";
import { copyText } from "@/lib/format";
import { CLUB_SOCIAL_KEYS } from "@/lib/socials";
import { assertUploadableImage, resolveMediaUrl } from "@/lib/media";
import {
  Badge,
  Button,
  CheckRow,
  Field,
  Input,
  PageHeader,
  Panel,
  Skeleton,
  Textarea,
  Toast,
} from "@/components/ui";
import { IconCheck, IconCopy, IconExternal, IconImage, IconPlus } from "@/components/icons";
import { SignatureEditor } from "@/components/club/SignatureEditor";
import { cn } from "@/lib/cn";
import {
  signatureStyleById,
  type SignatureMode,
  type SignatureStyleId,
} from "@/lib/signature-styles";

const CHECK_LABELS: Record<string, string> = {
  name: "Name",
  description: "Bio",
  contact_email: "Email",
  logo: "Logo",
  cover: "Cover",
  socials: "Links",
};

export default function ClubProfilePage() {
  const { token, club, setClub } = useAuthStore();
  const [form, setForm] = useState<Partial<Club>>({});
  const [socials, setSocials] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [highlightSignature, setHighlightSignature] = useState(false);
  const [highlightContact, setHighlightContact] = useState(false);

  const reload = useCallback(async () => {
    if (!token || !club) return;
    const res = await clubApi.show(token, club.id);
    setForm(res.data);
    setSocials((res.data.socials as Record<string, string>) ?? {});
    setClub(res.data);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, setClub]);

  useEffect(() => {
    if (!token || !club) return;
    reload()
      .catch((err) => setError(firstError(err)))
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, reload]);

  useEffect(() => {
    if (loading) return;
    if (typeof window === "undefined") return;
    const hash = window.location.hash;
    if (hash !== "#signature" && hash !== "#contact") return;

    const timer = window.setTimeout(() => {
      const el = document.getElementById(hash.slice(1));
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      if (hash === "#signature") {
        setHighlightSignature(true);
        window.setTimeout(() => setHighlightSignature(false), 2800);
      } else {
        setHighlightContact(true);
        window.setTimeout(() => setHighlightContact(false), 2800);
      }
    }, 120);

    return () => window.clearTimeout(timer);
  }, [loading]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!token || !club) return;
    setError(null);
    setSaving(true);
    try {
      const res = await clubApi.update(token, club.id, {
        name: form.name,
        tagline: form.tagline,
        description: form.description,
        college_name: form.college_name,
        website: form.website || null,
        contact_email: form.contact_email,
        is_public: form.is_public,
        signature_name: form.signature_name || null,
        signature_title: form.signature_title || null,
        signature_mode: form.signature_mode || null,
        signature_style: form.signature_style || null,
        socials,
      });
      setClub(res.data);
      setForm(res.data);
      setSocials((res.data.socials as Record<string, string>) ?? socials);
      setMessage("Public page saved.");
    } catch (err) {
      setError(firstError(err));
    } finally {
      setSaving(false);
    }
  }

  async function upload(kind: "logo" | "cover" | "signature" | "gallery", file?: File, opts?: { mode?: SignatureMode; style?: string }) {
    if (!token || !club || !file) return;
    const problem = assertUploadableImage(file);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setUploading(kind);
    try {
      await clubApi.uploadMedia(token, club.id, file, kind);
      if (kind === "signature") {
        const mode = opts?.mode ?? "upload";
        const style = mode === "styled" ? opts?.style ?? form.signature_style ?? signatureStyleById().id : null;
        const res = await clubApi.update(token, club.id, {
          signature_name: form.signature_name || null,
          signature_title: form.signature_title || null,
          signature_mode: mode,
          signature_style: style,
        });
        setClub(res.data);
        setForm(res.data);
        setSocials((res.data.socials as Record<string, string>) ?? socials);
        setMessage(mode === "styled" ? "Typed signature applied." : "Uploaded signature saved.");
      } else {
        await reload();
        setMessage(kind === "gallery" ? "Photo added." : `${kind === "logo" ? "Logo" : "Cover"} updated.`);
      }
    } catch (err) {
      setError(firstError(err));
    } finally {
      setUploading(null);
    }
  }

  async function removeSignature() {
    if (!token || !club) return;
    setError(null);
    try {
      await clubApi.deleteSignature(token, club.id);
      const res = await clubApi.update(token, club.id, {
        signature_mode: null,
        signature_style: null,
      });
      setClub(res.data);
      setForm(res.data);
      setMessage("Signature removed.");
    } catch (err) {
      setError(firstError(err));
    }
  }

  const percent = form.completion?.percent ?? 0;
  const checks = useMemo(() => form.completion?.checks ?? {}, [form.completion?.checks]);
  const publicPath = club?.slug ? sitePaths.club(club.slug) : null;
  const publicUrl = club?.slug ? siteLinks.club(club.slug) : null;
  const gallery = (form.gallery ?? []).filter((photo) => !photo.kind || photo.kind === "gallery");
  const listed = form.is_public !== false;

  const checkItems = useMemo(
    () =>
      Object.entries(checks).map(([key, ok]) => ({
        key,
        ok,
        label: CHECK_LABELS[key] ?? key.replaceAll("_", " "),
      })),
    [checks],
  );

  return (
    <>
      <PageHeader
        kicker="Club"
        title="Club profile"
        subtitle="What students see on your club page — logo, bio, photos, and upcoming events."
        actions={
          <>
            {publicUrl ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={async () => {
                  await copyText(publicUrl);
                  setMessage("Public link copied.");
                }}
              >
                <IconCopy size={14} />
                Copy link
              </Button>
            ) : null}
            {publicPath ? (
              <Button href={publicPath} variant="secondary" size="sm">
                <IconExternal size={14} />
                View page
              </Button>
            ) : null}
            <Button form="public-presence-form" type="submit" size="sm" disabled={saving || loading}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </>
        }
      />
      <main className="animate-rise page-main page-stack">
        <Toast message={error} tone="danger" />
        <Toast message={message} />

        {loading && !form.name ? (
          <div className="page-stack">
            <Skeleton className="h-[5.5rem] rounded-xl" />
            <div className="page-split">
              <Skeleton className="h-80 rounded-xl" />
              <Skeleton className="h-80 rounded-xl" />
            </div>
          </div>
        ) : (
          <form id="public-presence-form" onSubmit={save} className="page-stack">
            <Panel
              title="Page status"
              subtitle={listed ? "Your showcase is live on campus." : "Hidden — the public club link will not open."}
              action={<Badge tone={listed ? "success" : "muted"}>{listed ? "Live" : "Hidden"}</Badge>}
            >
              <div className="grid gap-4">
                <div>
                  <div className="flex items-center justify-between gap-3 text-[13px]">
                    <span className="font-semibold text-ink">Profile completion</span>
                    <span className="font-extrabold tabular-nums text-primary">{percent}%</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-canvas">
                    <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${percent}%` }} />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {checkItems.map((item) => (
                      <span
                        key={item.key}
                        className={cn(
                          "inline-flex h-6 items-center gap-1 rounded-md px-2 text-[11px] font-semibold",
                          item.ok ? "bg-emerald-50 text-emerald-700" : "bg-canvas text-muted",
                        )}
                      >
                        {item.ok ? <IconCheck size={11} /> : null}
                        {item.label}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl border border-line bg-canvas/50 px-3.5 py-3">
                  <CheckRow checked={listed} onChange={(is_public) => setForm({ ...form, is_public })}>
                    Show this club on campus
                  </CheckRow>
                  <p className="mt-1 pl-7 text-[13px] leading-relaxed text-muted">
                    Off hides the public page. Events stay private until you launch them separately.
                  </p>
                </div>
                {publicUrl ? (
                  <p className="truncate text-[13px] text-muted" title={publicUrl}>
                    {publicUrl.replace(/^https?:\/\//, "")}
                  </p>
                ) : null}
              </div>
            </Panel>

            <div className="page-split lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
              <div className="page-stack">
                <Panel title="About" subtitle="Name, tagline, and the bio on your public page.">
                  <div className="grid gap-4">
                    <Field label="Club name" required>
                      <Input
                        value={form.name ?? ""}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        placeholder="Robotics Club"
                        required
                      />
                    </Field>
                    <Field label="Tagline" hint="One line under your name.">
                      <Input
                        value={form.tagline ?? ""}
                        onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                        placeholder="Build. Ship. Show up."
                      />
                    </Field>
                    <Field label="Bio" hint="What the club does — keep it short enough to scan.">
                      <Textarea
                        className="min-h-28"
                        value={form.description ?? ""}
                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                        placeholder="A campus club for students who build products, host events, and ship in public."
                      />
                    </Field>
                    <Field label="College">
                      <Input
                        value={form.college_name ?? ""}
                        onChange={(e) => setForm({ ...form, college_name: e.target.value })}
                        placeholder="Your college"
                      />
                    </Field>
                  </div>
                </Panel>

                <Panel title="Contact" subtitle="Website and socials shown on the public page.">
                  <div className="grid gap-4">
                    <Field label="Website">
                      <Input
                        value={form.website ?? ""}
                        onChange={(e) => setForm({ ...form, website: e.target.value })}
                        placeholder="https://"
                        inputMode="url"
                      />
                    </Field>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {CLUB_SOCIAL_KEYS.map((item) => (
                        <Field key={item.id} label={item.label}>
                          <Input
                            value={socials[item.id] ?? ""}
                            onChange={(e) => setSocials({ ...socials, [item.id]: e.target.value })}
                            placeholder={item.placeholder}
                          />
                        </Field>
                      ))}
                    </div>
                  </div>
                </Panel>
              </div>

              <div className="page-stack">
                <Panel title="Preview" subtitle="How the top of your public page reads.">
                  <div className="overflow-hidden rounded-2xl border border-line bg-canvas">
                    <div className="relative h-[5.5rem] bg-[linear-gradient(145deg,#1e296b_0%,#3d4fb2_48%,#6b7ae8_100%)] sm:h-28">
                      {form.cover_url ? (
                        <img src={form.cover_url} alt="" className="h-full w-full object-cover" />
                      ) : null}
                      <div className="absolute inset-0 bg-gradient-to-t from-ink/40 via-transparent to-transparent" />
                      <span className="absolute bottom-2.5 left-3 inline-flex max-w-[calc(100%-1.5rem)] items-center gap-1.5 rounded-full border border-white/25 bg-black/40 px-2 py-0.5 backdrop-blur-sm">
                        {form.logo_url ? (
                          <img src={form.logo_url} alt="" className="h-4 w-4 rounded-full object-cover" />
                        ) : (
                          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-white text-[9px] font-extrabold text-primary">
                            {(form.name || "C")[0]}
                          </span>
                        )}
                        <span className="truncate text-[10px] font-extrabold uppercase tracking-wide text-white/95">
                          {form.college_name || "Campus club"}
                        </span>
                      </span>
                    </div>
                    <div className="bg-white px-4 py-3">
                      <div className="flex items-start gap-3">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-white text-base font-extrabold text-primary shadow-[var(--shadow-sm)]">
                          {form.logo_url ? (
                            <img src={form.logo_url} alt="" className="h-full w-full object-contain" />
                          ) : (
                            (form.name || "C")[0]
                          )}
                        </div>
                        <div className="min-w-0 pt-0.5">
                          <p className="truncate text-sm font-extrabold tracking-tight text-ink">{form.name || "Club name"}</p>
                          {form.tagline ? (
                            <p className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-muted">{form.tagline}</p>
                          ) : (
                            <p className="mt-0.5 text-[12px] text-muted">No tagline yet</p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </Panel>

                <div
                  id="contact"
                  className={cn(
                    "rounded-[1.35rem] transition",
                    highlightContact && "ring-2 ring-primary/40 ring-offset-4 ring-offset-[var(--canvas,#f4f5f8)]",
                  )}
                >
                  <Panel
                    title="Branding"
                    subtitle="Official email for replies, plus logo and cover."
                    action={
                      form.contact_email?.trim() ? (
                        <Badge tone="success">Email set</Badge>
                      ) : (
                        <Badge tone="warning">Add email</Badge>
                      )
                    }
                  >
                    <div className="grid gap-5">
                      <Field
                        label="Official contact email"
                        hint="Replies to letters, tickets, certificates, and club emails go here. Use your club or community inbox."
                        required
                      >
                        <Input
                          type="email"
                          value={form.contact_email ?? ""}
                          onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
                          placeholder="club@college.edu"
                          autoComplete="email"
                        />
                      </Field>

                      <div className="grid grid-cols-[6.75rem_minmax(0,1fr)] items-start gap-3 sm:grid-cols-[7.5rem_minmax(0,1fr)]">
                        <UploadTile
                          label="Logo"
                          hint="Square"
                          aspect="square"
                          busy={uploading === "logo"}
                          filled={Boolean(form.logo_url)}
                          onFile={(file) => upload("logo", file)}
                        >
                          {form.logo_url ? (
                            <img src={resolveMediaUrl(form.logo_url) ?? form.logo_url} alt="" className="h-full w-full object-contain p-2" />
                          ) : (
                            <span className="flex flex-col items-center gap-1 text-muted">
                              <IconImage size={18} />
                              <span className="text-[11px] font-bold">Add</span>
                            </span>
                          )}
                        </UploadTile>
                        <UploadTile
                          label="Cover"
                          hint="Wide banner"
                          aspect="wide"
                          busy={uploading === "cover"}
                          filled={Boolean(form.cover_url)}
                          onFile={(file) => upload("cover", file)}
                        >
                          {form.cover_url ? (
                            <img src={resolveMediaUrl(form.cover_url) ?? form.cover_url} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <span className="flex flex-col items-center gap-1 text-muted">
                              <IconImage size={18} />
                              <span className="text-[11px] font-bold">Add cover</span>
                            </span>
                          )}
                        </UploadTile>
                      </div>

                      <div className="rounded-2xl border border-line bg-canvas/60 p-3.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-ink">Gallery</p>
                            <p className="mt-0.5 text-[12px] leading-snug text-muted">
                              Manage event albums and photos on the Gallery page. They appear on your public Photos tab.
                            </p>
                          </div>
                          <Badge tone="muted">
                            {gallery.length} {gallery.length === 1 ? "photo" : "photos"}
                          </Badge>
                        </div>
                        {gallery.length > 0 ? (
                          <div className="mt-3 grid grid-cols-4 gap-1.5">
                            {gallery.slice(0, 4).map((photo) => (
                              <div key={photo.id} className="aspect-square overflow-hidden rounded-lg border border-line bg-white">
                                <img
                                  src={resolveMediaUrl(photo.url) ?? photo.url}
                                  alt=""
                                  className="h-full w-full object-cover"
                                />
                              </div>
                            ))}
                          </div>
                        ) : null}
                        <div className="mt-3 flex flex-wrap gap-2">
                          <Button href={sitePaths.gallery} size="sm">
                            <IconImage size={14} />
                            Open gallery
                          </Button>
                          <Button href={sitePaths.gallery} variant="secondary" size="sm">
                            <IconPlus size={14} />
                            Add photos
                          </Button>
                        </div>
                      </div>
                    </div>
                  </Panel>
                </div>
              </div>
            </div>

            <div
              id="signature"
              className={cn(
                "rounded-[1.35rem] transition",
                highlightSignature && "ring-2 ring-primary/40 ring-offset-4 ring-offset-[var(--canvas,#f4f5f8)]",
              )}
            >
              <Panel
                title="Official signature"
                subtitle="President or leader sign-off for permission letters and certificates. Type a handwriting style or upload an image."
                action={
                  form.signature_url && form.signature_name?.trim() ? (
                    <Badge tone="success">Ready</Badge>
                  ) : (
                    <Badge tone="warning">Needed</Badge>
                  )
                }
              >
                <SignatureEditor
                  embedded
                  name={form.signature_name || ""}
                  title={form.signature_title || ""}
                  mode={(form.signature_mode as SignatureMode) || (form.signature_url ? "upload" : "styled")}
                  styleId={signatureStyleById(form.signature_style).id as SignatureStyleId}
                  signatureUrl={form.signature_url}
                  clubName={form.name}
                  collegeName={form.college_name}
                  busy={uploading === "signature" || saving}
                  onNameChange={(value) => setForm((prev) => ({ ...prev, signature_name: value }))}
                  onTitleChange={(value) => setForm((prev) => ({ ...prev, signature_title: value }))}
                  onModeChange={(mode) => setForm((prev) => ({ ...prev, signature_mode: mode }))}
                  onStyleChange={(style) => setForm((prev) => ({ ...prev, signature_style: style }))}
                  onUpload={(file) => upload("signature", file, { mode: "upload" })}
                  onApplyStyled={(file, style) =>
                    upload("signature", file, {
                      mode: "styled",
                      style,
                    })
                  }
                  onRemove={removeSignature}
                />
              </Panel>
            </div>
          </form>
        )}
      </main>
    </>
  );
}

function UploadTile({
  label,
  hint,
  busy,
  filled,
  aspect = "wide",
  onFile,
  children,
}: {
  label: string;
  hint: string;
  busy: boolean;
  filled?: boolean;
  aspect?: "square" | "wide";
  onFile: (file: File) => void;
  children: ReactNode;
}) {
  return (
    <label className="group grid min-w-0 cursor-pointer gap-1.5">
      <span className="field-label !mb-0">{label}</span>
      <span
        className={cn(
          "relative flex items-center justify-center overflow-hidden rounded-2xl border border-line bg-white",
          aspect === "square" ? "aspect-square" : "aspect-[16/7] min-h-[6.75rem]",
          busy && "opacity-70",
        )}
      >
        {children}
        {busy ? (
          <span className="absolute inset-0 flex items-center justify-center bg-white/70 text-[12px] font-bold text-ink">
            Uploading…
          </span>
        ) : (
          <span className="absolute inset-0 flex items-end justify-center bg-gradient-to-t from-ink/55 to-transparent pb-2 opacity-0 transition group-hover:opacity-100 group-focus-within:opacity-100">
            <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-ink">
              {filled ? "Replace" : "Upload"}
            </span>
          </span>
        )}
      </span>
      <span className="text-[12px] text-muted">{hint}</span>
      <input
        type="file"
        accept="image/*"
        className="hidden"
        disabled={busy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFile(file);
          e.currentTarget.value = "";
        }}
      />
    </label>
  );
}
