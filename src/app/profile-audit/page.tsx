import type { Metadata } from "next";
import { ProfileAudit } from "@/components/ProfileAudit";

export const metadata: Metadata = {
  title: "X Profile & Bio Audit — AmbaRadar",
  description:
    "A free, client-side X profile and bio audit based on what hiring managers, ambassador leads and founders say on X.",
};

export default function ProfileAuditPage() {
  return <ProfileAudit />;
}
