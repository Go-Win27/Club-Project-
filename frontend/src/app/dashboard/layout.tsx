import type { ReactNode } from "react";
import { ClubAppShell } from "@/components/shell/ClubAppShell";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <ClubAppShell>{children}</ClubAppShell>;
}
