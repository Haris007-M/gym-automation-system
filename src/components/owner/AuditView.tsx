import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ownerText } from "@/config/site-data";
import { formatDateTime } from "@/lib/utils";
import { PageTitle } from "@/components/dashboard/Widgets";
import { Badge } from "@/components/ui/Badge";
import { Empty } from "@/components/ui/Panel";
import { Pager } from "@/components/ui/Pager";

const t = ownerText.audit;
const PAGE = 25;
/** Never shown on screen, even to owners: secrets and file locations. */
const HIDDEN = new Set(["qr_token", "phone_key", "photo_path", "id_document_path", "updated_at", "created_at", "created_by"]);

type Row = { id: number; actor_id: string | null; actor_role: string | null; action: string; table_name: string; record_id: string | null; old_data: Record<string, unknown> | null; new_data: Record<string, unknown> | null; created_at: string };

const show = (v: unknown) => (v === null || v === undefined ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v));

function changes(r: Row): [string, string][] {
  const out: [string, string][] = [];
  if (r.action === "UPDATE" && r.old_data && r.new_data) {
    for (const k of Object.keys(r.new_data)) {
      if (HIDDEN.has(k) || JSON.stringify(r.old_data[k]) === JSON.stringify(r.new_data[k])) continue;
      out.push([k, `${show(r.old_data[k])} → ${show(r.new_data[k])}`]);
    }
  } else {
    const d = r.new_data ?? r.old_data ?? {};
    for (const k of Object.keys(d)) if (!HIDDEN.has(k) && d[k] !== null) out.push([k, show(d[k])]);
  }
  return out.slice(0, 12);
}

export async function AuditView({ base, table = "", action = "", page = 1 }: { base: string; table?: string; action?: string; page?: number }) {
  const tableOk = Object.keys(t.tableNames).includes(table) ? table : "";
  const actionOk = Object.keys(t.actionNames).includes(action) ? action : "";
  const from = (Math.max(1, page) - 1) * PAGE;
  const supabase = await createClient(); // Row Level Security: owners and the super admin only

  let query = supabase
    .from("audit_logs")
    .select("id, actor_id, actor_role, action, table_name, record_id, old_data, new_data, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range(from, from + PAGE - 1);
  if (tableOk) query = query.eq("table_name", tableOk);
  if (actionOk) query = query.eq("action", actionOk);
  const { data, count } = await query.returns<Row[]>();
  const rows = data ?? [];

  const ids = [...new Set(rows.map((r) => r.actor_id).filter((x): x is string => !!x))];
  const { data: people } = ids.length ? await supabase.from("profiles").select("id, full_name, email").in("id", ids) : { data: [] };
  const name = new Map((people ?? []).map((p) => [p.id, p.full_name || p.email || "Unknown"]));

  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const href = (p: number, tb = tableOk, ac = actionOk) => {
    const params = new URLSearchParams();
    if (tb) params.set("table", tb);
    if (ac) params.set("action", ac);
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return `${base}/audit${qs ? `?${qs}` : ""}`;
  };
  const chip = (active: boolean) => `rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${active ? "border-accent bg-accent-soft text-accent-text" : "border-border bg-surface text-fg-muted hover:bg-surface-2"}`;

  return (
    <>
      <PageTitle title={t.title} text={t.subtitle} />
      <nav aria-label={t.tables} className="flex flex-wrap items-center gap-2">
        <Link href={href(1, "", actionOk)} className={chip(!tableOk)}>{t.all}</Link>
        {Object.entries(t.tableNames).map(([k, label]) => (
          <Link key={k} href={href(1, k, actionOk)} className={chip(tableOk === k)}>{label}</Link>
        ))}
      </nav>
      <nav aria-label={t.actions} className="mt-2 flex flex-wrap items-center gap-2">
        <Link href={href(1, tableOk, "")} className={chip(!actionOk)}>{t.all}</Link>
        {Object.entries(t.actionNames).map(([k, label]) => (
          <Link key={k} href={href(1, tableOk, k)} className={chip(actionOk === k)}>{label}</Link>
        ))}
      </nav>

      <p className="mt-4 text-sm text-fg-muted">{count ?? 0} entr{count === 1 ? "y" : "ies"}</p>
      {rows.length === 0 ? (
        <div className="mt-3"><Empty>{t.empty}</Empty></div>
      ) : (
        <ul className="mt-3 space-y-2">
          {rows.map((r) => {
            const list = changes(r);
            return (
              <li key={r.id} className="rounded-card border border-border bg-surface p-4 shadow-card">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="flex flex-wrap items-center gap-2 text-sm">
                    <Badge tone={r.action === "DELETE" ? "danger" : r.action === "INSERT" || r.action.startsWith("CREATE") ? "success" : "brand"}>{t.actionNames[r.action] ?? r.action}</Badge>
                    <span className="font-semibold">{t.tableNames[r.table_name] ?? r.table_name}</span>
                    <span className="text-fg-muted">by {r.actor_id ? name.get(r.actor_id) ?? "a removed account" : t.system}{r.actor_role ? ` (${r.actor_role.replace("_", " ")})` : ""}</span>
                  </p>
                  <time dateTime={r.created_at} className="text-xs text-fg-muted">{formatDateTime(r.created_at)}</time>
                </div>
                {list.length > 0 && (
                  <details className="mt-2 text-sm">
                    <summary className="cursor-pointer font-medium text-accent-text">{t.details}</summary>
                    <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-[10rem_1fr]">
                      {list.map(([k, v]) => (
                        <div key={k} className="contents">
                          <dt className="text-fg-muted">{k.replace(/_/g, " ")}</dt>
                          <dd className="break-words">{v}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <Pager page={page} pages={pages} href={(p) => href(p)} />
    </>
  );
}
