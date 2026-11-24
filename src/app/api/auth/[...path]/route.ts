import { auth } from "@/server/auth";

const handlers = auth.handler();
type Context = { params: Promise<{ path: string[] }> };

async function forward(method: keyof typeof handlers, request: Request, context: Context) {
  const { path } = await context.params;
  // Las operaciones administrativas pasan por la API del taller, que revisa el rol y el estado.
  if (path[0]?.toLowerCase() === "admin") return Response.json({ error: "No autorizado" }, { status: 403 });
  return handlers[method](request, context);
}

export const GET = (request: Request, context: Context) => forward("GET", request, context);
export const POST = (request: Request, context: Context) => forward("POST", request, context);
export const PUT = (request: Request, context: Context) => forward("PUT", request, context);
export const DELETE = (request: Request, context: Context) => forward("DELETE", request, context);
export const PATCH = (request: Request, context: Context) => forward("PATCH", request, context);
