import assert from "node:assert/strict";
import test from "node:test";
import { canManage, isWorkshopRole } from "../src/lib/workshop-roles.ts";

test("solo administración y soporte pueden gestionar usuarios", () => {
  assert.equal(canManage("admin"), true);
  assert.equal(canManage("support"), true);
  assert.equal(canManage("mechanic"), false);
});

test("los roles desconocidos no habilitan acceso al taller", () => {
  for (const value of ["customer", "user", "", "ADMIN"]) assert.equal(isWorkshopRole(value), false);
  for (const value of ["admin", "mechanic", "support"]) assert.equal(isWorkshopRole(value), true);
});
