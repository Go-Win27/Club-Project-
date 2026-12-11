"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { eventApi, firstError, type AttendanceRecord } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { useEventWorkspace } from "@/components/events/EventWorkspace";
import { AttendanceLog } from "@/components/events/AttendanceLog";
import { Toast } from "@/components/ui";

export default function EventAttendancePage() {
  const { id } = useParams<{ id: string }>();
  const { token, club } = useAuthStore();
  const { event } = useEventWorkspace();
  const [rows, setRows] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !club) return;
    let cancelled = false;
    eventApi
      .attendance(token, club.id, Number(id))
      .then((r) => {
        if (!cancelled) setRows(r.data);
      })
      .catch((err) => {
        if (!cancelled) {
          const msg = firstError(err);
          if (msg) setError(msg);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- club?.id avoids /me refetch loops
  }, [token, club?.id, id]);

  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(null), 5000);
    return () => window.clearTimeout(timer);
  }, [error]);

  return (
    <main className="animate-rise page-main">
      <Toast message={error} tone="danger" />
      <AttendanceLog
        rows={rows}
        loading={loading}
        eventId={id}
        confirmedCount={event?.confirmed_count}
        checkedInCount={event?.checked_in_count}
      />
    </main>
  );
}
