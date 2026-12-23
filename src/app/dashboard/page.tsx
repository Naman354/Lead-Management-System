import type { Metadata } from "next";
import { ProviderDashboard } from "@/components/provider-dashboard";

export const metadata: Metadata = {
  title: "Provider Dashboard — Prowider",
  description: "Monitor provider quotas, assignments, and incoming service leads.",
};

export default function DashboardPage() {
  return <ProviderDashboard />;
}
