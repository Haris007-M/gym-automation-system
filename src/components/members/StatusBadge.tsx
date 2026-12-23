import { chartText } from "@/config/site-data";
import { Badge } from "@/components/ui/Badge";

const tone = {
  active: "success",
  pending: "warning",
  upcoming: "brand",
  expired: "danger",
  suspended: "danger",
  cancelled: "neutral",
  none: "neutral",
} as const;

/** Membership status as a coloured pill ("Active", "Waiting for payment", …). */
export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={tone[status as keyof typeof tone] ?? "neutral"}>{chartText.statusLabels[status] ?? status}</Badge>;
}
