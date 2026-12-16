import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getPageGuardRedirect } from "@/lib/admin/guard";

export async function SiteGuard({ children }: { children: React.ReactNode }) {
  const headersList = await headers();
  const pathname = headersList.get("x-pathname") ?? "/";
  const target = await getPageGuardRedirect(pathname, headersList);

  if (target) redirect(target);

  return children;
}
