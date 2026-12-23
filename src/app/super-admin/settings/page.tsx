import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { SettingsView } from "@/components/settings/SettingsView";

export const metadata: Metadata = { title: "Gym settings" };

export default async function SettingsPage() {
  await requireArea("super-admin");
  return <SettingsView />;
}
