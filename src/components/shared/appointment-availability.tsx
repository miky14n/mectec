"use client";

import { useEffect, useState } from "react";
import { appointmentDate } from "@/lib/appointment-slots";

type Availability = { slots: string[]; closed: boolean };

export function AppointmentAvailability({ refresh }: { refresh: number }) {
  const [date, setDate] = useState(appointmentDate);
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [selectedTime, setSelectedTime] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const pending = Boolean(date && !availability && !error);

  useEffect(() => {
    if (!date) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ fecha: date });

    async function load() {
      try {
        const response = await fetch(`/api/citas/disponibilidad?${query}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "No pudimos consultar los horarios.");
        if (!controller.signal.aborted) {
          setAvailability(data);
          setSelectedTime((time) => data.slots.includes(time) ? time : "");
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setError(error instanceof Error && error.name === "Error" ? error.message : "No pudimos consultar los horarios.");
        }
      }
    }

    void load();
    return () => controller.abort();
  }, [date, attempt, refresh]);

  function changeDate(value: string) {
    setError("");
    setAvailability(null);
    setSelectedTime("");
    setDate(value);
  }

  return (
    <div className="mt-5">
      <label className="block text-sm font-semibold sm:max-w-xs">
        Fecha
        <input
          type="date"
          name="date"
          value={date}
          min={appointmentDate()}
          onChange={(event) => changeDate(event.currentTarget.value)}
          className="mt-2 min-h-12 w-full rounded-lg border border-slate-600 bg-[#0b192b] px-3 py-2 text-white outline-none focus-visible:border-sky-400 focus-visible:ring-2 focus-visible:ring-sky-400/40"
        />
      </label>
      <section aria-labelledby="appointment-hours" className="mt-5 rounded-xl border border-white/10 bg-[#0b192b] p-4">
        <h3 id="appointment-hours" className="font-semibold">Horarios disponibles</h3>
        <div aria-live="polite" aria-busy={pending} className="mt-2 text-sm leading-relaxed text-slate-300">
          {!date && <p>Elige una fecha para ver los turnos.</p>}
          {pending && <p>Consultando horarios…</p>}
          {error && (
            <>
              <p>{error}</p>
              <button
                type="button"
                className="mt-2 min-h-11 font-semibold text-sky-300 underline"
                onClick={() => { setError(""); setAttempt((value) => value + 1); }}
              >
                Volver a consultar
              </button>
            </>
          )}
          {availability && (
            availability.slots.length ? (
              <fieldset className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                <legend className="sr-only">Elige un turno libre</legend>
                {availability.slots.map((time) => (
                  <label key={time} className="cursor-pointer">
                    <input
                      className="peer sr-only"
                      type="radio"
                      name="appointmentTime"
                      value={time}
                      checked={selectedTime === time}
                      required
                      onChange={() => setSelectedTime(time)}
                    />
                    <span className="flex min-h-11 items-center justify-center rounded-md border border-sky-400/30 bg-sky-400/10 px-2 py-2 font-semibold text-sky-200 hover:bg-sky-400/20 peer-checked:border-sky-300 peer-checked:bg-sky-300 peer-checked:text-slate-950 peer-focus-visible:ring-2 peer-focus-visible:ring-sky-200">
                      {time}
                    </span>
                  </label>
                ))}
              </fieldset>
            ) : <p>{availability.closed ? "El taller no atiende los domingos." : "No quedan turnos libres para esta fecha."}</p>
          )}
        </div>
      </section>
    </div>
  );
}
