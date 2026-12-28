import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { qrSvg } from "@/lib/qr";
import { membersText } from "@/config/site-data";
import { getGym } from "@/lib/gym";
import { CardFace } from "@/components/members/CardFace";
import { fileUrl } from "@/lib/members/files";
import { formatDate, formatDateTime, formatMoney } from "@/lib/utils";
import { PrintButton } from "@/components/members/PrintButton";
import { DownloadCardButton } from "@/components/members/DownloadCardButton";

type Payment = { id: string; amount: number; method: string; reference: string | null; received_at: string };

/**
 * Printable member card (credit-card size, QR inside) + receipt of the latest invoice.
 * Colours are fixed (black / white / orange) on purpose: it must print correctly in light and dark mode.
 */
export async function MemberCard({ base, id }: { base: string; id: string }) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();

  const { data: member } = await supabase.from("members").select("id, member_code, qr_token, full_name, phone, photo_path, updated_at").eq("id", id).maybeSingle();
  if (!member) notFound();

  const [{ data: overview }, { data: invoice }] = await Promise.all([
    supabase.from("members_overview").select("plan_name, start_date, end_date, membership_status").eq("id", id).maybeSingle(),
    supabase
      .from("invoices")
      .select("invoice_no, description, amount, discount, total, status, created_at, payments(id, amount, method, reference, received_at)")
      .eq("member_id", id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  const svg = await qrSvg(String(member.qr_token));
  const gym = await getGym();

  const payments = ((invoice?.payments ?? []) as Payment[]).sort((a, b) => a.received_at.localeCompare(b.received_at));
  const paid = payments.reduce((s, p) => s + Number(p.amount), 0);

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href={`${base}/members/${member.id}`} className="inline-flex items-center gap-1 text-sm font-medium text-accent-text hover:underline">
          <ArrowLeft className="size-4" aria-hidden /> Back to member
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <DownloadCardButton fileName={`${gym.name}-card-${member.member_code}`} />
          <PrintButton label={membersText.printCard} />
        </div>
      </div>

      <CardFace gymName={gym.name} name={member.full_name} code={member.member_code} plan={overview?.plan_name ?? null} endDate={overview?.end_date ?? null} svg={svg} photo={member.photo_path ? fileUrl(member.id, "photo", member.updated_at) : null} />

      {invoice && (
        <section aria-label="Receipt" className="mt-8 break-inside-avoid rounded-2xl border border-neutral-300 bg-white p-6 text-neutral-900 print:mt-6 print:border-neutral-400">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-bold">Receipt</h2>
              <p className="text-sm text-neutral-600">{gym.name}</p>
            </div>
            <div className="text-right text-sm">
              <p className="font-semibold">{invoice.invoice_no}</p>
              <p className="text-neutral-600">{formatDate(invoice.created_at)}</p>
            </div>
          </div>
          <dl className="mt-4 grid grid-cols-[7rem_1fr] gap-y-1 text-sm">
            <dt className="text-neutral-600">Member</dt><dd className="font-medium">{member.full_name} ({member.member_code})</dd>
            <dt className="text-neutral-600">Phone</dt><dd>{member.phone}</dd>
            <dt className="text-neutral-600">For</dt><dd>{invoice.description}</dd>
          </dl>
          <table className="mt-4 w-full text-sm">
            <tbody>
              <tr className="border-t border-neutral-200"><td className="py-1.5">Amount</td><td className="py-1.5 text-right">{formatMoney(Number(invoice.amount))}</td></tr>
              {Number(invoice.discount) > 0 && (
                <tr className="border-t border-neutral-200"><td className="py-1.5">Discount</td><td className="py-1.5 text-right">− {formatMoney(Number(invoice.discount))}</td></tr>
              )}
              <tr className="border-t border-neutral-300 font-semibold"><td className="py-1.5">Total</td><td className="py-1.5 text-right">{formatMoney(Number(invoice.total))}</td></tr>
              {payments.map((p) => (
                <tr key={p.id} className="border-t border-neutral-200 text-neutral-700">
                  <td className="py-1.5">Paid {formatDateTime(p.received_at)} · {membersText.paymentMethods[p.method] ?? p.method}{p.reference ? ` · ${p.reference}` : ""}</td>
                  <td className="py-1.5 text-right">{formatMoney(Number(p.amount))}</td>
                </tr>
              ))}
              <tr className="border-t border-neutral-300 font-semibold">
                <td className="py-1.5">Balance due</td>
                <td className="py-1.5 text-right">{formatMoney(Math.max(0, Number(invoice.total) - paid))}</td>
              </tr>
            </tbody>
          </table>
          <p className="mt-4 text-xs text-neutral-500">Thank you for joining {gym.name}. Show your QR card at the front desk to check in.</p>
        </section>
      )}
    </div>
  );
}
