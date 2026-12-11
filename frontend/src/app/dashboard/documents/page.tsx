"use client";

import { useAuthStore } from "@/store/auth";
import { DocumentVault } from "@/components/documents/DocumentVault";
import { PageHeader, Skeleton } from "@/components/ui";

export default function DocumentsPage() {
  const { token, club } = useAuthStore();

  return (
    <>
      <PageHeader
        kicker="Club"
        title="Documents"
        subtitle="Your club's digital filing cabinet. Scan paper letters, bills and reports so every member can find them, even after the core team graduates."
      />
      <main className="animate-rise page-main">
        {token && club ? <DocumentVault key={club.id} token={token} clubId={club.id} /> : <Skeleton className="h-64" />}
      </main>
    </>
  );
}
