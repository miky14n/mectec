export type WorkshopRole = "admin" | "mechanic" | "support";

export function canManage(role: WorkshopRole) {
  return role === "admin" || role === "support";
}

export function isWorkshopRole(value: string): value is WorkshopRole {
  return value === "admin" || value === "mechanic" || value === "support";
}
