"use client";

import { Suspense } from "react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { EventSetupFlow } from "@/components/events/setup/EventSetupFlow";
import { useEventWorkspace } from "@/components/events/EventWorkspace";
import { eventPath } from "@/lib/event-nav";
import { Skeleton } from "@/components/ui";

function SetupInner() {
  const { event } = useEventWorkspace();
  const router = useRouter();

  useEffect(() => {
    if (event && event.status !== "draft") {
      router.replace(eventPath(event.id));
    }
  }, [event, router]);

  if (!event || event.status !== "draft") {
    return (
      <main className="page-main page-stack">
        <Skeleton className="h-16" />
        <Skeleton className="h-72" />
      </main>
    );
  }

  return <EventSetupFlow initialEvent={event} />;
}

export default function EventSetupPage() {
  return (
    <Suspense
      fallback={
        <main className="page-main page-stack">
          <Skeleton className="h-16" />
          <Skeleton className="h-72" />
        </main>
      }
    >
      <SetupInner />
    </Suspense>
  );
}
