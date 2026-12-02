import { z } from "zod";
import { reportedSymptomSchema, serviceFindingSchema, reportRecommendationSchema } from "./technical-report.schema";

const optional = (max: number) => z.string().trim().max(max);
export const reportSubmissionSchema = z.object({
  id: z.string().uuid(), visitId: z.string().uuid(), technicianId: z.string().uuid(),
  service: z.object({
    reportNumber: optional(50), workOrder: optional(50), serviceDate: z.iso.date(),
    servicePlace: z.string().trim().min(2).max(120), serviceDescription: z.string().trim().min(3).max(500),
    mileage: z.string().regex(/^\d+$/).transform(Number).refine((value) => Number.isSafeInteger(value) && value <= 2147483647),
  }),
  symptoms: z.array(reportedSymptomSchema).max(50),
  findings: z.array(serviceFindingSchema).min(1).max(100),
  systemAnalyses: z.record(z.string().trim().min(1).max(80), z.string().trim().max(10000)),
  recommendations: z.array(reportRecommendationSchema).min(1).max(100),
  photos: z.array(z.object({ id: z.string().uuid(), section: z.string().trim().min(1).max(80), caption: optional(500), pathname: z.string().min(1).max(500) })).max(30),
  scannerResult: z.object({ id: z.string().uuid(), name: z.string().trim().min(1).max(255), pathname: z.string().min(1).max(500) }).nullable().optional(),
}).superRefine((report, ctx) => {
  const systems = new Set([...report.findings.map((item) => item.system), ...Object.keys(report.systemAnalyses)]);
  for (const system of new Set(report.findings.map((item) => item.system))) {
    if ((report.systemAnalyses[system] ?? "").trim().length < 10) ctx.addIssue({ code: "custom", path: ["systemAnalyses", system], message: `Completa el análisis técnico de ${system}.` });
  }
  if (report.photos.some((photo) => photo.section !== "vehicle" && !systems.has(photo.section))) ctx.addIssue({ code: "custom", path: ["photos"], message: "La fotografía debe pertenecer a un sistema del informe." });
  if (new Set(report.photos.map((photo) => photo.id)).size !== report.photos.length || new Set(report.photos.map((photo) => photo.pathname)).size !== report.photos.length) ctx.addIssue({ code: "custom", path: ["photos"], message: "Las fotografías deben ser únicas." });
});
export type ReportSubmission = z.output<typeof reportSubmissionSchema>;
