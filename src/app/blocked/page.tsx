import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { logout } from "@/lib/auth/actions";
import { getAuthUser, getSession } from "@/lib/auth/session";
import { ROLE_HOME } from "@/lib/auth/roles";
import { authText } from "@/config/site-data";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Account suspended" };

export default async function BlockedPage() {
  const session = await getSession();
  if (!session) redirect((await getAuthUser()) ? "/dashboard" : "/login");
  if (session.profile.status === "active") redirect(ROLE_HOME[session.profile.role]);

  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="w-full max-w-md rounded-card border border-border bg-surface p-8 text-center shadow-card">
        <span className="mx-auto grid size-12 place-items-center rounded-full bg-danger-soft text-danger">
          <ShieldAlert className="size-6" aria-hidden />
        </span>
        <h1 className="mt-4 display text-3xl">{authText.blockedTitle}</h1>
        <p className="mt-2 text-fg-muted">{authText.blockedText}</p>
        <form action={logout} className="mt-6">
          <Button type="submit" variant="outline" className="w-full">
            Log out
          </Button>
        </form>
      </div>
    </main>
  );
}
