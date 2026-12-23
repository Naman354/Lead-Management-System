import type { Metadata } from "next";
import { TestToolsPanel } from "@/components/test-tools-panel";

export const metadata: Metadata = {
  title: "Testing Panel — Prowider",
  description: "Protected internal testing interface for lead distribution, payment webhooks, and notification recovery.",
};

export default function TestToolsPage() {
  return <TestToolsPanel />;
}
