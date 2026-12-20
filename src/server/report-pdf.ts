import PDFDocument from "pdfkit";
import { reportPdfLogo } from "./report-pdf-logo.mjs";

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

const ink = "#171a17";
const green = "#eaf0dc";
const left = 54;
const top = 38;
const width = 488;
const bottom = 745;

type Field = [label: string, value: string | number | null, weight?: number];

export function createReportPdf(report: ReportPdfData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "LETTER",
      margin: 0,
      bufferPages: true,
      autoFirstPage: false,
      info: { Title: `Informe técnico ${report.reportNumber ?? ""}`, Author: "Brun Grupo Motriz" },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("error", reject);
    doc.on("end", () => resolve(Buffer.concat(chunks)));

    let y = 0;
    let currentSection = "";
    const font = (size = 8.5, bold = false) => doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(size).fillColor(ink);
    function frame(x: number, at: number, w: number, h: number, fill?: string) {
      doc.lineWidth(0.6).strokeColor(ink).rect(x, at, w, h);
      if (fill) doc.fillAndStroke(fill, ink);
      else doc.stroke();
    }

    function addPage(continued = false) {
      doc.addPage();
      frame(left - 14, top - 12, width + 28, bottom - top + 23);
      if (report.draft) {
        font(7, true).fillColor("#854d0e").text("BORRADOR NO GUARDADO · NUMERACIÓN PROVISIONAL", left, 15, { width, align: "center" });
      }
      doc.image(reportPdfLogo, left, top, { width: 96, height: 40 });
      frame(left, top, width, 40);
      const metaX = left + width - 108;
      doc.moveTo(left + 96, top).lineTo(left + 96, top + 40).stroke();
      font(16, true).text("INFORME TÉCNICO", left + 96, top + 12, { width: width - 204, align: "center" });
      ["Código", "Revisión", "Fecha de revisión", "Hoja"].forEach((label, index) => {
        const row = top + index * 10;
        frame(metaX, row, 108, 10);
        doc.moveTo(metaX + 59, row).lineTo(metaX + 59, row + 10).stroke();
        font(6.5, true).text(label, metaX + 3, row + 2, { lineBreak: false });
      });
      y = top + 49;
      if (continued && currentSection) heading(`${currentSection} (continuación)`);
    }

    function heading(title: string) {
      font(10, true).text(title, left, y, { width, underline: true });
      y += 17;
    }

    function ensureSpace(height: number) {
      if (y + height > bottom) addPage(true);
    }

    function section(title: string, separatePage = false) {
      currentSection = title;
      if (separatePage || y + 70 > bottom) addPage();
      heading(title);
    }

    function fields(row: Field[]) {
      const gap = 5;
      const totalWeight = row.reduce((sum, [, , weight = 1]) => sum + weight, 0);
      const cellWidths = row.map(([, , weight = 1]) => (width - gap * (row.length - 1)) * weight / totalWeight);
      const values = row.map(([, value]) => String(value ?? ""));
      const height = Math.max(26, ...values.map((value, index) => 15 + font().heightOfString(value, { width: cellWidths[index] - 10 })));
      ensureSpace(height);
      let x = left;
      row.forEach(([label], index) => {
        const w = cellWidths[index];
        frame(x, y, w, height, green);
        font(7, true).text(label, x + 5, y + 3, { width: w - 10, lineBreak: false });
        font().text(values[index], x + 5, y + 13, { width: w - 10 });
        x += w + gap;
      });
      y += height + 4;
    }

    function block(title: string, entries: string[], numbered = false) {
      ensureSpace(42);
      font(8, true).text(title, left, y, { width });
      y += 12;
      const inset = numbered ? 23 : 5;
      const options = { width: width - inset - 5, lineGap: 2 };
      let watermarkTop = y;
      entries.forEach((entry, index) => {
        let remaining = entry.trim() || " ";
        let first = true;
        while (remaining) {
          ensureSpace(23);
          const available = bottom - y - 7;
          font();
          let size = remaining.length;
          if (doc.heightOfString(remaining, options) > available) {
            let low = 1;
            let high = size;
            while (low < high) {
              const mid = Math.ceil((low + high) / 2);
              if (doc.heightOfString(remaining.slice(0, mid), options) <= available) low = mid;
              else high = mid - 1;
            }
            size = Math.max(remaining.lastIndexOf(" ", low), remaining.lastIndexOf("\n", low));
            if (size < low / 2) size = low;
          }
          const part = remaining.slice(0, size).trimEnd();
          remaining = remaining.slice(size).trimStart();
          const height = Math.max(15, doc.heightOfString(part, options) + 7);
          frame(left, y, width, height, green);
          if (numbered) {
            if (y < watermarkTop) watermarkTop = y;
            const markWidth = 245;
            if (y < watermarkTop + 102) {
              doc.save().rect(left + 0.6, y + 0.6, width - 1.2, height - 1.2).clip()
                .opacity(0.13).image(reportPdfLogo, left + (width - markWidth) / 2, watermarkTop, { width: markWidth }).restore();
            }
            if (first) font(7.5, true).text(`${index + 1}.`, left + 4, y + 4, { width: 15, align: "right" });
          }
          font().text(part, left + inset, y + 3, options);
          y += height;
          first = false;
          if (remaining) addPage(true);
        }
      });
      y += 7;
    }

    addPage();
    section("I. Identificación del servicio");
    fields([["Cliente", report.customer, 3], ["N.º de informe", report.reportNumber]]);
    fields([["Modelo", [report.brand, report.model, report.year].filter(Boolean).join(" "), 1.5], ["VIN / chasis", report.vin, 1.5], ["Orden de trabajo", report.workOrder]]);
    fields([["Kilometraje", report.mileage === null ? null : `${report.mileage.toLocaleString("es-BO")} km`], ["Placa", report.plate], ["Contacto", report.contact, 1.4], ["Fecha de solicitud", report.requestDate]]);
    fields([["Lugar de atención", report.servicePlace, 3], ["Fecha de atención", report.serviceDate]]);
    fields([["Mecánico responsable", report.technician], ["Registrado por", report.author]]);
    fields([["Descripción general del servicio", report.serviceDescription]]);
    y += 7;

    section("II. Detalles del servicio");
    const symptoms = [report.entryReason, ...report.symptoms].filter((value) => value.trim());
    block("Motivo de ingreso y síntomas reportados", symptoms.length ? symptoms : [""]);
    const displayLabel = (value: string) => labels[value] ?? value;
    const findings = report.systems.flatMap((system) => system.findings.map((item) => {
      const details = [item.type, item.severity, item.status].filter(Boolean).map(displayLabel).join(" · ");
      return `${system.name}: ${item.description}${details ? ` (${details})` : ""}`;
    }));
    if (findings.length) block("Trabajos realizados y fallas detectadas", findings, true);
    const analyses = report.systems.flatMap(({ name, analysis }) => analysis ? [`${name}: ${analysis}`] : []);
    if (analyses.length) block("Causa y análisis de falla", analyses);

    section("III. Recomendaciones y anexos", true);
    if (report.recommendations.length) {
      block("Recomendaciones", report.recommendations.map((item) => `${displayLabel(item.priority)}: ${item.description}`));
    }
    ensureSpace(30);
    font(8, true).text("Resultado de escáner", left, y, { width });
    y += 12;
    frame(left, y, width, 18, green);
    if (report.scannerUrl) {
      font().fillColor("#0b4ea2").text("Abrir el PDF del escáner", left + 5, y + 4, { width: width - 10, link: report.scannerUrl, underline: true });
    }
    y += 26;

    const photoWidth = (width - 30) / 4;
    const photoHeight = 93;
    for (let index = 0; index < report.images.length; index += 4) {
      const row = report.images.slice(index, index + 4);
      const captions = row.map((photo) => {
        const name = photo.section === "vehicle" ? "Vehículo" : photo.section;
        return photo.caption ? `${name}: ${photo.caption}` : name;
      });
      const captionOptions = { width: photoWidth - 10, lineGap: 1 };
      const captionHeight = Math.max(22, ...captions.map((caption) => font(8).heightOfString(caption, captionOptions) + 8));
      const height = photoHeight + captionHeight + 14;
      const newPage = y + height + 14 > bottom;
      if (newPage) addPage(true);
      if (index === 0 || newPage) {
        font(8, true).text("Anexos fotográficos", left, y, { width });
        y += 12;
      }
      frame(left, y, width, height, green);
      row.forEach((photo, column) => {
        const x = left + 6 + column * (photoWidth + 6);
        doc.image(photo.data, x, y + 5, { fit: [photoWidth, photoHeight], align: "center", valign: "center" });
        frame(x, y + photoHeight + 8, photoWidth, captionHeight, "#ffffff");
        font(8).text(captions[column], x + 5, y + photoHeight + 12, captionOptions);
      });
      y += height + 2;
    }

    const { count } = doc.bufferedPageRange();
    for (let index = 0; index < count; index++) {
      doc.switchToPage(index);
      font(7).text(`${index + 1} de ${count}`, left + width - 49, top + 32, { width: 49, align: "center" });
    }
    doc.end();
  });
}
