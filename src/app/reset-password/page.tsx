import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetForm } from "@/components/auth/AuthForms";
import { authText } from "@/config/site-data";

export const metadata: Metadata = { title: "New password" };

/** Reached from the e-mail link. The proxy already requires the temporary recovery session. */
export default function ResetPasswordPage() {
  return (
    <AuthShell title={authText.resetTitle} subtitle={authText.resetSubtitle}>
      <ResetForm />
    </AuthShell>
  );
}
