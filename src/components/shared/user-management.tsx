"use client";

import { useEffect, useState, type FormEvent } from "react";

type User = { id: string; name: string; email: string; active: boolean; roles: string[] };
type Role = "admin" | "mechanic";
const inputClass = "mt-1 h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-950";
const buttonClass = "min-h-11 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-60";

export function UserManagement() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<User | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("mechanic");

  async function load() {
    const response = await fetch("/api/sistema/usuarios", { cache: "no-store" });
    if (!response.ok) throw new Error("No se pudieron cargar los usuarios.");
    const data = await response.json();
    setUsers(data.users);
  }
  useEffect(() => { load().catch(() => setMessage("No se pudieron cargar los usuarios.")).finally(() => setLoading(false)); }, []);
  function clear() { setEditing(null); setName(""); setEmail(""); setPassword(""); setRole("mechanic"); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/sistema/usuarios", { method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(editing ? { id: editing.id, name, role } : { name, email, password, role }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      clear(); await load(); setMessage(editing ? "Usuario actualizado." : "Usuario creado.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "No se pudo guardar el usuario."); }
    finally { setBusy(false); }
  }
  async function changeActivation(user: User) {
    if (!window.confirm(`¿Desactivar a ${user.name}? Se conservará su historial.`)) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/sistema/usuarios", { method: user.active ? "DELETE" : "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: user.id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      await load(); setMessage(user.active ? "Usuario desactivado." : "Usuario reactivado.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "No se pudo desactivar el usuario."); }
    finally { setBusy(false); }
  }
  return <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]"><form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"><h2 className="text-lg font-bold">{editing ? "Editar usuario" : "Nuevo usuario"}</h2><label className="block text-sm font-semibold">Nombre<input className={inputClass} value={name} onChange={e => setName(e.target.value)} maxLength={150} required /></label>{!editing && <><label className="block text-sm font-semibold">Correo electrónico<input className={inputClass} type="email" value={email} onChange={e => setEmail(e.target.value)} required /></label><label className="block text-sm font-semibold">Contraseña inicial<input className={inputClass} type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={8} maxLength={128} autoComplete="new-password" required /></label></>}<label className="block text-sm font-semibold">Rol<select className={inputClass} value={role} onChange={e => setRole(e.target.value as Role)}><option value="mechanic">Mecánico</option><option value="admin">Administrador</option></select></label><div className="flex flex-wrap gap-3"><button className={buttonClass} disabled={busy}>{busy ? "Guardando…" : editing ? "Guardar cambios" : "Crear usuario"}</button>{editing && <button type="button" onClick={clear} className="min-h-11 px-3 text-sm font-semibold text-slate-700">Cancelar</button>}</div>{message && <p role="status" className="text-sm text-slate-700">{message}</p>}</form><section className="rounded-2xl border border-slate-200 bg-white p-5"><h2 className="text-lg font-bold">Personal</h2>{loading ? <p className="mt-4 text-sm text-slate-600">Cargando usuarios…</p> : users.length === 0 ? <p className="mt-4 text-sm text-slate-600">No hay usuarios registrados.</p> : <ul className="mt-4 divide-y divide-slate-100">{users.map(user => <li key={user.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div className="min-w-0"><p className="font-bold [overflow-wrap:anywhere]">{user.name}</p><p className="break-all text-sm text-slate-500">{user.email}</p><p className="mt-1 text-xs font-semibold text-slate-600">{user.roles.includes("support") ? "Soporte" : user.roles.includes("admin") ? "Administrador" : user.roles.includes("mechanic") ? "Mecánico" : "Sin rol del taller"} · {user.active ? "Activo" : "Inactivo"}</p></div>{!user.roles.includes("support") && <div className="flex flex-wrap gap-2">{user.active && <button type="button" disabled={busy} onClick={() => { setEditing(user); setName(user.name); setRole(user.roles.includes("admin") ? "admin" : "mechanic"); setMessage(""); }} className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-semibold">Editar</button>}<button type="button" disabled={busy} onClick={() => changeActivation(user)} className="min-h-11 rounded-lg border border-red-200 px-3 text-sm font-semibold text-red-700">{user.active ? "Desactivar" : "Reactivar"}</button></div>}</li>)}</ul>}</section></div>;
}
