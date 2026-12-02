import { get, head } from "@vercel/blob";
import { isSameOriginJsonRequest } from "@/lib/request-security";
import { hasPdfSignature } from "@/lib/pdf-signature";
import { reportSubmissionSchema } from "@/schemas/report-submission.schema";
import { getWorkshopAccess } from "@/server/access";
import { database } from "@/server/database";
import { receptionBlobAccess, reportPhotoPrefix, reportScannerPrefix } from "@/server/reception-storage";
import { ReportConflict, saveTechnicalReport } from "@/server/technical-report";

const noStore = { "Cache-Control": "no-store" };
export async function POST(request: Request) {
  const access = await getWorkshopAccess();
  if (!access) return Response.json({ error: "No autorizado" }, { status: 403, headers: noStore });
  if (!isSameOriginJsonRequest(request)) return Response.json({ error: "Solicitud inválida" }, { status: 403, headers: noStore });
  const result = reportSubmissionSchema.safeParse(await request.json().catch(() => null));
  if (!result.success) return Response.json({ error: "Revisa los datos del informe antes de finalizar." }, { status: 400, headers: noStore });
  try {
    const sql = database();
    const previous = await sql`SELECT author_id, report_number, work_order FROM technical_reports WHERE id = ${result.data.id}`;
    if (previous.length) {
      if (previous[0].author_id !== access.id) return Response.json({ error: "El informe pertenece a otro usuario." }, { status: 409, headers: noStore });
      return Response.json({ id: result.data.id, alreadySaved: true, reportNumber: previous[0].report_number, workOrder: previous[0].work_order }, { headers: noStore });
    }
    const prefix = reportPhotoPrefix(access.id, result.data.id);
    const expectedAccess = receptionBlobAccess();
    const urls = await Promise.all(result.data.photos.map(async (photo) => {
      if (photo.pathname !== `${prefix}${photo.id}.webp`) throw new ReportConflict("La ubicación de una fotografía no es válida.");
      const blob = await head(photo.pathname);
      if (blob.pathname !== photo.pathname || !new URL(blob.url).hostname.endsWith(`.${expectedAccess}.blob.vercel-storage.com`) || blob.contentType !== "image/webp" || blob.size < 1 || blob.size > 8 * 1024 * 1024) throw new ReportConflict("Una fotografía no cumple las condiciones de almacenamiento.");
      return blob.url;
    }));
    let scannerUrl: string | null = null;
    const scanner = result.data.scannerResult;
    if (scanner) {
      if (scanner.pathname !== `${reportScannerPrefix(access.id, result.data.id)}${scanner.id}.pdf`) throw new ReportConflict("La ubicación del PDF no es válida.");
      const blob = await get(scanner.pathname, { access: expectedAccess, useCache: false });
      if (!blob || blob.statusCode !== 200 || blob.blob.pathname !== scanner.pathname || !new URL(blob.blob.url).hostname.endsWith(`.${expectedAccess}.blob.vercel-storage.com`) || blob.blob.contentType !== "application/pdf" || blob.blob.size < 5 || blob.blob.size > 10 * 1024 * 1024) throw new ReportConflict("El PDF no cumple las condiciones de almacenamiento.");
      const reader = blob.stream.getReader();
      let first = new Uint8Array(0);
      try {
        while (first.length < 5) {
          const part = await reader.read();
          if (part.done) break;
          const next = new Uint8Array(first.length + part.value.length); next.set(first); next.set(part.value, first.length); first = next;
        }
      } finally { await reader.cancel().catch(() => undefined); }
      if (!hasPdfSignature(first)) throw new ReportConflict("El archivo no tiene una firma PDF válida.");
      scannerUrl = blob.blob.url;
    }
    return Response.json(await saveTechnicalReport(result.data, access.id, urls, scannerUrl), { headers: noStore });
  } catch (error) {
    if (error instanceof ReportConflict) return Response.json({ error: error.message }, { status: 409, headers: noStore });
    console.error("No se pudo guardar el informe", error);
    return Response.json({ error: "No se pudo guardar el informe. Conserva el borrador e inténtalo de nuevo." }, { status: 503, headers: noStore });
  }
}
