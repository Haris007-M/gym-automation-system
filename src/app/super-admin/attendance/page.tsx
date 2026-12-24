import type { Metadata } from "next";
import { requireArea } from "@/lib/auth/session";
import { AttendanceView } from "@/components/desk/AttendanceView";

export const metadata: Metadata = { title: "Attendance" };

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ date?: string; status?: string; q?: string; page?: string }> }) {
  await requireArea("super-admin");
  const { date, status, q, page } = await searchParams;
  return <AttendanceView base="/super-admin" date={date} status={status} q={q} page={Number(page) > 0 ? Math.floor(Number(page)) : 1} />;
}
