import { z } from "zod";
import { createAuthClient } from "@neon/auth/next";
import { auth } from "@/server/auth";
import { canManage, getWorkshopAccess } from "@/server/access";
import { database } from "@/server/database";

// El SDK de servidor expone los métodos admin, aunque su tipo actual los declara unknown.
const admin = auth.admin as ReturnType<typeof createAuthClient>["admin"];

const createSchema = z.object({ name: z.string().trim().min(2).max(150), email: z.string().trim().email().max(254), password: z.string().min(8).max(128), role: z.enum(["admin", "mechanic"]) });
const editSchema = z.object({ id: z.string().uuid(), name: z.string().trim().min(2).max(150), role: z.enum(["admin", "mechanic"]) });
const idSchema = z.object({ id: z.string().uuid() });

async function manager() {
  const access = await getWorkshopAccess();
  return access && canManage(access.role) ? access : null;
}
const denied = () => Response.json({ error: "Sin permisos" }, { status: 403 });
const failure = (message: string, status = 400) => Response.json({ error: message }, { status });
function validMutation(request: Request) {
  return request.headers.get("origin") === new URL(request.url).origin &&
    request.headers.get("content-type")?.split(";")[0].trim() === "application/json";
}

export async function GET() {
  if (!await manager()) return denied();
  const sql = database();
  const users = await sql`
    SELECT p.id, p.full_name AS name, p.active, u.email,
      COALESCE(array_agg(r.role) FILTER (WHERE r.role IS NOT NULL), ARRAY[]::varchar[]) AS roles
    FROM profiles p JOIN neon_auth."user" u ON u.id::text = p.auth_user_id
    LEFT JOIN profile_roles r ON r.profile_id = p.id
    GROUP BY p.id, u.email ORDER BY p.full_name
  `;
  return Response.json({ users }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!await manager()) return denied();
  if (!validMutation(request)) return denied();
  const input = createSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return failure("Revisa los datos del usuario.");
  const { name, email, password, role } = input.data;
  try {
    const created = await admin.createUser({ name, email, password, role: role === "admin" ? "admin" : "user" });
    if (created.error || !created.data?.user?.id) return failure("No se pudo crear la cuenta. Comprueba el correo y vuelve a intentarlo.");
    const authId = created.data.user.id;
    try {
      const sql = database();
      await sql`WITH profile AS (INSERT INTO profiles (auth_user_id, full_name) VALUES (${authId}, ${name}) RETURNING id) INSERT INTO profile_roles (profile_id, role) SELECT id, ${role} FROM profile`;
    } catch (error) {
      console.error("No se pudo crear el perfil", error);
      const cleanup = await admin.removeUser({ userId: authId });
      if (cleanup.error) console.error("No se pudo revertir la cuenta recién creada", cleanup.error);
      return failure("No se pudo registrar el perfil. Consulta al soporte si el correo ya aparece registrado.", 500);
    }
    return Response.json({ ok: true }, { status: 201 });
  } catch (error) { console.error("Error al crear usuario", error); return failure("No se pudo crear el usuario.", 500); }
}

export async function PATCH(request: Request) {
  const actor = await manager();
  if (!actor) return denied();
  if (!validMutation(request)) return denied();
  const input = editSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return failure("Revisa los datos del usuario.");
  const { id, name, role } = input.data;
  const sql = database();
  const rows = await sql`SELECT p.auth_user_id, p.active, EXISTS (SELECT 1 FROM profile_roles r WHERE r.profile_id = p.id AND r.role = 'support') AS support FROM profiles p WHERE p.id = ${id}`;
  if (!rows.length) return failure("Usuario no encontrado.", 404);
  if (rows[0].support || id === actor.id) return failure("No puedes cambiar el rol de tu propia cuenta o de soporte desde esta pantalla.");
  const authId = String(rows[0].auth_user_id);
  try {
    const updated = await admin.updateUser({ userId: authId, data: { name } });
    if (updated.error) return failure("No se pudo actualizar la cuenta.");
    const changedRole = await admin.setRole({ userId: authId, role: role === "admin" ? "admin" : "user" });
    if (changedRole.error) return failure("Se actualizó el nombre, pero no el rol. Revisa la cuenta en Neon.", 500);
    await sql.transaction([
      sql`UPDATE profiles SET full_name = ${name} WHERE id = ${id}`,
      sql`DELETE FROM profile_roles WHERE profile_id = ${id} AND role IN ('admin', 'mechanic')`,
      sql`INSERT INTO profile_roles (profile_id, role) VALUES (${id}, ${role})`,
    ]);
    return Response.json({ ok: true });
  } catch (error) { console.error("Error al actualizar usuario", error); return failure("No se pudo completar la actualización. Revisa la cuenta en Neon.", 500); }
}

export async function DELETE(request: Request) {
  const actor = await manager();
  if (!actor) return denied();
  if (!validMutation(request)) return denied();
  const input = idSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return failure("Usuario inválido.");
  const sql = database();
  const rows = await sql`SELECT p.auth_user_id, EXISTS (SELECT 1 FROM profile_roles r WHERE r.profile_id = p.id AND r.role = 'support') AS support FROM profiles p WHERE p.id = ${input.data.id}`;
  if (!rows.length) return failure("Usuario no encontrado.", 404);
  if (input.data.id === actor.id || rows[0].support) return failure("No puedes desactivar tu propia cuenta o una cuenta de soporte.");
  try {
    const result = await admin.banUser({ userId: String(rows[0].auth_user_id), banReason: "Cuenta desactivada por el taller" });
    if (result.error) return failure("No se pudo desactivar la cuenta.");
    await sql`UPDATE profiles SET active = false WHERE id = ${input.data.id}`;
    return Response.json({ ok: true });
  } catch (error) { console.error("Error al desactivar usuario", error); return failure("No se pudo completar la desactivación. Revisa la cuenta en Neon.", 500); }
}

export async function PUT(request: Request) {
  const actor = await manager();
  if (!actor || !validMutation(request)) return denied();
  const input = idSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return failure("Usuario inválido.");
  const sql = database();
  const rows = await sql`SELECT auth_user_id FROM profiles WHERE id = ${input.data.id} AND active = false`;
  if (!rows.length) return failure("Usuario inactivo no encontrado.", 404);
  try {
    const result = await admin.unbanUser({ userId: String(rows[0].auth_user_id) });
    if (result.error) return failure("No se pudo reactivar la cuenta.");
    await sql`UPDATE profiles SET active = true WHERE id = ${input.data.id}`;
    return Response.json({ ok: true });
  } catch (error) { console.error("Error al reactivar usuario", error); return failure("No se pudo completar la reactivación. Revisa la cuenta en Neon.", 500); }
}
