export function normalizeVehiclePlate(value: string): string | null {
  const plate = value.trim().replace(/\s+/g, "").toUpperCase();
  return plate.length >= 4 && plate.length <= 12 && /^[A-Z0-9-]+$/.test(plate) ? plate : null;
}

export function vehiclePublicUrl(code: string, origin: string): string {
  const url = new URL("/vehiculo", origin);
  url.searchParams.set("codigo", code);
  return url.toString();
}
