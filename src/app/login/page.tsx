import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/AuthForms";
import { authText } from "@/config/site-data";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (
    <AuthShell title={authText.loginTitle} subtitle={authText.loginSubtitle} footer={authText.noAccountHint}>
      <LoginForm next={typeof next === "string" ? next : undefined} notice={error === "link" ? authText.linkError : undefined} />
    </AuthShell>
  );
}
