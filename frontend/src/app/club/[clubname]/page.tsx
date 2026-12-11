"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { publicApi, type Club } from "@/lib/api";
import { PublicChrome } from "@/components/public/PublicChrome";
import { PublicClubProfile } from "@/components/public/PublicClubProfile";
import { EmptyState, Skeleton } from "@/components/ui";
import { IconMembers } from "@/components/icons";

export default function PublicClubPage() {
  const { clubname } = useParams<{ clubname: string }>();
  const [club, setClub] = useState<Club | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    publicApi
      .club(clubname)
      .then((r) => setClub(r.data))
      .catch(() => setMissing(true));
  }, [clubname]);

  if (missing) {
    return (
      <PublicChrome>
        <main className="mx-auto max-w-lg px-5 py-16">
          <EmptyState
            icon={<IconMembers size={18} />}
            title="Club not found"
            body="This page may be private, unpublished, or the link is wrong."
            action="Back home"
            href="/"
          />
        </main>
      </PublicChrome>
    );
  }

  if (!club) {
    return (
      <PublicChrome>
        <div className="mx-auto max-w-5xl px-4 py-4 sm:px-5 sm:py-5">
          <Skeleton className="h-[9.5rem] w-full rounded-2xl sm:h-[12.5rem]" />
          <Skeleton className="mt-5 h-7 w-2/3 max-w-sm rounded-lg" />
          <Skeleton className="mt-2 h-4 w-48" />
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Skeleton className="h-[6.5rem] rounded-2xl" />
            <Skeleton className="h-[6.5rem] rounded-2xl" />
            <Skeleton className="h-[6.5rem] rounded-2xl" />
            <Skeleton className="h-[6.5rem] rounded-2xl" />
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(19.5rem,23rem)]">
            <Skeleton className="h-64 rounded-2xl" />
            <Skeleton className="h-56 rounded-2xl" />
          </div>
        </div>
      </PublicChrome>
    );
  }

  const nextEvent = club.upcoming_events?.[0];

  return (
    <PublicChrome
      stickyCtaHideFrom="md"
      stickyCta={
        nextEvent ? (
          <Link href={`/e/${nextEvent.slug}`} className="btn-primary flex w-full min-w-0 items-center justify-center gap-1.5">
            <span className="shrink-0">Register</span>
            <span className="truncate">· {nextEvent.title}</span>
          </Link>
        ) : (
          <a href="#events" className="btn-secondary w-full">
            Upcoming events
          </a>
        )
      }
    >
      <PublicClubProfile club={club} />
    </PublicChrome>
  );
}
