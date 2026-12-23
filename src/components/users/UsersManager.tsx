import { Mail, Phone } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { Session } from "@/lib/auth/session";
import { isRole, type Role } from "@/lib/auth/roles";
import { CREATABLE_STAFF, canManage } from "@/lib/users/permissions";
import { roleLabels, usersText } from "@/config/site-data";
import { Badge } from "@/components/ui/Badge";
import { PageTitle } from "@/components/dashboard/Widgets";
import { CreateUserForm } from "@/components/users/CreateUserForm";
import { RowActions } from "@/components/users/RowActions";

/** Shared page body for "Users & roles" (super admin) and "Staff" (owner). `listRoles` = roles shown in the list. */
export async function UsersManager({ viewer, title, subtitle, listRoles }: { viewer: Session; title: string; subtitle: string; listRoles: Role[] }) {
  const supabase = await createClient(); // runs as the viewer: Row Level Security decides what is visible
  const { data: people } = await supabase
    .from("profiles")
    .select("id, full_name, email, phone, role, status, must_change_password, created_at")
    .in("role", listRoles)
    .order("created_at", { ascending: false })
    .limit(200);

  return (
    <>
      <PageTitle title={title} text={subtitle} />
      <CreateUserForm roles={[...CREATABLE_STAFF[viewer.profile.role]]} />

      <section className="mt-8">
        <h2 className="mb-3 display text-xl">
          {usersText.listTitle} <span className="text-fg-muted">({people?.length ?? 0})</span>
        </h2>
        {!people?.length ? (
          <p className="rounded-card border border-dashed border-border bg-surface p-6 text-center text-fg-muted">{usersText.empty}</p>
        ) : (
          <ul className="space-y-3">
            {people.map((p) => {
              const role = isRole(p.role) ? p.role : "member";
              const manageable = p.id !== viewer.userId && canManage(viewer.profile.role, role);
              return (
                <li key={p.id} className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4 shadow-card lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold">{p.full_name || "Unnamed"}</p>
                      <Badge tone="brand">{roleLabels[role]}</Badge>
                      <Badge tone={p.status === "active" ? "success" : "danger"}>{p.status === "active" ? "Active" : "Suspended"}</Badge>
                      {p.must_change_password && <Badge tone="warning">{usersText.mustChangeBadge}</Badge>}
                    </div>
                    <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg-muted">
                      {p.email && (
                        <span className="inline-flex items-center gap-1.5 break-all"><Mail className="size-3.5 shrink-0" aria-hidden /> {p.email}</span>
                      )}
                      {p.phone && (
                        <span className="inline-flex items-center gap-1.5"><Phone className="size-3.5 shrink-0" aria-hidden /> {p.phone}</span>
                      )}
                    </p>
                  </div>
                  {manageable && <RowActions userId={p.id} status={p.status === "suspended" ? "suspended" : "active"} />}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
