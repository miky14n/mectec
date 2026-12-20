import type { Metadata } from "next";
import { database } from "@/server/database";
import { decryptVehiclePlate } from "@/server/vehicle-qr";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Consulta de vehículo | Brun Grupo Motriz", robots: { index: false, follow: false } };

type Finding = { type: string; description: string; severity: string; status: string };
type System = { name: string; analysis: string | null; findings: Finding[] };
type Recommendation = { description: string; priority: string };
const labels: Record<string, string> = { finding: "Falla detectada", work: "Trabajo realizado", observation: "Observación", informational: "Informativo", minor: "Leve", important: "Importante", critical: "Crítico", detected: "Detectado", pending: "Pendiente", repaired: "Reparado", not_authorized: "No autorizado", immediate: "Inmediata", next_visit: "Próxima visita", preventive: "Preventiva" };

export default async function PublicVehiclePage({ searchParams }: { searchParams: Promise<{ codigo?: string | string[] }> }) {
  const input = (await searchParams).codigo;
  let plate: string | null = null;
  let vehicle: { plate: string; brand: string | null; model: string; model_year: number | null; color: string | null; service_date: string | null; mileage: number | null; service_description: string | null; systems: System[]; recommendations: Recommendation[] } | undefined;
  let failed = false;
  if (typeof input === "string") {
    try { plate = decryptVehiclePlate(input); }
    catch (error) { console.error("No se pudo configurar el código del vehículo", error); failed = true; }
  }
  if (plate) {
    try {
      const sql = database();
      const rows = await sql`
        SELECT v.plate, v.brand, v.model, v.model_year, v.color,
          to_char(report.service_date, 'YYYY-MM-DD') AS service_date, report.mileage, report.service_description,
          COALESCE((SELECT json_agg(json_build_object('name', s.system_name, 'analysis', s.analysis,
            'findings', COALESCE((SELECT json_agg(json_build_object('type', f.type, 'description', f.description, 'severity', f.severity, 'status', f.status) ORDER BY f.id) FROM report_findings f WHERE f.report_system_id = s.id), '[]'::json)) ORDER BY s.system_name)
            FROM report_systems s WHERE s.report_id = report.id), '[]'::json) AS systems,
          COALESCE((SELECT json_agg(json_build_object('description', r.description, 'priority', r.priority) ORDER BY r.id) FROM report_recommendations r WHERE r.report_id = report.id), '[]'::json) AS recommendations
        FROM vehicles v
        LEFT JOIN LATERAL (SELECT t.id, t.service_date, t.mileage, t.service_description FROM technical_reports t JOIN workshop_visits w ON w.id = t.visit_id WHERE w.vehicle_id = v.id ORDER BY t.created_at DESC, t.id DESC LIMIT 1) report ON true
        WHERE upper(regexp_replace(trim(v.plate), '\\s+', '', 'g')) = ${plate} LIMIT 1`;
      vehicle = rows[0] as typeof vehicle;
    } catch (error) { console.error("No se pudo consultar el vehículo público", error); failed = true; }
  }

  return <main className="min-h-[100svh] bg-[#f4f7fb] px-4 py-8 text-slate-950"><div className="mx-auto max-w-3xl">
    <p className="text-xs font-bold uppercase tracking-widest text-blue-700">Brun Grupo Motriz</p><h1 className="mt-2 text-3xl font-bold">Consulta del vehículo</h1>
    {failed ? <p role="alert" className="mt-6 rounded-xl bg-red-50 p-4 text-red-900">No se pudo consultar el vehículo. Inténtalo nuevamente.</p> : !plate ? <p className="mt-6 rounded-xl bg-white p-5">El enlace del vehículo no es válido.</p> : !vehicle ? <p className="mt-6 rounded-xl bg-white p-5">No encontramos un vehículo para este enlace.</p> : <>
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 [overflow-wrap:anywhere] sm:p-7"><h2 className="text-xl font-bold">Datos del vehículo</h2><dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">{[["Placa", vehicle.plate], ["Marca", vehicle.brand], ["Modelo", vehicle.model], ["Año", vehicle.model_year], ["Color", vehicle.color]].map(([label, value]) => <div key={label}><dt className="text-xs font-semibold uppercase text-slate-500">{label}</dt><dd className="mt-1 font-medium">{value || "No registrado"}</dd></div>)}</dl></section>
      <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 [overflow-wrap:anywhere] sm:p-7"><h2 className="text-xl font-bold">Último informe técnico</h2>{!vehicle.service_date ? <p className="mt-3 text-sm text-slate-600">Este vehículo aún no tiene informes técnicos.</p> : <><div className="mt-4 grid gap-3 text-sm sm:grid-cols-2"><p><strong>Fecha de atención:</strong> {vehicle.service_date}</p><p><strong>Kilometraje:</strong> {vehicle.mileage === null ? "No registrado" : `${vehicle.mileage.toLocaleString("es-BO")} km`}</p><p className="sm:col-span-2"><strong>Servicio:</strong> {vehicle.service_description || "No registrado"}</p></div>
        {vehicle.systems.map((system) => <article key={system.name} className="mt-5 rounded-xl bg-slate-50 p-4"><h3 className="font-bold">{system.name}</h3>{system.analysis && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{system.analysis}</p>}{system.findings.map((finding, index) => <div key={index} className="mt-3 border-t border-slate-200 pt-3 text-sm"><p className="font-semibold">{labels[finding.type] || finding.type}</p><p className="mt-1 whitespace-pre-wrap">{finding.description}</p><p className="mt-1 text-slate-600">{labels[finding.severity] || finding.severity} · {labels[finding.status] || finding.status}</p></div>)}</article>)}
        {vehicle.recommendations.length > 0 && <div className="mt-5"><h3 className="font-bold">Recomendaciones</h3><ul className="mt-2 space-y-2">{vehicle.recommendations.map((recommendation, index) => <li key={index} className="rounded-xl bg-slate-50 p-3 text-sm"><span className="font-semibold">{labels[recommendation.priority] || recommendation.priority}:</span> {recommendation.description}</li>)}</ul></div>}</>}</section>
    </>}
  </div></main>;
}
