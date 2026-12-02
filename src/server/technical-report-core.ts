import { Pool } from "@neondatabase/serverless";
import type { ReportSubmission } from "@/schemas/report-submission.schema";
import { nextReportNumbers, reportNumbersQuery } from "@/lib/report-numbering";

export class ReportConflict extends Error {}

export async function saveTechnicalReport(input: ReportSubmission, profileId: string, photoUrls: string[], scannerUrl: string | null = null) {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL no está configurada");
  if (input.scannerResult && !scannerUrl) throw new ReportConflict("No se pudo verificar el PDF del escáner.");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [input.id]);
    const previous = await client.query("SELECT author_id, report_number, work_order FROM technical_reports WHERE id = $1", [input.id]);
    if (previous.rows.length) {
      if (previous.rows[0].author_id !== profileId) throw new ReportConflict("El informe pertenece a otro usuario.");
      await client.query("COMMIT");
      return { id: input.id, alreadySaved: true, reportNumber: previous.rows[0].report_number, workOrder: previous.rows[0].work_order };
    }
    const visit = await client.query("SELECT (w.received_at AT TIME ZONE 'America/La_Paz')::date AS request_date FROM workshop_visits w JOIN vehicle_receptions r ON r.visit_id = w.id WHERE w.id = $1", [input.visitId]);
    if (!visit.rows.length) throw new ReportConflict("El ingreso seleccionado ya no está disponible. Vuelve a buscarlo.");
    const technician = await client.query(`SELECT 1 FROM profiles p JOIN profile_roles r ON r.profile_id = p.id JOIN neon_auth."user" u ON u.id::text = p.auth_user_id WHERE p.id = $1 AND p.active = true AND u.banned = false AND r.role IN ('mechanic', 'admin', 'support') LIMIT 1`, [input.technicianId]);
    if (!technician.rows.length) throw new ReportConflict("El mecánico seleccionado ya no está disponible.");
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended('technical-report-numbering', 0))");
    const last = await client.query(reportNumbersQuery);
    const numbers = nextReportNumbers(last.rows[0]);
    const s = input.service;
    await client.query("INSERT INTO technical_reports (id, visit_id, author_id, technician_id, report_number, work_order, request_date, service_date, service_place, service_description, mileage) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)", [input.id, input.visitId, profileId, input.technicianId, numbers.reportNumber, numbers.workOrder, visit.rows[0].request_date, s.serviceDate, s.servicePlace, s.serviceDescription, s.mileage]);
    if (input.scannerResult && scannerUrl) await client.query("INSERT INTO report_scanner_results (report_id, author_id, storage_url, original_file_name) VALUES ($1,$2,$3,$4)", [input.id, profileId, scannerUrl, input.scannerResult.name]);
    if (input.symptoms.length) await client.query("INSERT INTO report_symptoms (report_id, description) SELECT $1, value FROM unnest($2::text[]) AS value", [input.id, input.symptoms.map((item) => item.description)]);
    const systemIds = new Map<string, string>();
    const systems = [...new Set([...input.findings.map((item) => item.system), ...Object.keys(input.systemAnalyses)])];
    const systemRows = await client.query("INSERT INTO report_systems (report_id, system_name, analysis) SELECT $1, system_name, analysis FROM unnest($2::text[], $3::text[]) AS s(system_name, analysis) RETURNING id, system_name", [input.id, systems, systems.map((system) => input.systemAnalyses[system] || null)]);
    for (const row of systemRows.rows) systemIds.set(row.system_name, row.id);
    const types = { "Falla detectada": "finding", "Trabajo realizado": "work", "Observación": "observation" } as const;
    const severities = { Informativo: "informational", Leve: "minor", Importante: "important", Crítico: "critical" } as const;
    const statuses = { Detectado: "detected", Pendiente: "pending", Reparado: "repaired", "No autorizado": "not_authorized" } as const;
    await client.query("INSERT INTO report_findings (report_system_id, type, description, severity, status) SELECT * FROM unnest($1::uuid[], $2::text[], $3::text[], $4::text[], $5::text[])", [input.findings.map((f) => systemIds.get(f.system)), input.findings.map((f) => types[f.type]), input.findings.map((f) => f.description), input.findings.map((f) => severities[f.severity]), input.findings.map((f) => statuses[f.status])]);
    const priorities = { Inmediata: "immediate", "Próxima visita": "next_visit", Preventiva: "preventive" } as const;
    await client.query("INSERT INTO report_recommendations (report_id, description, priority) SELECT $1, description, priority FROM unnest($2::text[], $3::text[]) AS r(description, priority)", [input.id, input.recommendations.map((r) => r.description), input.recommendations.map((r) => priorities[r.priority])]);
    if (input.photos.length) await client.query("INSERT INTO photographs (id, report_id, report_system_id, author_id, storage_url, section, caption) SELECT id, $1, system_id, $2, url, section, caption FROM unnest($3::uuid[], $4::uuid[], $5::text[], $6::text[], $7::text[]) AS p(id, system_id, url, section, caption)", [input.id, profileId, input.photos.map((p) => p.id), input.photos.map((p) => systemIds.get(p.section) ?? null), photoUrls, input.photos.map((p) => p.section), input.photos.map((p) => p.caption || null)]);
    await client.query("COMMIT");
    return { id: input.id, alreadySaved: false, ...numbers };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    if ((error as { code?: string }).code === "23505") throw new ReportConflict("El número de informe o una fotografía ya está registrado.");
    throw error;
  } finally { client.release(); await pool.end(); }
}
