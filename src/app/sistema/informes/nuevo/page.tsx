import type { Metadata } from "next";
import ReportForm from "@/components/technical-reports/technical-report-form";
import { redirect } from "next/navigation";
import { getWorkshopAccess } from "@/server/access";
import { database } from "@/server/database";
import { receptionBlobAccess } from "@/server/reception-storage";
import { nextReportNumbers, reportNumbersQuery } from "@/lib/report-numbering";

export const metadata: Metadata = {
  title: "Nuevo informe técnico | Brun Grupo Motriz",
  description: "Registro de trabajos realizados y hallazgos técnicos del vehículo.",
  robots: { index: false, follow: false },
};

export default async function NewTechnicalReportPage() {
  const access = await getWorkshopAccess();
  if (!access) redirect("/sistema");
  const sql = database();
  const rows = await sql.query(`SELECT numbers.*, (SELECT coalesce(json_agg(t ORDER BY t.name), '[]'::json) FROM (SELECT DISTINCT p.id, p.full_name AS name FROM profiles p JOIN profile_roles r ON r.profile_id = p.id JOIN neon_auth."user" u ON u.id::text = p.auth_user_id WHERE p.active = true AND u.banned = false AND r.role IN ('mechanic', 'admin', 'support')) t) AS technicians FROM (${reportNumbersQuery}) numbers`);
  const row = rows[0];
  return <ReportForm authorId={access.id} technicians={row.technicians} initialNumbers={nextReportNumbers(row as { report_number: string | null; work_order: string | null })} publicPhotoTesting={receptionBlobAccess() === "public"} />;
}
