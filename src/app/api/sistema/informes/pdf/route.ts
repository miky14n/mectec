import { get } from "@vercel/blob";
import sharp from "sharp";
import { z } from "zod";
import { getWorkshopAccess } from "@/server/access";
import { database } from "@/server/database";
import { receptionBlobAccess } from "@/server/reception-storage";
import { createReportPdf, type ReportPdfData } from "@/server/report-pdf";
import { reportPdfFilename } from "@/lib/report-pdf-filename";

export const runtime = "nodejs";
const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(request: Request) {
  if (!await getWorkshopAccess()) return Response.json({ error: "No autorizado." }, { status: 403, headers });
  const id = z.string().uuid().safeParse(new URL(request.url).searchParams.get("informe"));
  if (!id.success) return Response.json({ error: "Informe inválido." }, { status: 400, headers });
  try {
    const sql = database();
    const rows = await sql`
      SELECT t.report_number, t.work_order, to_char(t.request_date, 'YYYY-MM-DD') AS request_date,
        to_char(t.service_date, 'YYYY-MM-DD') AS service_date, t.service_place, t.service_description, t.mileage,
        technician.full_name AS technician, author.full_name AS author, c.full_name AS customer, c.phone AS contact,
        w.entry_reason, v.plate, v.brand, v.model, v.model_year, v.vin,
        COALESCE((SELECT json_agg(s.description ORDER BY s.id) FROM report_symptoms s WHERE s.report_id = t.id), '[]'::json) AS symptoms,
        COALESCE((SELECT json_agg(json_build_object('name', s.system_name, 'analysis', s.analysis, 'findings',
          COALESCE((SELECT json_agg(json_build_object('type', f.type, 'description', f.description, 'severity', f.severity, 'status', f.status) ORDER BY f.id) FROM report_findings f WHERE f.report_system_id = s.id), '[]'::json)) ORDER BY s.system_name) FROM report_systems s WHERE s.report_id = t.id), '[]'::json) AS systems,
        COALESCE((SELECT json_agg(json_build_object('description', r.description, 'priority', r.priority) ORDER BY r.id) FROM report_recommendations r WHERE r.report_id = t.id), '[]'::json) AS recommendations,
        COALESCE((SELECT json_agg(json_build_object('url', p.storage_url, 'section', p.section, 'caption', p.caption) ORDER BY p.created_at, p.id) FROM photographs p WHERE p.report_id = t.id), '[]'::json) AS photos
      FROM technical_reports t JOIN workshop_visits w ON w.id = t.visit_id
      JOIN vehicles v ON v.id = w.vehicle_id JOIN customers c ON c.id = w.customer_id
      JOIN profiles technician ON technician.id = t.technician_id JOIN profiles author ON author.id = t.author_id
      WHERE t.id = ${id.data} LIMIT 1`;
    if (!rows.length) return Response.json({ error: "Informe no encontrado." }, { status: 404, headers });
    const r = rows[0];
    let scannerUrl: string | null = null;
    try {
      const scanner = await sql`SELECT storage_url FROM report_scanner_results WHERE report_id = ${id.data} LIMIT 1`;
      scannerUrl = scanner[0]?.storage_url ? String(scanner[0].storage_url) : null;
    } catch (error) {
      if ((error as { code?: string }).code !== "42P01") throw error;
    }
    const images: ReportPdfData["images"] = [];
    for (const photo of r.photos as { url: string; section: string; caption: string | null }[]) {
      const blob = await get(photo.url, { access: receptionBlobAccess(), useCache: false });
      if (!blob || blob.statusCode !== 200 || blob.blob.contentType !== "image/webp" || blob.blob.size < 1 || blob.blob.size > 8 * 1024 * 1024) throw new Error("No se pudo recuperar una fotografía del informe.");
      const bytes = Buffer.from(await new Response(blob.stream).arrayBuffer());
      const data = await sharp(bytes, { limitInputPixels: 40_000_000 }).resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
      images.push({ section: photo.section, caption: photo.caption, data });
    }
    const report: ReportPdfData = { reportNumber: r.report_number, workOrder: r.work_order, requestDate: r.request_date, serviceDate: r.service_date, servicePlace: r.service_place, serviceDescription: r.service_description, mileage: r.mileage, technician: r.technician, author: r.author, customer: r.customer, contact: r.contact, entryReason: r.entry_reason, plate: r.plate, brand: r.brand, model: r.model, year: r.model_year, vin: r.vin, symptoms: r.symptoms, systems: r.systems, recommendations: r.recommendations, images, scannerUrl };
    const pdf = await createReportPdf(report);
    const fileName = reportPdfFilename(r.service_date, r.plate);
    return new Response(new Blob([new Uint8Array(pdf)]).stream(), { headers: { ...headers, "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${fileName}"` } });
  } catch (error) {
    console.error("No se pudo generar el PDF del informe", error);
    return Response.json({ error: "No se pudo generar el PDF. Verifica las fotografías e inténtalo de nuevo." }, { status: 503, headers });
  }
}
