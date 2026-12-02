import PDFDocument from "pdfkit";

export type ReportPdfData = {
  draft?: boolean;
  reportNumber: string | null; workOrder: string | null; requestDate: string | null; serviceDate: string;
  servicePlace: string | null; serviceDescription: string | null; mileage: number | null;
  technician: string; author: string; customer: string; contact: string | null; entryReason: string;
  plate: string; brand: string | null; model: string; year: number | null; vin: string | null;
  symptoms: string[];
  systems: { name: string; analysis: string | null; findings: { type: string; description: string; severity: string; status: string }[] }[];
  recommendations: { description: string; priority: string }[];
  images: { section: string; caption: string | null; data: Buffer }[];
  scannerUrl?: string | null;
};

const labels: Record<string, string> = { finding: "Falla detectada", work: "Trabajo realizado", observation: "Observación", informational: "Informativo", minor: "Leve", important: "Importante", critical: "Crítico", detected: "Detectado", pending: "Pendiente", repaired: "Reparado", not_authorized: "No autorizado", immediate: "Inmediata", next_visit: "Próxima visita", preventive: "Preventiva" };

export function createReportPdf(report: ReportPdfData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: "A4", margin: 48, info: { Title: `Informe técnico ${report.reportNumber ?? ""}`, Author: "Brun Grupo Motriz" } });
      const chunks: Buffer[] = [];
      doc.on("data", (chunk: Buffer) => chunks.push(chunk));
      doc.on("error", reject);
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      const section = (title: string) => { if (doc.y > doc.page.height - 120) doc.addPage(); doc.moveDown(0.7).font("Helvetica-Bold").fontSize(13).fillColor("#0b4ea2").text(title).moveDown(0.3).fillColor("#172e4f"); };
      const line = (label: string, value: string | number | null) => { doc.font("Helvetica-Bold").fontSize(10).text(`${label}: `, { continued: true }).font("Helvetica").text(value === null || value === "" ? "No registrado" : String(value)); };
      const body = (value: string) => doc.font("Helvetica").fontSize(10).fillColor("#172e4f").text(value, { lineGap: 2 }).moveDown(0.3);
      doc.font("Helvetica-Bold").fillColor("#172e4f").fontSize(19).text("BRUN GRUPO MOTRIZ");
      doc.font("Helvetica").fontSize(11).fillColor("#0b4ea2").text("Informe técnico de servicio").moveDown();
      if (report.draft) doc.font("Helvetica-Bold").fontSize(11).fillColor("#a16207").text("VISTA PREVIA — BORRADOR NO GUARDADO").font("Helvetica").fontSize(9).text("Los números del informe y la orden son provisionales.").moveDown().fillColor("#172e4f");
      line("N.º de informe", report.reportNumber); line("Orden de trabajo", report.workOrder);
      line("Fecha de solicitud", report.requestDate); line("Fecha de atención", report.serviceDate);
      line("Lugar de atención", report.servicePlace); line("Mecánico responsable", report.technician); line("Registrado por", report.author);
      section("Cliente y vehículo");
      line("Cliente", report.customer); line("Contacto", report.contact); line("Placa", report.plate); line("Marca", report.brand); line("Modelo", report.model); line("Año", report.year); line("VIN / chasis", report.vin); line("Kilometraje", report.mileage === null ? null : `${report.mileage.toLocaleString("es-BO")} km`);
      section("Servicio y síntomas"); line("Servicio", report.serviceDescription); line("Motivo de ingreso", report.entryReason);
      if (report.symptoms.length) { doc.moveDown(0.3); report.symptoms.forEach((symptom) => body(`• ${symptom}`)); }
      section("Trabajos y análisis por sistema");
      for (const system of report.systems) {
        if (doc.y > doc.page.height - 120) doc.addPage();
        doc.font("Helvetica-Bold").fontSize(11).text(system.name).moveDown(0.2);
        if (system.analysis) body(`Análisis: ${system.analysis}`);
        for (const item of system.findings) { line("Tipo", labels[item.type] || item.type); body(item.description); line("Severidad", labels[item.severity] || item.severity); line("Estado", labels[item.status] || item.status); doc.moveDown(0.4); }
      }
      section("Recomendaciones");
      for (const item of report.recommendations) body(`${labels[item.priority] || item.priority}: ${item.description}`);
      section("Resultado de escáner");
      doc.font("Helvetica-Bold").fontSize(10).text("Enlace del PDF:");
      if (report.scannerUrl) doc.font("Helvetica").fontSize(10).fillColor("#0b4ea2").text(report.scannerUrl, { link: report.scannerUrl, underline: true }).fillColor("#172e4f");
      if (report.images.length) {
        section("Evidencia fotográfica");
        for (const image of report.images) {
          if (doc.y > doc.page.height - doc.page.margins.bottom - 270) doc.addPage();
          doc.font("Helvetica-Bold").fontSize(10).text(image.section === "vehicle" ? "Vehículo" : image.section);
          const y = doc.y + 5;
          doc.image(image.data, doc.page.margins.left, y, { fit: [300, 200] });
          doc.y = y + 205;
          if (image.caption) body(image.caption);
          doc.moveDown(0.5);
        }
      }
      doc.end();
    } catch (error) { reject(error); }
  });
}
