import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Partnership requests",
  robots: { index: false, follow: false },
};

export default function OpsPartnershipsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
