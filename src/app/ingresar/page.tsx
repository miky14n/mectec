import Link from "next/link";
import { SignInForm } from "@/components/shared/sign-in-form";

export default function SignInPage() {
  return <main className="grid min-h-[100svh] place-items-center bg-slate-100 px-4 py-10 text-slate-950"><div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-xl sm:p-8"><Link href="/" className="text-sm font-bold text-blue-700">Brun Grupo Motriz</Link><h1 className="mt-5 text-2xl font-bold">Ingresar al sistema</h1><p className="mt-2 text-sm text-slate-600">Accede con tu cuenta del taller.</p><SignInForm /></div></main>;
}
