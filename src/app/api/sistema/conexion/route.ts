import { auth } from "@/server/auth";
import { database } from "@/server/database";
import { canManage, getWorkshopAccess } from "@/server/access";

export async function GET() {
  const { data: session } = await auth.getSession();
  if (!session?.user) return Response.json({ error: "No autorizado" }, { status: 401 });
  const access = await getWorkshopAccess();
  if (!access || !canManage(access.role)) return Response.json({ error: "Sin permisos" }, { status: 403 });
  try {
    const sql = database();
    await sql`SELECT 1`;
    return Response.json({ connected: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Error de conexión con la base de datos", error);
    return Response.json({ error: "No se pudo conectar" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
