"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { publicApi, type StudentPublic } from "@/lib/api";
import { PublicChrome } from "@/components/public/PublicChrome";
import { PublicStudentProfile } from "@/components/public/PublicStudentProfile";
import { EmptyState, Skeleton } from "@/components/ui";
import { IconProfile } from "@/components/icons";

export default function StudentPublicPage() {
  const { slug } = useParams<{ slug: string }>();
  const [student, setStudent] = useState<StudentPublic | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    publicApi
      .student(slug)
      .then((r) => setStudent(r.data))
      .catch(() => setMissing(true));
  }, [slug]);

  if (missing) {
    return (
      <PublicChrome>
        <main className="mx-auto max-w-lg px-5 py-16">
          <EmptyState
            icon={<IconProfile size={18} />}
            title="Profile not found"
            body="This student page is private or the link is wrong."
            action="Back home"
            href="/"
          />
        </main>
      </PublicChrome>
    );
  }

  if (!student) {
    return (
      <PublicChrome>
        <div className="mx-auto max-w-5xl px-4 py-4 sm:px-5 sm:py-5">
          <Skeleton className="h-[8.5rem] w-full rounded-2xl sm:h-[10.5rem]" />
          <div className="mt-5 flex items-start gap-3.5">
            <Skeleton className="h-16 w-16 rounded-full" />
            <div className="min-w-0 flex-1">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="mt-2 h-7 w-2/3 max-w-sm rounded-lg" />
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Skeleton className="h-[6.5rem] rounded-2xl" />
            <Skeleton className="h-[6.5rem] rounded-2xl" />
            <Skeleton className="h-[6.5rem] rounded-2xl" />
            <Skeleton className="h-[6.5rem] rounded-2xl" />
          </div>
          <Skeleton className="mt-4 h-16 rounded-2xl" />
          <Skeleton className="mt-4 h-64 rounded-2xl" />
        </div>
      </PublicChrome>
    );
  }

  return (
    <PublicChrome>
      <PublicStudentProfile student={student} />
    </PublicChrome>
  );
}
