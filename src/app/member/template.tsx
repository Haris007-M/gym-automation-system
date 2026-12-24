import { PageTransition } from "@/components/dashboard/PageTransition";

/** A template (unlike a layout) is created fresh on every navigation, which is what lets the page animate in. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
