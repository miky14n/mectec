import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CalendarDays, Clock3, MapPin, MessageCircle } from "lucide-react";
import { HOME_CONTACT } from "@/config/homepage";
import { SITE, whatsappLink } from "@/config/site";
import { AppointmentForm } from "@/components/shared/appointment-form";
import { appointmentServices } from "@/schemas/appointment.schema";

export const metadata: Metadata = {
  title: `Agendar cita | ${SITE.name}`,
  description: "Consulta el horario de citas del taller en Cochabamba.",
  alternates: { canonical: "/agendar-cita" },
};

const inputClass =
  "mt-2 min-h-12 w-full rounded-lg border border-slate-600 bg-[#0b192b] px-3 py-2 text-white outline-none focus-visible:border-sky-400 focus-visible:ring-2 focus-visible:ring-sky-400/40 disabled:cursor-not-allowed disabled:opacity-60";

export default function AppointmentPage() {
  return (
    <main className="min-h-[100svh] bg-[#060e1a] px-5 py-8 text-white sm:px-8 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-sky-300 hover:text-sky-200"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Volver al inicio
        </Link>

        <header className="mb-8 mt-5">
          <p className="text-sm font-semibold text-sky-300">{SITE.name} · {SITE.city}</p>
          <h1 className="mt-2 text-4xl font-black tracking-tight sm:text-5xl">Agenda tu cita</h1>
          <p className="mt-3 max-w-lg text-base leading-relaxed text-slate-300">
            Elige el servicio que necesita tu vehículo y consulta el horario de atención del taller.
          </p>
        </header>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <section aria-labelledby="appointment-details" className="rounded-2xl border border-white/10 bg-[#101e30] p-5 sm:p-7">
            <h2 id="appointment-details" className="flex items-center gap-3 text-xl font-bold">
              <CalendarDays aria-hidden="true" className="size-5 text-sky-300" />
              Datos de la cita
            </h2>
            <AppointmentForm
              service={
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-semibold">
                    Servicio
                    <select className={inputClass} name="service" defaultValue="" required>
                      <option value="" disabled>Selecciona un servicio</option>
                      {Object.entries(appointmentServices).map(([value, label]) => (
                        <option key={value} value={value}>{label}</option>
                      ))}
                    </select>
                  </label>
                </div>
              }
              contact={
                <fieldset className="mt-5 grid gap-4 sm:grid-cols-2">
                  <legend className="text-base font-bold">Datos de contacto y vehículo</legend>
                  <label className="mt-2 text-sm font-semibold">
                    Nombre
                    <input className={inputClass} name="customerName" autoComplete="name" minLength={2} maxLength={100} required />
                  </label>
                  <label className="text-sm font-semibold sm:mt-2">
                    Teléfono
                    <input className={inputClass} type="tel" name="phone" autoComplete="tel" minLength={7} maxLength={22} required />
                  </label>
                  <label className="text-sm font-semibold sm:col-span-2">
                    Placa del vehículo
                    <input className={inputClass} name="plate" autoCapitalize="characters" minLength={3} maxLength={14} required />
                  </label>
                </fieldset>
              }
            />
          </section>

          <aside aria-label="Información del taller" className="self-start rounded-2xl border border-white/10 bg-[#101e30] p-5">
            <h2 className="flex items-center gap-2 font-bold">
              <Clock3 aria-hidden="true" className="size-5 text-sky-300" />
              Horario de citas
            </h2>
            <dl className="mt-4 grid grid-cols-[1fr_auto] gap-x-3 gap-y-2 text-sm">
              <dt className="text-slate-300">Lunes a viernes</dt><dd>09:00–18:30</dd>
              <dt className="text-slate-300">Sábado</dt><dd>09:00–14:00</dd>
              <dt className="text-slate-300">Domingo</dt><dd>Cerrado</dd>
            </dl>
            <p className="mt-3 text-sm text-slate-300">Turnos de 30 minutos · Hora de Bolivia</p>
            <p className="mt-5 flex items-start gap-2 border-t border-white/10 pt-5 text-sm leading-relaxed text-slate-300">
              <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-sky-300" />
              {HOME_CONTACT.address}
            </p>
            <a
              href={whatsappLink()}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-sky-400 px-3 py-2 text-center text-sm font-bold text-slate-950 transition hover:bg-sky-300"
            >
              <MessageCircle aria-hidden="true" className="size-4 shrink-0" />
              Agendar por WhatsApp
            </a>
          </aside>
        </div>
      </div>
    </main>
  );
}
