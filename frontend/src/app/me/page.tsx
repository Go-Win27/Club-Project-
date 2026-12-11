"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ApiError, meApi, firstError, type User, type UserProfilePayload } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { meTab, sitePaths, toAppUrl } from "@/lib/site";
import { assertUploadableImage } from "@/lib/media";
import { loginHref } from "@/lib/auth-redirect";
import { canOpenClubOs, accessLabel } from "@/lib/club-access";
import { legalEntity } from "@/lib/legal";
import { PublicChrome } from "@/components/public/PublicChrome";
import { MeCertificates } from "@/components/profile/MeCertificates";
import { Avatar, Badge, Button, CheckRow, EmptyState, Field, Input, Select, Tabs, Textarea, Toast, statusTone } from "@/components/ui";
import { DocumentVault } from "@/components/documents/DocumentVault";
import { copyText, formatDate } from "@/lib/format";

function MePageInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { token, club, roles, permissions, _hasHydrated, clearSession } = useAuthStore();
  const [profile, setProfile] = useState<UserProfilePayload | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [form, setForm] = useState({ name: "", bio: "", phone: "", college_name: "", is_profile_public: true });
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [docClubId, setDocClubId] = useState<number | null>(null);
  const tab = meTab(params.get("tab"));

  useEffect(() => {
    if (!_hasHydrated) return;

    if (!token) {
      router.replace(loginHref({ mode: "student", next: sitePaths.me }));
      return;
    }

    let cancelled = false;
    meApi
      .profile(token)
      .then((r) => {
        if (cancelled) return;
        setProfile(r.data);
        setUser(r.data.user);
        setForm({
          name: r.data.user.name,
          bio: r.data.user.bio ?? "",
          phone: r.data.user.phone ?? "",
          college_name: r.data.user.college_name ?? "",
          is_profile_public: r.data.user.is_profile_public !== false,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          clearSession();
          router.replace(loginHref({ mode: "student", next: sitePaths.me }));
          return;
        }
        setError(firstError(err));
      });

    return () => {
      cancelled = true;
    };
  }, [_hasHydrated, token, router, clearSession]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError(null);
    try {
      const res = await meApi.update(token, form);
      setUser(res.data.user);
      setProfile(res.data);
      setMessage("Profile saved.");
    } catch (err) {
      setError(firstError(err));
    }
  }

  async function uploadAvatar(file?: File) {
    if (!token || !file) return;
    const problem = assertUploadableImage(file, 3);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    try {
      const fd = new FormData();
      fd.append("avatar", file);
      const res = await meApi.update(token, fd);
      setUser(res.data.user);
      setProfile(res.data);
      const current = useAuthStore.getState();
      current.setSession({
        user: res.data.user,
        token: current.token,
        club: current.club,
        clubs: current.clubs,
        roles: current.roles,
        permissions: current.permissions,
      });
      setMessage("Avatar updated.");
    } catch (err) {
      setError(firstError(err));
    }
  }

  if (!user) {
    return (
      <PublicChrome>
        <main className="mx-auto max-w-3xl px-5 py-12 text-center text-muted">Loading your account...</main>
      </PublicChrome>
    );
  }

  const registrations = profile?.registrations ?? [];
  const memberships = profile?.memberships ?? [];
  const certificates = profile?.certificates ?? [];
  // Document vault is for active members only (the API enforces the same rule).
  const docClubs = memberships.filter((mem) => mem.membership_status === "active" && mem.club_id);
  const activeDocClubId =
    docClubs.find((mem) => mem.club_id === docClubId)?.club_id ??
    docClubs.find((mem) => mem.club_id === club?.id)?.club_id ??
    docClubs[0]?.club_id ??
    null;

  return (
    <PublicChrome>
      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-5 sm:py-10">
        <div className="surface-panel mb-6 p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <label className="relative cursor-pointer">
                <Avatar src={user.avatar_url} name={user.name} size="xl" className="h-16 w-16 text-lg sm:h-20 sm:w-20 sm:text-2xl" />
                <input type="file" accept="image/*" className="hidden" onChange={(e) => uploadAvatar(e.target.files?.[0])} />
              </label>
              <div>
                <h1 className="text-2xl font-extrabold text-ink">{user.name}</h1>
                <p className="text-sm text-muted">
                  {user.email} {user.college_name ? `· ${user.college_name}` : ""}
                </p>
              </div>
            </div>
            {club && canOpenClubOs({ club, roles, permissions }) ? (
              <Button href={sitePaths.dashboard} variant="secondary">
                Club dashboard
              </Button>
            ) : null}
          </div>
        </div>

        <Tabs
          value={tab}
          onChange={(id) => router.replace(`${sitePaths.me}?tab=${id}`)}
          items={[
            { id: "events", label: "Tickets", count: registrations.length },
            { id: "clubs", label: "Clubs", count: memberships.length },
            { id: "documents", label: "Documents" },
            { id: "certificates", label: "Certificates", count: certificates.length },
            { id: "profile", label: "Profile" },
          ]}
        />

        <div className="mt-5">
          {tab === "events" ? (
            registrations.length === 0 ? (
              <EmptyState title="No tickets yet" body="Register for a public event to get a digital QR pass." />
            ) : (
              <div className="space-y-3">
                {registrations.map((reg) => (
                  <div key={reg.id} className="surface-panel flex flex-wrap items-center justify-between gap-4 p-5">
                    <div className="flex items-center gap-4">
                      {reg.event_cover_url ? (
                        <img src={reg.event_cover_url} alt="" className="h-16 w-24 rounded-xl object-cover" />
                      ) : (
                        <div className="flex h-16 w-24 items-center justify-center rounded-xl bg-canvas text-xs font-bold text-muted">EVENT</div>
                      )}
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-primary">{reg.club_name}</span>
                          <Badge tone={statusTone(reg.status)}>{reg.status}</Badge>
                        </div>
                        <h3 className="text-lg font-bold text-ink">{reg.event_title}</h3>
                        <p className="text-sm text-muted">
                          {reg.venue || "Venue TBA"} {reg.starts_at ? `· ${formatDate(reg.starts_at)}` : ""}
                        </p>
                      </div>
                    </div>
                    {reg.ticket_code ? (
                      <Button href={`/t/${reg.ticket_code}`}>
                        View ticket
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            )
          ) : null}

          {tab === "clubs" ? (
            memberships.length === 0 ? (
              <EmptyState title="No club memberships" body="Request membership when you register for an event." />
            ) : (
              <div className="space-y-3">
                {memberships.map((mem) => (
                  <div key={mem.id} className="surface-panel flex items-center justify-between p-5">
                    <Link href={mem.club_slug ? `/club/${mem.club_slug}` : "#"} className="flex items-center gap-4">
                      <Avatar src={mem.club_logo_url} name={mem.club_name} className="rounded-xl" />
                      <div>
                        <h3 className="font-bold text-ink">{mem.club_name}</h3>
                        <p className="text-sm text-muted">
                          {accessLabel(mem.role)}
                          {mem.title && mem.title !== accessLabel(mem.role) ? ` · ${mem.title}` : ""}
                          {mem.workspace_access ? " · Club OS" : ""}
                        </p>
                      </div>
                    </Link>
                    <Badge tone={statusTone(mem.membership_status)}>{mem.membership_status}</Badge>
                  </div>
                ))}
              </div>
            )
          ) : null}

          {tab === "documents" ? (
            !token || activeDocClubId == null ? (
              <EmptyState
                title="No club documents yet"
                body="Once you are an active member of a club, its shared documents appear here."
              />
            ) : (
              <div className="grid min-w-0 gap-4">
                {docClubs.length > 1 ? (
                  <Field label="Club">
                    <Select value={activeDocClubId} onChange={(e) => setDocClubId(Number(e.target.value))}>
                      {docClubs.map((mem) => (
                        <option key={mem.club_id} value={mem.club_id}>
                          {mem.club_name}
                        </option>
                      ))}
                    </Select>
                  </Field>
                ) : (
                  <p className="text-sm font-semibold text-muted">
                    Shared documents of <span className="text-ink">{docClubs[0]?.club_name}</span>
                  </p>
                )}
                <DocumentVault key={activeDocClubId} token={token} clubId={activeDocClubId} />
              </div>
            )
          ) : null}

          {tab === "certificates" ? (
            token ? (
              <MeCertificates
                token={token}
                certificates={certificates}
                onUpdated={(next) => {
                  setProfile(next);
                  setUser(next.user);
                }}
                onError={setError}
                onMessage={setMessage}
              />
            ) : null
          ) : null}

          {tab === "profile" ? (
            <form onSubmit={save} className="surface-panel grid gap-4 p-5 sm:p-8">
              <Field label="Full name">
                <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </Field>
              <Field label="Phone">
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              </Field>
              <Field label="College">
                <Input value={form.college_name} onChange={(e) => setForm({ ...form, college_name: e.target.value })} />
              </Field>
              <Field label="Bio">
                <Textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} />
              </Field>
              <CheckRow checked={form.is_profile_public} onChange={(is_profile_public) => setForm({ ...form, is_profile_public })}>
                Public profile on campus directory
              </CheckRow>
              {profile?.public_url ? (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={async () => {
                    await copyText(toAppUrl(profile.public_url ?? ""));
                    setMessage("Public URL copied.");
                  }}
                >
                  Copy public profile URL
                </Button>
              ) : null}
              <Toast message={error} tone="danger" />
              <Toast message={message} />
              <Button type="submit" className="w-fit">
                Save profile
              </Button>

              <div className="mt-2 rounded-xl border border-line bg-canvas p-4">
                <p className="text-sm font-extrabold text-ink">Privacy &amp; data</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  Request access, correction, or account deletion by emailing{" "}
                  <a
                    href={`mailto:${legalEntity.contacts.privacy}`}
                    className="font-semibold text-primary hover:underline"
                  >
                    {legalEntity.contacts.privacy}
                  </a>{" "}
                  from your registered address (subject: “Data rights request”). See our policies:
                </p>
                <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold">
                  <Link href={sitePaths.privacy} className="text-primary hover:underline">
                    Privacy
                  </Link>
                  <Link href={sitePaths.terms} className="text-primary hover:underline">
                    Terms
                  </Link>
                  <Link href={sitePaths.grievance} className="text-primary hover:underline">
                    Grievance
                  </Link>
                  <Link href={sitePaths.cookies} className="text-primary hover:underline">
                    Cookies
                  </Link>
                </div>
              </div>
            </form>
          ) : null}
        </div>
        {tab !== "profile" ? (
          <div className="mt-4 space-y-2">
            <Toast message={error} tone="danger" />
            <Toast message={message} />
          </div>
        ) : null}
      </main>
    </PublicChrome>
  );
}

export default function MePage() {
  return (
    <Suspense fallback={<main className="p-10 text-center text-muted">Loading...</main>}>
      <MePageInner />
    </Suspense>
  );
}
