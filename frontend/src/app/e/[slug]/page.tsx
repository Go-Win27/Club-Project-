"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { publicApi, type EventItem } from "@/lib/api";
import { PublicChrome } from "@/components/public/PublicChrome";
import { PublicEventListing } from "@/components/events/PublicEventListing";
import { PublicEventRegisterCard } from "@/components/events/PublicEventRegisterCard";
import { EmptyState, Skeleton } from "@/components/ui";
import { IconEvents } from "@/components/icons";

export default function PublicEventPage() {
  return (
    <Suspense
      fallback={
        <PublicChrome stickyCtaHideFrom="never" stickyCta={<RegisterCta disabled />}>
          <EventPageSkeleton />
        </PublicChrome>
      }
    >
      <PublicEventPageInner />
    </Suspense>
  );
}

function PublicEventPageInner() {
  const { slug } = useParams<{ slug: string }>();
  const inviteCode = useSearchParams().get("invite");
  const [event, setEvent] = useState<EventItem | null>(null);
  const [missing, setMissing] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);

  useEffect(() => {
    publicApi
      .event(slug)
      .then((r) => setEvent(r.data))
      .catch(() => setMissing(true));
  }, [slug]);

  if (missing) {
    return (
      <PublicChrome>
        <main className="mx-auto max-w-lg px-5 py-16">
          <EmptyState
            icon={<IconEvents size={18} />}
            title="Event not found"
            body="This link may be expired, private, or invalid."
            action="Back home"
            href="/"
          />
        </main>
      </PublicChrome>
    );
  }

  if (!event) {
    return (
      <PublicChrome stickyCtaHideFrom="never" stickyCta={<RegisterCta disabled />}>
        <EventPageSkeleton />
      </PublicChrome>
    );
  }

  return (
    <PublicChrome
      stickyCtaHideFrom="never"
      stickyCta={
        event.registration_open ? (
          registerOpen ? (
            <div className="h-11" aria-hidden />
          ) : (
            <RegisterCta onClick={() => setRegisterOpen(true)} />
          )
        ) : (
          <RegisterCta disabled label="Registration closed" />
        )
      }
    >
      <PublicEventListing event={event} />
      <PublicEventRegisterCard
        event={event}
        inviteCode={inviteCode}
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
      />
    </PublicChrome>
  );
}

function RegisterCta({
  onClick,
  disabled = false,
  label = "Register",
}: {
  onClick?: () => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button type="button" className="btn-primary w-full" onClick={onClick} disabled={disabled}>
      {label}
    </button>
  );
}

function EventPageSkeleton() {
  return (
    <div className="mx-auto max-w-5xl px-4 pb-6 pt-3 sm:px-5 sm:pb-10 sm:pt-5">
      <Skeleton className="-mx-1 h-[10.5rem] w-[calc(100%+0.5rem)] rounded-2xl sm:-mx-2.5 sm:h-56 sm:w-[calc(100%+1.25rem)] md:-mx-3 md:h-64 md:w-[calc(100%+1.5rem)]" />
      <div className="relative z-10 -mt-9 px-3 sm:-mt-11 sm:px-4">
        <Skeleton className="h-[4.25rem] w-[4.25rem] rounded-[1.15rem] ring-[3px] ring-canvas sm:h-[4.75rem] sm:w-[4.75rem]" />
        <Skeleton className="absolute right-3 top-[calc(100%-0.25rem)] h-10 w-[6.5rem] rounded-full sm:right-4 sm:h-11 sm:w-28" />
      </div>
      <Skeleton className="mt-4 h-8 w-3/4 max-w-md rounded-lg pr-[7.5rem] sm:mt-5 sm:pr-36" />
      <Skeleton className="mt-3 h-4 w-1/2 max-w-sm rounded-md" />
      <Skeleton className="mt-3 h-4 w-2/3 max-w-xl rounded-md" />
      <div className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-3">
        <Skeleton className="h-[6.5rem] rounded-2xl" />
        <Skeleton className="h-[6.5rem] rounded-2xl" />
        <Skeleton className="h-[6.5rem] rounded-2xl" />
        <Skeleton className="h-[6.5rem] rounded-2xl" />
      </div>
      <Skeleton className="mt-3 h-40 rounded-2xl" />
    </div>
  );
}
