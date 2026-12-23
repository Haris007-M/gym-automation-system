import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetForm } from "@/components/auth/AuthForms";
import { getAuthUser, getSession } from "@/lib/auth/session";
import { logout } from "@/lib/auth/actions";
import { authText } from "@/config/site-data";

export const metadata: Metadata = { title: "Set your password" };

/** Shown right after login when the account still has a temporary password. */
export default async function ChangePasswordPage() {
  const session = await getSession();
  if (!session) redirect((await getAuthUser()) ? "/dashboard" : "/login");
  if (session.profile.status !== "active") redirect("/blocked");

  return (
    <AuthShell
      title={authText.changeTitle}
      subtitle={authText.changeSubtitle}
      footer={
        <form action={logout}>
          <button type="submit" className="font-medium text-accent-text hover:underline">
            Log out instead
          </button>
        </form>
      }
    >
      <ResetForm />
    </AuthShell>
  );
}
