import type { ReactNode } from "react";
import { EventWorkspace } from "@/components/events/EventWorkspace";

export default function EventLayout({ children }: { children: ReactNode }) {
  return <EventWorkspace>{children}</EventWorkspace>;
}
