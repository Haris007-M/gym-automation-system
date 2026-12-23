import { redirect } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { getAuthUser, getSession } from "@/lib/auth/session";
import { logout } from "@/lib/auth/actions";
import { ROLE_HOME } from "@/lib/auth/roles";
import { authText } from "@/config/site-data";
import { Button } from "@/components/ui/Button";

/** One address for everybody: sends each user to the home page of their own role. */
export default async function DashboardRedirect() {
  const session = await getSession();
  if (!session) {
    if (!(await getAuthUser())) redirect("/login");
    // Signed in, but the profile cannot be read. Explain instead of redirecting: the proxy sends
    // signed-in people away from /login, so redirecting there would loop forever.
    return (
      <main className="grid min-h-dvh place-items-center px-4">
        <div className="w-full max-w-md rounded-card border border-border bg-surface p-8 text-center shadow-card">
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-warning-soft text-warning">
            <TriangleAlert className="size-6" aria-hidden />
          </span>
          <h1 className="mt-4 display text-3xl">{authText.profileProblemTitle}</h1>
          <p className="mt-2 text-fg-muted">{authText.profileProblemText}</p>
          <form action={logout} className="mt-6">
            <Button type="submit" variant="outline" className="w-full">
              Log out
            </Button>
          </form>
        </div>
      </main>
    );
  }
  if (session.profile.status !== "active") redirect("/blocked");
  if (session.profile.must_change_password) redirect("/change-password");
  redirect(ROLE_HOME[session.profile.role]);
}
