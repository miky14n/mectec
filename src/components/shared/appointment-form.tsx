"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { AppointmentAvailability } from "./appointment-availability";

export function AppointmentForm({ service, contact }: { service: ReactNode; contact: ReactNode }) {
  const retryPayload = useRef<string | null>(null);
  const [pending, setPending] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState<{ date: string; time: string; reference: string; pendingSheet: boolean }>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (!retryPayload.current && typeof crypto.randomUUID !== "function") {
      setError("Abre la página mediante HTTPS para confirmar la cita.");
      return;
    }
    const fields = new FormData(event.currentTarget);
    const payload = retryPayload.current ?? JSON.stringify({
      requestId: crypto.randomUUID(),
      date: fields.get("date"),
      time: fields.get("appointmentTime"),
      service: fields.get("service"),
      customerName: fields.get("customerName"),
      phone: fields.get("phone"),
      plate: fields.get("plate"),
    });
    const { date, time } = JSON.parse(payload) as { date: string; time: string | null };
    if (!time) {
      setError("Selecciona un horario disponible.");
      return;
    }
    retryPayload.current = payload;
    setError("");
    setPending(true);
    try {
      const response = await fetch("/api/citas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status >= 400 && response.status < 500) {
          retryPayload.current = null;
          setRetrying(false);
          if (response.status === 409) setRefresh((value) => value + 1);
        } else {
          setRetrying(true);
        }
        setError(result.error || "No pudimos confirmar la cita. Intenta de nuevo.");
        return;
      }
      if (!result.confirmed || typeof result.reference !== "string") throw new Error();
      setConfirmation({ date, time, reference: result.reference, pendingSheet: Boolean(result.pendingSheet) });
      setRetrying(Boolean(result.pendingSheet));
      if (!result.pendingSheet) retryPayload.current = null;
    } catch {
      setRetrying(true);
      setError("No pudimos comprobar la confirmación. Reintenta para verificar la misma cita.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form method="post" action="/api/citas" onSubmit={submit}>
      {!confirmation && (
        <fieldset disabled={pending || retrying}>
          {service}
          <AppointmentAvailability refresh={refresh} />
          {contact}
        </fieldset>
      )}
      {confirmation && (
        <div role="status" className="mt-5 rounded-xl border border-emerald-400/40 bg-emerald-400/10 p-4 text-emerald-100">
          <p className="font-bold">Cita confirmada</p>
          <p className="mt-1 text-sm">{confirmation.date} a las {confirmation.time} · Hora de Bolivia</p>
          <p className="mt-1 break-all text-sm">Referencia: {confirmation.reference}</p>
          {confirmation.pendingSheet && <p className="mt-2 text-sm">El turno está reservado. Puedes reintentar para completar el registro.</p>}
        </div>
      )}
      {error && <p role="alert" className="mt-4 text-sm text-rose-200">{error}</p>}
      {(!confirmation || confirmation.pendingSheet) && (
        <button type="submit" disabled={pending} className="mt-5 min-h-12 w-full rounded-lg bg-sky-400 px-4 text-sm font-bold text-slate-950 hover:bg-sky-300 disabled:opacity-60 sm:w-auto">
          {pending ? "Confirmando…" : retrying ? "Reintentar confirmación" : "Confirmar cita"}
        </button>
      )}
    </form>
  );
}
