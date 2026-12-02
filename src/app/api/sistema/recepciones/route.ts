import { head } from "@vercel/blob";
import { receptionSubmissionSchema } from "@/schemas/reception-submission.schema";
import { getWorkshopAccess } from "@/server/access";
import { database } from "@/server/database";
import { receptionBlobAccess, receptionPhotoPrefix } from "@/server/reception-storage";
import { ReceptionConflict, saveVehicleReception } from "@/server/vehicle-reception";
import { isSameOriginJsonRequest } from "@/lib/request-security";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const access = await getWorkshopAccess();
  if (!access) return Response.json({ error: "No autorizado" }, { status: 403 });
  if (!isSameOriginJsonRequest(request)) return Response.json({ error: "Solicitud inválida" }, { status: 403 });
  const result = receptionSubmissionSchema.safeParse(await request.json().catch(() => null));
  if (!result.success) return Response.json({ error: "Revisa los datos de la recepción antes de finalizar." }, { status: 400 });
  try {
    const sql = database();
    const previous = await sql`SELECT w.received_by FROM vehicle_receptions r JOIN workshop_visits w ON w.id = r.visit_id WHERE r.id = ${result.data.id}`;
    if (previous.length) {
      if (previous[0].received_by !== access.id) return Response.json({ error: "La recepción ya pertenece a otro usuario." }, { status: 409 });
      return Response.json({ id: result.data.id, alreadySaved: true }, { headers: { "Cache-Control": "no-store" } });
    }
    const prefix = receptionPhotoPrefix(access.id, result.data.id);
    const expectedAccess = receptionBlobAccess();
    const urls: string[] = [];
    for (const photo of result.data.photos) {
      if (photo.pathname !== `${prefix}${photo.id}.webp`) return Response.json({ error: "La ubicación de una fotografía no es válida." }, { status: 400 });
      const blob = await head(photo.pathname);
      const host = new URL(blob.url).hostname;
      if (blob.pathname !== photo.pathname || !host.endsWith(`.${expectedAccess}.blob.vercel-storage.com`) || blob.contentType !== "image/webp" || blob.size < 1 || blob.size > 8 * 1024 * 1024) {
        return Response.json({ error: "Una fotografía no cumple las condiciones de almacenamiento." }, { status: 400 });
      }
      urls.push(blob.url);
    }
    const saved = await saveVehicleReception(result.data, access.id, urls);
    return Response.json(saved, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ReceptionConflict) return Response.json({ error: error.message }, { status: 409 });
    console.error("No se pudo guardar la recepción", error);
    return Response.json({ error: "No se pudo guardar la recepción. Conserva el borrador e inténtalo de nuevo." }, { status: 503 });
  }
}
