import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotForm } from "@/components/auth/AuthForms";
import { authText } from "@/config/site-data";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell title={authText.forgotTitle} subtitle={authText.forgotSubtitle}>
      <ForgotForm />
    </AuthShell>
  );
}
