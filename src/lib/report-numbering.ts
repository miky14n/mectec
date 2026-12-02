// Se conserva el prefijo y los ceros del número más alto ya registrado.
export function nextReportIdentifier(previous: string | null, initial: string): string {
  if (!previous) return initial;
  const match = /^(.*?)(\d+)$/.exec(previous);
  if (!match) throw new Error("El último identificador no termina en un número.");
  const next = (BigInt(match[2]) + BigInt(1)).toString().padStart(match[2].length, "0");
  const result = match[1] + next;
  if (result.length > 50) throw new Error("La numeración excede la longitud permitida.");
  return result;
}

export const reportNumbersQuery = `SELECT
  (SELECT report_number FROM technical_reports WHERE report_number IS NOT NULL AND report_number ~ '[0-9]+$' ORDER BY substring(report_number FROM '[0-9]+$')::numeric DESC, created_at DESC, id DESC LIMIT 1) AS report_number,
  (SELECT work_order FROM technical_reports WHERE work_order IS NOT NULL AND work_order ~ '[0-9]+$' ORDER BY substring(work_order FROM '[0-9]+$')::numeric DESC, created_at DESC, id DESC LIMIT 1) AS work_order`;

export function nextReportNumbers(last: { report_number: string | null; work_order: string | null }) {
  return { reportNumber: nextReportIdentifier(last.report_number, "INF-0001"), workOrder: nextReportIdentifier(last.work_order, "OT-0001") };
}
