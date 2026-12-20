import { isSameOriginJsonRequest } from "@/lib/request-security";
import { appointmentSchema } from "@/schemas/appointment.schema";
import { AppointmentUnavailable, saveAppointment } from "@/server/save-appointment";

export const runtime = "nodejs";
export const maxDuration = 60;
const headers = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  if (!isSameOriginJsonRequest(request)) return Response.json({ error: "Solicitud inválida." }, { status: 403, headers });
  if (Number(request.headers.get("content-length") ?? 0) > 2048) {
    return Response.json({ error: "La solicitud es demasiado grande." }, { status: 413, headers });
  }
  const body = await request.text().catch(() => "");
  if (body.length > 2048) return Response.json({ error: "La solicitud es demasiado grande." }, { status: 413, headers });
  let payload: unknown;
  try { payload = JSON.parse(body); } catch { payload = null; }
  const result = appointmentSchema.safeParse(payload);
  if (!result.success) {
    const labels: Record<string, string> = {
      requestId: "sesión",
      date: "fecha",
      time: "horario",
      service: "servicio",
      customerName: "nombre",
      phone: "teléfono",
      plate: "placa",
    };
    const fields = [...new Set(result.error.issues.map(({ path }) => labels[String(path[0])] ?? "datos"))];
    return Response.json({ error: `Revisa estos datos: ${fields.join(", ")}.`, fields }, { status: 400, headers });
  }

  try {
    const { pendingSheet } = await saveAppointment(result.data);
    return Response.json({ confirmed: true, pendingSheet, reference: result.data.requestId }, { headers });
  } catch (error) {
    if (error instanceof AppointmentUnavailable) return Response.json({ error: error.message }, { status: 409, headers });
    console.error("No se pudo completar una cita", error instanceof Error && /^(Google|DATABASE_URL|Ya hay una reserva)/.test(error.message) ? error.message : "Error interno");
    return Response.json({ error: "No pudimos completar la confirmación. Vuelve a intentar con los mismos datos." }, { status: 503, headers });
  }
}
