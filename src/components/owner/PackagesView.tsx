import Link from "next/link";
import { Pencil } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ownerText } from "@/config/site-data";
import { formatMoney } from "@/lib/utils";
import { PageTitle } from "@/components/dashboard/Widgets";
import { Badge } from "@/components/ui/Badge";
import { Empty, Panel } from "@/components/ui/Panel";
import { PackageForm, type PackageRow } from "@/components/owner/PackageForm";

const t = ownerText.packages;

/** Packages & pricing. `base` is "/owner" or "/reception"; `canEdit` says whether this person may change them. */
export async function PackagesView({ base, canEdit, edit }: { base: string; canEdit: boolean; edit?: string }) {
  const supabase = await createClient();
  const { data } = await supabase.from("packages").select("id, name, description, duration_days, price, sort_order, is_active").order("sort_order").order("price");
  const rows: PackageRow[] = (data ?? []).map((p) => ({ ...p, price: Number(p.price) }));
  const editing = canEdit ? rows.find((p) => p.id === edit) : undefined;

  return (
    <>
      <PageTitle title={t.title} text={t.subtitle} />
      <div className="grid gap-6 lg:grid-cols-[1fr_24rem] lg:items-start">
        <div className="order-2 lg:order-1">
          {rows.length === 0 ? (
            <Empty>{t.empty}</Empty>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {rows.map((p) => (
                <li key={p.id} className={`rounded-card border bg-surface p-5 shadow-card ${editing?.id === p.id ? "border-accent" : "border-border"}`}>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="display text-2xl">{p.name}</h2>
                    {!p.is_active && <Badge tone="neutral">{t.inactive}</Badge>}
                  </div>
                  <p className="display mt-2 text-4xl text-accent-text dark:text-accent">{formatMoney(p.price)}</p>
                  <p className="text-sm text-fg-muted">{t.days(p.duration_days)}</p>
                  {p.description && <p className="mt-2 text-sm">{p.description}</p>}
                  {canEdit && (
                    <Link href={`${base}/packages?edit=${p.id}`} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-accent-text hover:underline">
                      <Pencil className="size-3.5" aria-hidden /> {t.edit}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
        {canEdit && (
          <Panel title={editing ? t.editTitle : t.newTitle} className="order-1 lg:order-2 lg:sticky lg:top-24">
            <PackageForm pkg={editing} base={base} />
          </Panel>
        )}
      </div>
    </>
  );
}
