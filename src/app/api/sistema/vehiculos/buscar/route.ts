import { z } from "zod";
import { getWorkshopAccess } from "@/server/access";
import { database } from "@/server/database";
import { isSameOriginJsonRequest } from "@/lib/request-security";

const schema = z.object({ plate: z.string().trim().max(12).transform((value) => value.replace(/\s+/g, "").toUpperCase()).refine((value) => value.length >= 4) });
const noStore = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const access = await getWorkshopAccess();
  if (!access) return Response.json({ error: "No autorizado" }, { status: 403, headers: noStore });
  if (!isSameOriginJsonRequest(request)) {
    return Response.json({ error: "Solicitud inválida" }, { status: 403, headers: noStore });
  }
  const result = schema.safeParse(await request.json().catch(() => null));
  if (!result.success) return Response.json({ error: "Ingresa una placa válida de 4 a 12 caracteres." }, { status: 400, headers: noStore });
  try {
    const sql = database();
    const rows = await sql`
      SELECT v.id AS vehicle_id, c.id AS customer_id, v.plate, v.brand, v.model, v.model_year, v.vin, v.color,
        c.full_name AS customer, c.phone AS contact
      FROM vehicles v
      LEFT JOIN vehicle_customers vc ON vc.vehicle_id = v.id AND vc.valid_until IS NULL
      LEFT JOIN customers c ON c.id = vc.customer_id
      WHERE upper(regexp_replace(trim(v.plate), '\\s+', '', 'g')) = ${result.data.plate}
      LIMIT 1
    `;
    if (!rows.length) return Response.json({ error: "No encontramos un vehículo con esa placa." }, { status: 404, headers: noStore });
    const row = rows[0];
    return Response.json({ vehicleId: row.vehicle_id, customerId: row.customer_id ?? null, vehicle: { plate: row.plate, brand: row.brand ?? "", model: row.model, year: row.model_year == null ? "" : String(row.model_year), vin: row.vin ?? "", color: row.color ?? "", customer: row.customer ?? "", contact: row.contact ?? "" } }, { headers: noStore });
  } catch (error) {
    console.error("Error al buscar el vehículo", error);
    return Response.json({ error: "No se pudo buscar el vehículo. Inténtalo nuevamente." }, { status: 503, headers: noStore });
  }
}
