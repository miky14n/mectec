import type { ReactNode } from "react";
import { SystemNavigation } from "@/components/shared/system-navigation";
import { canManage, getWorkshopAccess } from "@/server/access";

export default async function SystemLayout({ children }: { children: ReactNode }) {
  const access = await getWorkshopAccess();
  if (!access) return <main className="grid min-h-screen place-items-center bg-slate-100 p-6 text-slate-950"><div className="rounded-2xl bg-white p-8"><h1 className="text-xl font-bold">Acceso no habilitado</h1><p className="mt-2 text-sm">Solicita al administrador que habilite tu cuenta.</p></div></main>;
  return <SystemNavigation canManage={canManage(access.role)}>{children}</SystemNavigation>;
}
