"use client";

import { createAuthClient } from "@neon/auth/next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

const authClient = createAuthClient();

export function SignInForm() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!window.isSecureContext) {
      setError("Para ingresar desde otro dispositivo, abre la aplicación mediante HTTPS. En esta computadora puedes usar localhost.");
      return;
    }
    const form = new FormData(event.currentTarget);
    setError("");
    setPending(true);
    try {
      const result = await authClient.signIn.email({ email: String(form.get("email")), password: String(form.get("password")) });
      if (result.error) { setError("No se pudo iniciar sesión. Revisa tus datos e inténtalo nuevamente."); return; }
      router.replace("/sistema");
      router.refresh();
    } catch {
      setError("No se pudo conectar. Inténtalo nuevamente.");
    } finally { setPending(false); }
  }
  const input = "mt-2 h-12 w-full rounded-xl border border-slate-300 px-3 text-slate-950 outline-none focus:border-blue-700 focus:ring-4 focus:ring-blue-100";
  return <form onSubmit={submit} className="mt-6 space-y-4"><label className="block text-sm font-semibold">Correo electrónico<input className={input} name="email" type="email" autoComplete="username" required /></label><label className="block text-sm font-semibold">Contraseña<input className={input} name="password" type="password" autoComplete="current-password" required /></label><Link href="/recuperar-contrasena" className="inline-block text-sm font-semibold text-blue-700 hover:underline">¿Olvidaste tu contraseña?</Link>{error && <p role="alert" className="text-sm text-red-700">{error}</p>}<button disabled={pending} className="min-h-12 w-full rounded-xl bg-blue-700 px-4 font-bold text-white disabled:opacity-60">{pending ? "Ingresando…" : "Ingresar"}</button></form>;
}
