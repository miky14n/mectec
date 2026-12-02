import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import { BlobNotFoundError, head } from "@vercel/blob";
import { z } from "zod";
import { getWorkshopAccess } from "@/server/access";
import { receptionBlobAccess, receptionPhotoPrefix } from "@/server/reception-storage";
import { isSameOriginJsonRequest } from "@/lib/request-security";

const schema = z.object({ receptionId: z.string().uuid(), photoId: z.string().uuid(), type: z.literal("image/webp") });

export async function POST(request: Request) {
  const access = await getWorkshopAccess();
  if (!access) return Response.json({ error: "No autorizado" }, { status: 403 });
  if (!isSameOriginJsonRequest(request)) return Response.json({ error: "Solicitud inválida" }, { status: 403 });
  const result = schema.safeParse(await request.json().catch(() => null));
  if (!result.success) return Response.json({ error: "Fotografía inválida" }, { status: 400 });
  try {
    const { receptionId, photoId, type } = result.data;
    const pathname = `${receptionPhotoPrefix(access.id, receptionId)}${photoId}.webp`;
    try {
      const existing = await head(pathname);
      if (existing.contentType !== type || existing.size > 8 * 1024 * 1024 || existing.size < 1) return Response.json({ error: "La fotografía existente no es válida." }, { status: 409 });
      return Response.json({ pathname, exists: true, access: receptionBlobAccess() }, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      if (!(error instanceof BlobNotFoundError)) throw error;
    }
    const token = await generateClientTokenFromReadWriteToken({ pathname, allowedContentTypes: [type], maximumSizeInBytes: 8 * 1024 * 1024, validUntil: Date.now() + 5 * 60 * 1000, allowOverwrite: false });
    return Response.json({ pathname, token, exists: false, access: receptionBlobAccess() }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("No se pudo preparar la subida de una fotografía", error);
    return Response.json({ error: "No se pudo preparar la fotografía." }, { status: 503 });
  }
}
