import { BlobNotFoundError, get, head } from "@vercel/blob";
import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import { z } from "zod";
import { isSameOriginJsonRequest } from "@/lib/request-security";
import { getWorkshopAccess } from "@/server/access";
import { database } from "@/server/database";
import { receptionBlobAccess, reportScannerPrefix } from "@/server/reception-storage";

const headers = { "Cache-Control": "no-store" };
const schema = z.object({ reportId: z.string().uuid(), fileId: z.string().uuid() });
const maxSize = 10 * 1024 * 1024;

export async function POST(request: Request) {
  const access = await getWorkshopAccess();
  if (!access) return Response.json({ error: "No autorizado." }, { status: 403, headers });
  if (!isSameOriginJsonRequest(request)) return Response.json({ error: "Solicitud inválida." }, { status: 403, headers });
  const input = schema.safeParse(await request.json().catch(() => null));
  if (!input.success) return Response.json({ error: "Documento inválido." }, { status: 400, headers });
  try {
    const sql = database();
    const migration = await sql`SELECT to_regclass('public.report_scanner_results') IS NOT NULL AS ready`;
    if (!migration[0]?.ready) return Response.json({ error: "Falta aplicar la migración del resultado de escáner en esta base de datos." }, { status: 503, headers });
    const pathname = `${reportScannerPrefix(access.id, input.data.reportId)}${input.data.fileId}.pdf`;
    try {
      const existing = await head(pathname);
      if (existing.contentType !== "application/pdf" || existing.size < 1 || existing.size > maxSize) return Response.json({ error: "El PDF existente no es válido." }, { status: 409, headers });
      return Response.json({ pathname, exists: true, access: receptionBlobAccess() }, { headers });
    } catch (error) { if (!(error instanceof BlobNotFoundError)) throw error; }
    const token = await generateClientTokenFromReadWriteToken({ pathname, allowedContentTypes: ["application/pdf"], maximumSizeInBytes: maxSize, validUntil: Date.now() + 5 * 60 * 1000, allowOverwrite: false });
    return Response.json({ pathname, token, exists: false, access: receptionBlobAccess() }, { headers });
  } catch (error) {
    console.error("No se pudo preparar el resultado de escáner", error);
    return Response.json({ error: "No se pudo preparar el PDF." }, { status: 503, headers });
  }
}

export async function GET(request: Request) {
  if (!await getWorkshopAccess()) return Response.json({ error: "No autorizado." }, { status: 403, headers });
  const id = z.string().uuid().safeParse(new URL(request.url).searchParams.get("informe"));
  if (!id.success) return Response.json({ error: "Informe inválido." }, { status: 400, headers });
  try {
    const sql = database();
    const rows = await sql`SELECT storage_url FROM report_scanner_results WHERE report_id = ${id.data}`;
    if (!rows.length) return Response.json({ error: "Documento no encontrado." }, { status: 404, headers });
    const blob = await get(String(rows[0].storage_url), { access: receptionBlobAccess(), useCache: false });
    if (!blob || blob.statusCode !== 200 || blob.blob.contentType !== "application/pdf") return Response.json({ error: "Documento no disponible." }, { status: 404, headers });
    return new Response(blob.stream, { headers: { ...headers, "Content-Type": "application/pdf", "Content-Disposition": 'attachment; filename="resultado-escaner.pdf"', "X-Content-Type-Options": "nosniff" } });
  } catch (error) {
    console.error("No se pudo obtener el resultado de escáner", error);
    return Response.json({ error: "No se pudo obtener el documento." }, { status: 503, headers });
  }
}
