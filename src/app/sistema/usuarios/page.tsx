import { redirect } from "next/navigation";
import Link from "next/link";
import { UserManagement } from "@/components/shared/user-management";
import { canManage, getWorkshopAccess } from "@/server/access";

export default async function UsersPage() {
  const access = await getWorkshopAccess();
  if (!access || !canManage(access.role)) redirect("/sistema");
  return <main className="min-h-screen bg-slate-100 p-4 text-slate-950 sm:p-8"><div className="mx-auto max-w-5xl"><Link href="/sistema" className="text-sm font-bold text-blue-700 hover:underline">← Volver al panel</Link><h1 className="mt-5 text-2xl font-bold sm:text-3xl">Gestión de usuarios</h1><p className="mt-2 text-sm text-slate-600">Administra el acceso del personal al taller.</p><UserManagement /></div></main>;
}
