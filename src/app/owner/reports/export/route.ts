import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth/session";
import { getReceptionAccess } from "@/lib/auth/manager";
import { createClient } from "@/lib/supabase/server";
import { resolvePeriod } from "@/lib/reports";
import { formatDateTime, zonedToIso } from "@/lib/utils";

/** CSV of every payment in a period. Owner / super admin (or a receptionist given Reports); the query runs under Row Level Security as well. */
export async function GET(request: NextRequest) {
  const s = await getSession();
  const mayExport =
    !!s &&
    s.profile.status === "active" &&
    !s.profile.must_change_password &&
    (s.profile.role === "gym_owner" || s.profile.role === "super_admin" || (s.profile.role === "receptionist" && (await getReceptionAccess()).includes("reports")));
  if (!mayExport) return new NextResponse("Not allowed", { status: 403 });
  const sp = request.nextUrl.searchParams;
  const period = resolvePeriod({ from: sp.get("from") ?? undefined, to: sp.get("to") ?? undefined });

  const dayAfter = new Date(Date.parse(`${period.to}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const supabase = await createClient();
  const { data } = await supabase
    .from("payments")
    .select("amount, method, reference, received_at, invoices(invoice_no, members(full_name, member_code))")
    .gte("received_at", zonedToIso(`${period.from}T00:00`)) // the gym's calendar days, not the server's
    .lt("received_at", zonedToIso(`${dayAfter}T00:00`))
    .order("received_at", { ascending: true })
    .limit(5000)
    .returns<{ amount: number; method: string; reference: string | null; received_at: string; invoices: { invoice_no: string; members: { full_name: string; member_code: string } | null } | null }[]>();

  // spreadsheet programs run text starting with = + - @ as a formula; a leading quote keeps it plain text
  const cell = (v: unknown) => {
    let t = String(v ?? "");
    if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`;
    return `"${t.replace(/"/g, '""')}"`;
  };
  const lines = [["Date", "Invoice", "Member ID", "Member", "Method", "Amount", "Reference"].map(cell).join(",")];
  for (const p of data ?? []) {
    lines.push([formatDateTime(p.received_at), p.invoices?.invoice_no, p.invoices?.members?.member_code, p.invoices?.members?.full_name, p.method, Number(p.amount), p.reference].map(cell).join(","));
  }
  return new NextResponse(`\uFEFF${lines.join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="payments-${period.from}-to-${period.to}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
