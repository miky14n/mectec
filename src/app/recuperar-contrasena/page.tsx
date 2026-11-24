import Link from "next/link";
import { PasswordRecoveryForm } from "@/components/shared/password-recovery-form";

export default function PasswordRecoveryPage() {
  return <main className="grid min-h-[100svh] place-items-center bg-slate-100 px-4 py-10 text-slate-950"><div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8"><Link href="/ingresar" className="text-sm font-bold text-blue-700 hover:underline">← Volver al ingreso</Link><h1 className="mt-5 text-2xl font-bold">Recuperar contraseña</h1><p className="mt-2 text-sm text-slate-600">Solicita un código de seguridad para crear una contraseña nueva.</p><PasswordRecoveryForm /></div></main>;
}
