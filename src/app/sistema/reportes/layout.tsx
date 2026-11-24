import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { canManage, getWorkshopAccess } from "@/server/access";

export default async function ReportsLayout({ children }: { children: ReactNode }) {
  const access = await getWorkshopAccess();
  if (!access || !canManage(access.role)) redirect("/sistema");
  return children;
}
