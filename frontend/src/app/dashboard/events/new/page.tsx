"use client";

import { Suspense } from "react";
import { EventSetupFlow } from "@/components/events/setup/EventSetupFlow";
import { Skeleton } from "@/components/ui";

export default function CreateEventPage() {
  return (
    <Suspense
      fallback={
        <main className="page-main page-stack">
          <Skeleton className="h-16" />
          <Skeleton className="h-72" />
        </main>
      }
    >
      <EventSetupFlow />
    </Suspense>
  );
}
