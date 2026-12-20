import { appointmentWindow, availableAppointments } from "@/lib/appointment-slots";
import { getCalendarBusy } from "@/server/google-calendar-availability";

export const runtime = "nodejs";
const headers = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const date = new URL(request.url).searchParams.get("fecha");
  const window = date && appointmentWindow(date);
  if (!window) return Response.json({ error: "Elige una fecha dentro de los próximos 30 días." }, { status: 400, headers });
  if (window.closed) return Response.json({ slots: [], closed: true }, { headers });

  try {
    return Response.json({ slots: availableAppointments(window, await getCalendarBusy(window)), closed: false }, { headers });
  } catch (error) {
    console.error("No se pudo consultar la disponibilidad de citas", error instanceof SyntaxError ? "Credencial JSON inválida" : error instanceof Error ? error.name : "Error desconocido");
    return Response.json({ error: "No pudimos consultar los horarios. Intenta de nuevo o escríbenos por WhatsApp." }, { status: 503, headers });
  }
}
