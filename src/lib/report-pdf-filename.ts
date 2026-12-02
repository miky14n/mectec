export function reportPdfFilename(serviceDate: string | null | undefined, plate: string | null | undefined): string {
  const date = serviceDate && /^\d{4}-\d{2}-\d{2}$/.test(serviceDate) ? serviceDate : "sin-fecha";
  const safePlate = (plate ?? "").trim().replace(/\s+/g, "").toUpperCase().replace(/[^A-Z0-9-]/g, "");
  return `${date}_${safePlate || "sin-placa"}.pdf`;
}
