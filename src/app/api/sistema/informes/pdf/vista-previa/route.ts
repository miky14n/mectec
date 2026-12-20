import sharp from "sharp";
import { z } from "zod";
import { isSameOriginJsonRequest } from "@/lib/request-security";
import { reportPdfFilename } from "@/lib/report-pdf-filename";
import { getWorkshopAccess } from "@/server/access";
import { createReportPdf, type ReportPdfData } from "@/server/report-pdf";

export const runtime = "nodejs";
const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const text = (max: number) => z.string().max(max);
const schema = z.object({
  report: z.object({
    service: z.object({ reportNumber: text(50), workOrder: text(50), requestDate: text(10), serviceDate: text(10), servicePlace: text(120), technician: text(150), serviceDescription: text(500), customerName: text(150), contact: text(30), plate: text(12), brand: text(80), model: text(100), year: text(4), vin: text(50), mileage: text(20) }),
    symptoms: z.array(z.object({ description: text(1000) })).max(50),
    findings: z.array(z.object({ type: text(30), system: text(80), description: text(2000), severity: text(30), status: text(30) })).max(100),
    systemAnalyses: z.record(z.string().max(80), text(10000)),
    legacyAnalysis: text(10000),
    recommendations: z.array(z.object({ description: text(2000), priority: text(30) })).max(100),
    attachments: z.array(z.object({ id: text(100), fileName: text(255), caption: text(500), section: text(80) })).max(30),
  }),
  entryReason: z.string().trim().max(2000),
  photos: z.array(z.object({ id: z.string().min(1).max(100), section: z.string().min(1).max(80), caption: text(500), image: z.string().max(500000) })).max(30),
});

export async function POST(request: Request) {
  const access = await getWorkshopAccess();
  if (!access) return Response.json({ error: "No autorizado." }, { status: 403, headers });
  if (!isSameOriginJsonRequest(request)) return Response.json({ error: "Solicitud inválida." }, { status: 403, headers });
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 3_500_000) return Response.json({ error: "Las fotografías exceden el tamaño permitido para la vista previa." }, { status: 413, headers });
  try {
    const text = await request.text();
    if (text.length > 3_500_000) return Response.json({ error: "Las fotografías exceden el tamaño permitido para la vista previa." }, { status: 413, headers });
    let raw: unknown;
    try { raw = JSON.parse(text); } catch { return Response.json({ error: "Datos inválidos." }, { status: 400, headers }); }
    const parsed = schema.safeParse(raw);
    if (!parsed.success) return Response.json({ error: "Revisa los datos del informe antes de generar la vista previa." }, { status: 400, headers });
    const { report, entryReason, photos } = parsed.data;
    if (photos.length !== report.attachments.length || photos.some((photo, index) => photo.id !== report.attachments[index].id || photo.section !== report.attachments[index].section || photo.caption !== report.attachments[index].caption)) return Response.json({ error: "Las fotografías no corresponden al informe." }, { status: 400, headers });
    const images: ReportPdfData["images"] = [];
    for (const photo of photos) {
      if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(photo.image)) return Response.json({ error: "Una fotografía no es válida." }, { status: 400, headers });
      const bytes = Buffer.from(photo.image.slice("data:image/jpeg;base64,".length), "base64");
      const data = await sharp(bytes, { limitInputPixels: 2_000_000 }).resize({ width: 960, height: 960, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 75 }).toBuffer();
      images.push({ section: photo.section, caption: photo.caption || null, data });
    }
    const s = report.service;
    const systems = [...new Set([...report.findings.filter((f) => f.description.trim() || f.system.trim()).map((f) => f.system), ...Object.keys(report.systemAnalyses), ...photos.map((p) => p.section).filter((section) => section !== "vehicle")])].map((name) => ({ name: name || "Sistema sin asignar", analysis: report.systemAnalyses[name] || null, findings: report.findings.filter((f) => f.system === name && f.description.trim()) }));
    if (report.legacyAnalysis.trim()) systems.push({ name: "Análisis anterior", analysis: report.legacyAnalysis, findings: [] });
    const pdf = await createReportPdf({ draft: true, reportNumber: s.reportNumber || null, workOrder: s.workOrder || null, requestDate: s.requestDate || null, serviceDate: s.serviceDate, servicePlace: s.servicePlace, serviceDescription: s.serviceDescription, mileage: /^\d+$/.test(s.mileage) && Number.isSafeInteger(Number(s.mileage)) ? Number(s.mileage) : null, technician: s.technician, author: access.name, customer: s.customerName, contact: s.contact || null, entryReason, plate: s.plate, brand: s.brand || null, model: s.model, year: /^\d{4}$/.test(s.year) ? Number(s.year) : null, vin: s.vin || null, symptoms: report.symptoms.map((item) => item.description).filter((value) => value.trim()), systems, recommendations: report.recommendations.filter((item) => item.description.trim()), images });
    return new Response(new Blob([new Uint8Array(pdf)]).stream(), { headers: { ...headers, "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${reportPdfFilename(s.serviceDate, s.plate)}"` } });
  } catch (error) {
    console.error("No se pudo generar la vista previa del informe", error);
    return Response.json({ error: "No se pudo generar la vista previa. Inténtalo de nuevo." }, { status: 503, headers });
  }
}
