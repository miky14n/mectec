import { isSameOriginJsonRequest } from "@/lib/request-security";
import { normalizeVehiclePlate } from "@/lib/vehicle-plate";
import { canManage, getWorkshopAccess } from "@/server/access";
import { database } from "@/server/database";
import { encryptVehiclePlate } from "@/server/vehicle-qr";

const headers = { "Cache-Control": "no-store" };
export async function POST(request: Request) {
  const access = await getWorkshopAccess();
  if (!access || !canManage(access.role)) return Response.json({ error: "No autorizado." }, { status: 403, headers });
  if (!isSameOriginJsonRequest(request)) return Response.json({ error: "Solicitud inválida." }, { status: 403, headers });
  const body = await request.json().catch(() => null);
  const plate = typeof body?.plate === "string" ? normalizeVehiclePlate(body.plate) : null;
  if (!plate) return Response.json({ error: "Ingresa una placa válida." }, { status: 400, headers });
  try {
    const code = encryptVehiclePlate(plate);
    const sql = database();
    const rows = await sql`SELECT plate FROM vehicles WHERE upper(regexp_replace(trim(plate), '\\s+', '', 'g')) = ${plate} LIMIT 1`;
    if (!rows.length) return Response.json({ error: "No encontramos un vehículo con esa placa." }, { status: 404, headers });
    return Response.json({ code }, { headers });
  } catch (error) {
    console.error("No se pudo buscar el vehículo para el QR", error);
    return Response.json({ error: "No se pudo generar el QR. Revisa la conexión y la configuración del servidor." }, { status: 503, headers });
  }
}
