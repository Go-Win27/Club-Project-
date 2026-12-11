import { redirect } from "next/navigation";
import { sitePaths } from "@/lib/site";

export default function OpsPartnershipsRedirect() {
  redirect(sitePaths.superAdminPartnerships);
}
