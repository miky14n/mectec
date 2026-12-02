import { z } from "zod";
import { isSameOriginJsonRequest } from "@/lib/request-security";
import { getWorkshopAccess } from "@/server/access";
import { database } from "@/server/database";

const schema = z.object({ plate: z.string().trim().max(12).transform((value) => value.replace(/\s+/g, "").toUpperCase()).refine((value) => value.length >= 4) });
const noStore = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  if (!await getWorkshopAccess()) return Response.json({ error: "No autorizado" }, { status: 403, headers: noStore });
  if (!isSameOriginJsonRequest(request)) return Response.json({ error: "Solicitud inválida" }, { status: 403, headers: noStore });
  const input = schema.safeParse(await request.json().catch(() => null));
  if (!input.success) return Response.json({ error: "Ingresa una placa válida de 4 a 12 caracteres." }, { status: 400, headers: noStore });
  try {
    const sql = database();
    const rows = await sql`
      SELECT w.id, w.received_at, w.entry_reason,
        to_char(w.received_at AT TIME ZONE 'America/La_Paz', 'YYYY-MM-DD') AS request_date,
        r.mileage, v.plate, v.brand, v.model, v.model_year, v.vin,
        c.full_name AS customer_name, c.phone AS contact
      FROM vehicles v JOIN workshop_visits w ON w.vehicle_id = v.id
      JOIN vehicle_receptions r ON r.visit_id = w.id
      JOIN customers c ON c.id = w.customer_id
      WHERE upper(regexp_replace(trim(v.plate), '\\s+', '', 'g')) = ${input.data.plate}
      ORDER BY w.received_at DESC, w.id DESC LIMIT 50
    `;
    return Response.json({ visits: rows }, { headers: noStore });
  } catch (error) {
    console.error("Error al buscar ingresos para el informe", error);
    return Response.json({ error: "No se pudieron buscar los ingresos." }, { status: 503, headers: noStore });
  }
}
