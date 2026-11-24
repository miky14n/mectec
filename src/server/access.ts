import "server-only";
import { auth } from "@/server/auth";
import { database } from "@/server/database";
import { canManage, isWorkshopRole } from "@/lib/workshop-roles";

export { canManage };

export async function getWorkshopAccess() {
  const { data } = await auth.getSession();
  if (!data?.user) return null;
  const sql = database();
  const rows = await sql`
    SELECT p.id, p.full_name, r.role
    FROM profiles p JOIN profile_roles r ON r.profile_id = p.id
    JOIN neon_auth."user" u ON u.id::text = p.auth_user_id
    WHERE p.auth_user_id = ${data.user.id} AND p.active = true
      AND u.banned = false
      AND ((r.role IN ('admin', 'support') AND u.role = 'admin')
        OR (r.role = 'mechanic' AND u.role = 'user'))
      AND r.role IN ('admin', 'mechanic', 'support')
    ORDER BY CASE r.role WHEN 'support' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END
    LIMIT 1
  `;
  if (!rows.length || !isWorkshopRole(rows[0].role)) return null;
  return { id: String(rows[0].id), authUserId: data.user.id, role: rows[0].role, name: String(rows[0].full_name) };
}
