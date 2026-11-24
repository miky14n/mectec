"use client";

import { createAuthClient } from "@neon/auth/next";
import { useRouter } from "next/navigation";
import { useState } from "react";

const authClient = createAuthClient();

export function SignOutButton() {
  const router = useRouter();
  const [error, setError] = useState(false);
  async function signOut() {
    try {
      const result = await authClient.signOut();
      if (result.error) { setError(true); return; }
      router.replace("/ingresar");
      router.refresh();
    } catch { setError(true); }
  }
  return <div><button type="button" onClick={signOut} className="min-h-11 rounded-xl border border-white/20 px-3 text-sm font-semibold text-white hover:bg-white/10">Cerrar sesión</button>{error && <p role="alert" className="text-xs text-red-200">No se pudo cerrar sesión.</p>}</div>;
}
