"use client";

import { createAuthClient } from "@neon/auth/next";
import Link from "next/link";
import { useState, type FormEvent } from "react";

const authClient = createAuthClient();
const inputClass = "mt-2 h-12 w-full rounded-xl border border-slate-300 px-3 text-slate-950 outline-none focus:border-blue-700 focus:ring-4 focus:ring-blue-100";
const buttonClass = "min-h-12 w-full rounded-xl bg-blue-700 px-4 font-bold text-white disabled:opacity-60";

export function PasswordRecoveryForm() {
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"email" | "code" | "done">("email");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function sendCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    try {
      const result = await authClient.forgetPassword.emailOtp({ email: email.trim() });
      if (result.error) { setError("No se pudo solicitar el código. Inténtalo nuevamente."); return; }
      setEmail(email.trim());
      setStep("code");
    } catch { setError("No se pudo conectar. Inténtalo nuevamente."); }
    finally { setPending(false); }
  }

  async function resetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password"));
    if (password !== String(form.get("confirmation"))) { setError("Las contraseñas no coinciden."); return; }
    setError("");
    setPending(true);
    try {
      const result = await authClient.emailOtp.resetPassword({ email, otp: String(form.get("otp")).trim(), password });
      if (result.error) { setError("No se pudo cambiar la contraseña. Comprueba el código o solicita uno nuevo."); return; }
      setStep("done");
    } catch { setError("No se pudo conectar. Inténtalo nuevamente."); }
    finally { setPending(false); }
  }

  if (step === "done") return <div className="mt-6 space-y-4"><p role="status" className="text-sm text-emerald-700">Tu contraseña se cambió. Ya puedes ingresar.</p><Link href="/ingresar" className="inline-flex min-h-12 items-center rounded-xl bg-blue-700 px-5 font-bold text-white">Ir al ingreso</Link></div>;

  return step === "email" ? <form onSubmit={sendCode} className="mt-6 space-y-4"><label className="block text-sm font-semibold">Correo electrónico<input className={inputClass} type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>{error && <p role="alert" className="text-sm text-red-700">{error}</p>}<button className={buttonClass} disabled={pending}>{pending ? "Solicitando…" : "Enviar código"}</button></form> : <form onSubmit={resetPassword} className="mt-6 space-y-4"><p role="status" className="text-sm text-slate-600">Si existe una cuenta con ese correo, recibirás un código. Revisa también la carpeta de correo no deseado.</p><label className="block text-sm font-semibold">Código de seguridad<input className={inputClass} name="otp" inputMode="numeric" autoComplete="one-time-code" required /></label><label className="block text-sm font-semibold">Nueva contraseña<input className={inputClass} name="password" type="password" autoComplete="new-password" minLength={8} required /></label><label className="block text-sm font-semibold">Confirmar contraseña<input className={inputClass} name="confirmation" type="password" autoComplete="new-password" minLength={8} required /></label>{error && <p role="alert" className="text-sm text-red-700">{error}</p>}<button className={buttonClass} disabled={pending}>{pending ? "Guardando…" : "Cambiar contraseña"}</button><button type="button" className="min-h-11 text-sm font-semibold text-blue-700 hover:underline" onClick={() => { setError(""); setStep("email"); }}>Solicitar otro código</button></form>;
}
