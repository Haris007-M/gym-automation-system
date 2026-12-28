import Link from "next/link";
import { ChevronLeft, ChevronRight, Phone, Search, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { memberSearchFilter } from "@/lib/phone";
import { getSession } from "@/lib/auth/session";
import { areaOfBase, canWriteIn } from "@/lib/auth/roles";
import { membersText } from "@/config/site-data";
import { formatDate, formatMoney } from "@/lib/utils";
import { PageTitle } from "@/components/dashboard/Widgets";
import { ButtonLink } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/fields";
import { StatusBadge } from "@/components/members/StatusBadge";

const PAGE = 20;
const STATUSES = ["active", "pending", "expired", "dues", "archived"];

/** Keep letters, digits and a few harmless symbols; this text goes into a database filter. */
const cleanSearch = (v: string) => v.normalize("NFKC").replace(/[^\p{L}\p{N} +.@-]/gu, "").trim().slice(0, 40);

export async function MembersList({ base, q = "", status = "", page = 1 }: { base: string; q?: string; status?: string; page?: number }) {
  const session = await getSession();
  const canEdit = !!session && canWriteIn(session.profile.role, areaOfBase(base));
  const search = cleanSearch(q);
  const filter = STATUSES.includes(status) ? status : "";
  const from = (Math.max(1, page) - 1) * PAGE;

  const supabase = await createClient(); // Row Level Security: staff only
  let query = supabase
    .from("members_overview")
    .select("id, member_code, full_name, phone, plan_name, end_date, membership_status, balance_due", { count: "exact" })
    .eq("is_archived", filter === "archived")
    .order("created_at", { ascending: false })
    .range(from, from + PAGE - 1);
  if (search) query = query.or(memberSearchFilter(search));
  if (filter === "dues") query = query.gt("balance_due", 0);
  else if (filter && filter !== "archived") query = query.eq("membership_status", filter);
  const { data: rows, count } = await query;

  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const href = (p: number, s = filter) => {
    const params = new URLSearchParams();
    if (search) params.set("q", search);
    if (s) params.set("status", s);
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return `${base}/members${qs ? `?${qs}` : ""}`;
  };

  return (
    <>
      <PageTitle
        title={membersText.membersTitle}
        text={membersText.membersSubtitle}
        action={
          canEdit && (
            <ButtonLink href={`${base}/admission`} variant="accent">
              <UserPlus className="size-4" aria-hidden /> {membersText.admissionTitle}
            </ButtonLink>
          )
        }
      />

      <form action={`${base}/members`} method="get" role="search" className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-muted" aria-hidden />
        <input name="q" defaultValue={search} placeholder={membersText.searchPlaceholder} maxLength={40} aria-label="Search members" className={`${inputClass} pl-9`} />
        {filter && <input type="hidden" name="status" value={filter} />}
      </form>

      <nav aria-label="Filter" className="mt-3 flex flex-wrap gap-2">
        {membersText.filters.map((f) => (
          <Link
            key={f.value}
            href={href(1, f.value)}
            aria-current={filter === f.value ? "true" : undefined}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
              filter === f.value ? "border-accent bg-accent-soft text-accent-text" : "border-border bg-surface text-fg-muted hover:bg-surface-2"
            }`}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      <p className="mt-4 text-sm text-fg-muted">{count ?? 0} member{count === 1 ? "" : "s"}</p>
      {!rows?.length ? (
        <p className="mt-3 rounded-card border border-dashed border-border bg-surface p-6 text-center text-fg-muted">{membersText.noMembers}</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {rows.map((m) => (
            <li key={m.id}>
              <Link
                href={`${base}/members/${m.id}`}
                className="flex flex-col gap-2 rounded-card border border-border bg-surface p-4 shadow-card transition-colors hover:border-accent sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{m.full_name}</span>
                    <span className="rounded-md bg-surface-2 px-1.5 py-0.5 text-xs font-semibold text-fg-muted">{m.member_code}</span>
                    <StatusBadge status={m.membership_status} />
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-fg-muted">
                    <span className="inline-flex items-center gap-1.5"><Phone className="size-3.5" aria-hidden /> {m.phone}</span>
                    {m.plan_name && <span>{m.plan_name}{m.end_date ? ` · until ${formatDate(m.end_date)}` : ""}</span>}
                  </span>
                </span>
                {Number(m.balance_due) > 0 && (
                  <span className="shrink-0 rounded-full bg-warning-soft px-3 py-1 text-sm font-semibold text-warning">Due {formatMoney(Number(m.balance_due))}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="mt-6 flex items-center justify-between text-sm">
          {page > 1 ? (
            <Link href={href(page - 1)} className="inline-flex items-center gap-1 font-medium text-accent-text hover:underline"><ChevronLeft className="size-4" aria-hidden /> Previous</Link>
          ) : <span />}
          <span className="text-fg-muted">Page {page} of {pages}</span>
          {page < pages ? (
            <Link href={href(page + 1)} className="inline-flex items-center gap-1 font-medium text-accent-text hover:underline">Next <ChevronRight className="size-4" aria-hidden /></Link>
          ) : <span />}
        </nav>
      )}
    </>
  );
}
